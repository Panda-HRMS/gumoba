# Blueprint: Mobile App Builder (React Native + Expo)

> Dokumen ini adalah titik awal untuk membangun builder aplikasi mobile.
> Bisa langsung dipakai sebagai spesifikasi untuk dikerjakan manual atau oleh AI coding agent.
> Tanggal: 2 Desember 2026. Versi framework: selalu cek versi stabil terbaru saat proyek dimulai.

---

## 1. Tujuan dan asumsi

**Tujuan:** pengguna (non-programmer) mendesain aplikasi mobile lewat editor visual atau prompt AI, lalu mendapat aplikasi Android/iOS tanpa menulis kode.

**Asumsi (ubah kalau salah):**
- Builder menghasilkan aplikasi dari **schema (JSON)**, bukan men-generate kode per pengguna.
- Target awal Android dulu, iOS menyusul. iOS butuh akun Apple Developer, tapi **tidak butuh Mac sendiri** kalau memakai EAS Build.
- Backend multi-tenant. Bagian ini bisa memakai stack apa saja (contoh: .NET 8 + PostgreSQL) karena runtime mobile hanya bicara lewat REST/JSON.
- Opsional: login dan data bisa disambungkan ke API GoUmkit yang sudah ada.

---

## 2. Keputusan arsitektur utama

| Keputusan | Pilihan | Alasan |
|---|---|---|
| Framework | React Native + Expo (TypeScript) | Hot reload cepat, EAS Build dan EAS Update siap pakai, jalur native modul paling mulus |
| Pola aplikasi | **Server-driven UI**: satu app runtime membaca schema dari server | Perubahan pengguna tampil tanpa compile. Compile hanya saat rilis ke store |
| Native | Modul native ditulis **sekali** (Expo Modules API, Swift/Kotlin), dipakai lewat schema | Pengguna builder tidak pernah menyentuh kode native |
| Preview | Aplikasi "Preview" generik (mirip Expo Go) yang membuka schema lewat QR/kode | Feedback instan saat mendesain |
| Rilis | White-label build per tenant lewat EAS Build, update ringan lewat EAS Update (OTA) | Satu codebase, banyak aplikasi |

**Prinsip:** schema adalah satu-satunya sumber kebenaran. Editor menulis schema, runtime membaca schema, AI men-generate schema.

---

## 3. Komponen sistem

```
┌────────────────────┐      ┌─────────────────────┐
│  Builder Editor    │─────▶│   Backend API       │
│  (web, drag & drop │      │  - auth, tenant     │
│   + AI prompt)     │      │  - schema store     │
└────────────────────┘      │  - data CRUD        │
                            │  - build orchestrator│
┌────────────────────┐      └─────────┬───────────┘
│  Preview App       │◀───── schema ──┤
│  (Expo, generik)   │                │
└────────────────────┘                ▼
┌────────────────────┐      ┌─────────────────────┐
│  Runtime App       │◀─────│ EAS Build / Update  │
│  (white-label)     │      │ (per tenant)        │
└────────────────────┘      └─────────────────────┘
```

1. **Builder Editor (web):** kanvas drag-and-drop, panel properti, daftar halaman, tombol "Preview" dan "Publish". Disarankan web (React/Next.js atau Blazor), bukan app mobile.
2. **Backend API:** menyimpan schema (versi dan draft), mengelola tenant dan pengguna, menyediakan CRUD data, dan memicu build.
3. **Runtime App:** aplikasi Expo yang me-render schema. Inilah yang dipublikasikan ke store.
4. **Preview App:** build Runtime yang sama, tapi mode developer: input kode proyek lalu langsung render draft.
5. **Build Orchestrator:** service yang memanggil EAS (API/CLI) dengan konfigurasi tenant (nama, ikon, bundle id, warna).

---

## 4. Schema aplikasi

Gunakan JSON dengan versi skema, supaya runtime lama tetap bisa membaca schema lama.

```json
{
  "schemaVersion": 1,
  "app": {
    "name": "Toko Kopi",
    "theme": { "primary": "#6B4226", "radius": 12, "font": "System" },
    "initialScreen": "home"
  },
  "dataSources": [
    { "id": "products", "type": "collection", "fields": [
      { "name": "name", "type": "text" },
      { "name": "price", "type": "number" },
      { "name": "photo", "type": "image" }
    ]}
  ],
  "screens": [
    {
      "id": "home",
      "title": "Menu",
      "root": {
        "type": "list",
        "source": "products",
        "item": {
          "type": "card",
          "children": [
            { "type": "image", "bind": "photo" },
            { "type": "text", "bind": "name", "style": "title" },
            { "type": "text", "bind": "price", "format": "currency:IDR" }
          ],
          "onPress": { "action": "navigate", "screen": "detail", "params": { "id": "$item.id" } }
        }
      }
    }
  ]
}
```

**Aturan schema:**
- Setiap node punya `type`, properti, dan `children` (kalau container).
- Data binding memakai `bind` dan ekspresi sederhana (`$item.id`, `$user.name`). **Jangan** izinkan eksekusi JavaScript bebas.
- Aksi (`action`) adalah daftar terbatas: `navigate`, `goBack`, `createRecord`, `updateRecord`, `deleteRecord`, `openUrl`, `showToast`, `callNative`.
- Validasi schema di server dan di runtime memakai satu definisi (contoh: Zod di TypeScript, atau JSON Schema yang dipakai bersama).

---

## 5. Runtime App (React Native)

### 5.1 Struktur folder

```
runtime-app/
├── app/                      # Expo Router
│   ├── _layout.tsx
│   └── [screenId].tsx        # satu route dinamis untuk semua screen
├── src/
│   ├── engine/
│   │   ├── renderer.tsx      # schema node -> komponen RN
│   │   ├── registry.ts       # peta type -> komponen
│   │   ├── binding.ts        # evaluasi $item, $user, format
│   │   ├── actions.ts        # eksekusi action
│   │   └── schema.ts         # tipe + validasi
│   ├── components/           # text, image, button, list, card, form, input, map...
│   ├── data/                 # client API, cache, offline
│   ├── native/               # wrapper modul native (kamera, BLE, dll.)
│   └── theme/
├── modules/                  # Expo Modules (Swift/Kotlin) lokal
├── app.config.ts             # dinamis per tenant (nama, ikon, bundle id)
└── eas.json
```

### 5.2 Komponen registry

```ts
// src/engine/registry.ts
import { TextNode } from "../components/TextNode";
import { ImageNode } from "../components/ImageNode";
import { ListNode } from "../components/ListNode";

export const registry = {
  text: TextNode,
  image: ImageNode,
  list: ListNode,
  // tambah komponen baru di sini tanpa mengubah renderer
} as const;
```

Menambah komponen baru = (1) buat komponen RN, (2) daftarkan di registry, (3) tambahkan definisi di editor. Renderer tidak berubah.

### 5.3 Performa
- Daftar panjang pakai **FlashList**, bukan `ScrollView`.
- Cache schema per versi di storage lokal supaya app buka cepat dan tetap jalan offline.
- Animasi memakai Reanimated (native driver).
- Hermes V1 sudah default di RN 0.84+, tidak perlu konfigurasi tambahan.

---

## 6. Modul native

Strategi: bangun **perpustakaan blok native** sekali, ekspos sebagai komponen atau aksi di schema.

| Kemampuan | Cara | Prioritas |
|---|---|---|
| Kamera, galeri, upload | expo-camera, expo-image-picker | MVP |
| Notifikasi push | expo-notifications | MVP |
| Lokasi dan peta | expo-location, react-native-maps | MVP |
| Biometrik | expo-local-authentication | Fase 2 |
| Scan QR/barcode | expo-camera (barcode) | Fase 2 |
| Pembayaran | WebView/redirect dulu, SDK native nanti | Fase 3 |
| BLE, NFC, sensor khusus | **Expo Modules API** (Swift/Kotlin) | Sesuai kebutuhan |

Aturan: kalau sudah ada paket Expo/komunitas yang terawat, **pakai itu**. Tulis modul sendiri hanya kalau tidak ada. Modul native baru butuh **build baru** (tidak bisa OTA), jadi rencanakan rilis runtime secara berkala.

---

## 7. Build dan distribusi

**Dua jenis pembaruan:**
1. **OTA (EAS Update):** perubahan schema dan JS. Tidak perlu review store, langsung sampai ke pengguna.
2. **Build baru (EAS Build):** perubahan modul native, versi Expo SDK, ikon/nama aplikasi.

**Alur "Publish" di builder:**
1. Pengguna tekan Publish, backend memvalidasi schema.
2. Kalau hanya schema berubah, versi baru disimpan lalu aplikasi mengambilnya saat dibuka. Tidak perlu build.
3. Kalau pertama kali atau butuh binary baru: orchestrator memanggil EAS Build dengan konfigurasi tenant, hasilnya AAB/APK (Android) atau IPA (iOS).
4. Unggah ke Play Store / App Store, otomatis lewat EAS Submit atau manual.

**Catatan penting:**
- Akun Apple Developer (berbayar tahunan) dan Google Play Console (biaya sekali bayar) dibutuhkan untuk rilis ke store. Cek biaya terkini sebelum menetapkan harga paket.
- Kebijakan Apple soal aplikasi yang mengambil konten/kode dari server: pola schema/JSON yang tidak mengubah tujuan utama aplikasi umumnya aman, tapi **verifikasi pedoman App Store terbaru** sebelum rilis iOS dan jangan kirim JavaScript arbitrer dari server.
- Karena aplikasi bersifat white-label, siapkan kebijakan untuk aplikasi yang terlalu mirip satu sama lain (risiko ditolak store).

---

## 8. Backend

**Modul minimum:**
- **Auth:** register/login, token JWT + refresh, reset password via email.
- **Tenant:** satu tenant = satu aplikasi. Semua query wajib terfilter `tenant_id`.
- **Schema store:** tabel `app_schemas (id, tenant_id, version, status[draft|published], json, created_at)`.
- **Data engine:** tabel koleksi dinamis, bisa dimulai dengan satu tabel JSONB per koleksi (PostgreSQL), lalu dipecah kalau skala membesar.
- **File storage:** objek (S3-compatible, misalnya Cloudflare R2) dengan batas ukuran dan validasi tipe file.
- **Build orchestrator:** antrian job + status build (queued, building, done, failed).

**Endpoint inti:**

```
POST   /auth/register | /auth/login
GET    /apps/{id}/schema?version=latest
PUT    /apps/{id}/schema            (draft)
POST   /apps/{id}/publish
GET    /apps/{id}/data/{collection}
POST   /apps/{id}/data/{collection}
POST   /apps/{id}/builds            (trigger EAS)
GET    /apps/{id}/builds/{buildId}
```

---

## 9. Keamanan

- Aktifkan **code signing untuk EAS Update** supaya bundle OTA tidak bisa dipalsukan.
- Schema divalidasi ketat. Tolak node/aksi di luar daftar yang diizinkan, batasi kedalaman dan ukuran.
- Tidak ada `eval`, tidak ada eksekusi JS dari schema.
- Penyimpanan token di SecureStore, bukan AsyncStorage.
- Rate limit API dan isolasi tenant diuji dengan skenario IDOR (akses data tenant lain).
- Upload file: validasi MIME dan ekstensi, batas ukuran, simpan di bucket terpisah.
- Pembayaran: jangan simpan data kartu, gunakan payment gateway.

---

## 10. Roadmap

**Fase 0: Fondasi (1–2 minggu)**
- Repo monorepo (editor, backend, runtime, paket schema bersama).
- Definisi schema v1 + validator.
- Runtime menampilkan screen statis dari JSON lokal.

**Fase 1: MVP (4–6 minggu)**
- Komponen dasar: text, image, button, list, card, form, input.
- Navigasi antar screen, tema.
- Data CRUD sederhana + auth pengguna akhir.
- Editor web: tambah/atur komponen, simpan schema, Preview via QR.

**Fase 2: Publish**
- Pipeline EAS Build per tenant (Android dulu), EAS Update untuk perubahan schema.
- Push notification, upload gambar.
- Manajemen versi dan rollback schema.

**Fase 3: Pertumbuhan**
- iOS, template aplikasi, AI generator schema (prompt → schema, selalu divalidasi).
- Modul native tambahan (biometrik, QR, pembayaran).
- Billing paket dan custom branding.

---

## 11. Stack ringkas

| Lapisan | Pilihan |
|---|---|
| Mobile | React Native (RN terbaru stabil), Expo SDK terbaru stabil, Expo Router, TypeScript |
| State dan data | TanStack Query, Zustand |
| UI list/animasi | FlashList, Reanimated |
| Validasi | Zod atau JSON Schema bersama |
| Editor web | React/Next.js (atau Blazor jika ingin satu stack C#) |
| Backend | Bebas (contoh: .NET 8 Web API + PostgreSQL) |
| Build/OTA | EAS Build, EAS Update, EAS Submit |
| Storage | S3-compatible (Cloudflare R2) |

---

## 12. Risiko dan mitigasi

| Risiko | Mitigasi |
|---|---|
| Schema membengkak dan sulit dirawat | Versi schema + migrasi otomatis, dokumentasi tiap node |
| Penolakan store untuk aplikasi white-label | Tambahkan konten/fitur unik per tenant, ikuti pedoman store |
| Modul native memaksa build ulang | Rilis runtime berkala, kelompokkan perubahan native |
| Biaya build membengkak | Batasi build per paket, andalkan OTA untuk perubahan schema |
| Perubahan Expo SDK sering | Kunci versi, upgrade terjadwal tiap 1–2 SDK |
| Kebocoran data antar tenant | `tenant_id` wajib di semua query + tes otomatis isolasi |

---

## 13. Langkah pertama yang disarankan

1. Buat monorepo dan paket `schema` (tipe + validator).
2. Buat Runtime App yang membaca satu file `sample-schema.json` dan me-render 5 jenis komponen.
3. Tambahkan backend minimum untuk menyajikan schema dan auth.
4. Hubungkan Preview App lewat QR ke draft schema.
5. Baru setelah itu bangun editor visual.

> Prinsip kerja: selesaikan satu aplikasi contoh end-to-end (editor → preview → publish → terpasang di HP) sebelum menambah fitur.

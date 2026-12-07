# Panduan Build Android (Fokus Utama)

> Dokumen terpisah khusus Android. iOS ada di `ios-build-guide.md`.
> Melengkapi `mobile-builder-blueprint.md`, `mobile-builder-data-ai.md`, dan `mobile-builder-opensource-docker.md`.
> Tanggal: 7 Desember 2026. Nomor versi alat (Expo SDK, EAS CLI, Android SDK) selalu dicek ulang saat implementasi.

---

## 1. Ringkasan

| Hal | Keputusan |
|---|---|
| Prioritas | **Android lebih dulu**, iOS menyusul sebagai modul terpisah |
| Mode build default | **EAS Cloud** (paling sedikit masalah, jalan dari Docker/Linux) |
| Mode alternatif | **Lokal di Docker** (`eas build --local`) dan **Gradle mandiri** (tanpa akun Expo) |
| Hasil uji | **APK** (dipasang langsung / dibagikan lewat tautan atau QR) |
| Hasil rilis | **AAB** (untuk Google Play) |
| Penandatanganan | Dikelola EAS (default), atau keystore sendiri di mode lokal/Gradle |
| Perubahan isi aplikasi | Lewat **schema dari API**, tanpa build ulang |

---

## 2. Tiga mode build

| | **A. EAS Cloud** | **B. Lokal di Docker** | **C. Gradle mandiri** |
|---|---|---|---|
| Kompilasi terjadi di | Server Expo | Container worker milikmu | Container worker milikmu |
| Butuh akun Expo | Ya (token) | Ya (autentikasi tetap diperlukan) | **Tidak** |
| Butuh Android SDK di server | Tidak | Ya | Ya |
| Beban RAM/CPU server sendiri | Rendah | Tinggi | Tinggi |
| Penandatanganan | EAS mengelola | EAS atau lokal | Keystore sendiri (wajib kamu jaga) |
| Cocok untuk | Hampir semua pengguna | Yang ingin kompilasi di server sendiri | Yang ingin lepas penuh dari Expo |

Saran: bangun **A** dulu, lalu **B**, dan **C** terakhir. Ketiganya berbagi satu proyek hasil generate dan satu antarmuka job.

---

## 3. Prasyarat pengguna

| Kebutuhan | Untuk apa | Wajib? |
|---|---|---|
| Akun Expo + access token | Mode A dan B | Ya untuk A/B |
| Akun Google Play Console | Rilis ke Play Store | Hanya untuk rilis store |
| Google Service Account key | Submit otomatis ke Play | Opsional |
| Keystore sendiri | Mode C | Ya untuk C |
| Server dengan Docker, RAM besar | Mode B/C | Ya untuk B/C |

Untuk **mencoba aplikasi di HP sendiri** (APK), akun Google Play **tidak perlu**.

---

## 4. Alur pengguna di web

```
Tab Android
 ├─ 1. Identitas      : nama aplikasi, package name, versi, ikon
 ├─ 2. Izin           : terdeteksi otomatis dari komponen yang dipakai (kamera, lokasi, dll.)
 ├─ 3. Pilih hasil    : [Bangun APK untuk uji]   [Bangun AAB untuk Play Store]
 ├─ 4. Pantau build   : antre → membangun → selesai / gagal (log + saran perbaikan)
 └─ 5. Distribusi     : unduh APK, QR instal, atau kirim ke Play (internal testing)
```

Aturan UX:
- Semua isian punya nilai awal wajar (nama dan package name diusulkan dari nama proyek).
- Peringatan jelas pada hal yang **tidak bisa diubah setelah rilis** (package name, keystore).
- Setiap error build menampilkan **kode galat + tautan ke dokumentasi** (lihat bagian 12).

---

## 5. Aturan identitas aplikasi

**Package name** (`applicationId`):
- Format domain terbalik, huruf kecil: `com.contoh.tokokopi`.
- Regex validasi: `^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$`.
- Unik di seluruh Google Play, dan **tidak bisa diganti** setelah dipublikasikan.
- Jangan menebak: minta pengguna memakai domain miliknya atau pola default `app.<nama-instalasi>.<slug>`.

**versionCode** (angka naik tiap rilis) dan **versionName** (teks tampilan):
- Naikkan otomatis (EAS `autoIncrement` dengan versi remote) agar tidak bentrok saat unggah ke Play.

**Ikon:** satu gambar sumber 1024×1024, builder menghasilkan ikon adaptif Android (latar + foreground) dan splash.

---

## 6. Konfigurasi proyek yang digenerate

### 6.1 `app.config.ts` dinamis per aplikasi

```ts
import type { ExpoConfig } from "expo/config";

// Nilai tenant disuntikkan worker lewat variabel lingkungan saat build
const t = JSON.parse(process.env.TENANT_CONFIG ?? "{}");

export default (): ExpoConfig => ({
  name: t.appName ?? "Aplikasi",
  slug: t.slug ?? "aplikasi",
  version: t.version ?? "1.0.0",
  icon: "./assets/icon.png",
  android: {
    package: t.androidPackage,                       // wajib, unik, tidak bisa diubah setelah rilis
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon.png",
      backgroundColor: t.iconBackground ?? "#FFFFFF",
    },
    permissions: t.permissions ?? [],                // diturunkan dari komponen yang dipakai
  },
  extra: {
    tenantId: t.tenantId,
    apiUrl: t.apiUrl,
    eas: { projectId: t.easProjectId },
  },
  plugins: ["expo-router", ...(t.plugins ?? [])],
});
```

### 6.2 `eas.json`

```json
{
  "cli": { "appVersionSource": "remote" },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal",
      "android": { "buildType": "apk" }
    },
    "preview": {
      "distribution": "internal",
      "android": { "buildType": "apk" }
    },
    "production": {
      "autoIncrement": true,
      "android": { "buildType": "app-bundle" }
    }
  },
  "submit": {
    "production": {
      "android": { "track": "internal", "releaseStatus": "draft" }
    }
  }
}
```

| Profil | Hasil | Dipakai untuk |
|---|---|---|
| `development` | APK dev client | Preview App (membuka draf lewat QR/kode) |
| `preview` | APK | Uji coba pelanggan/tim |
| `production` | AAB | Unggah ke Google Play |

Satu aplikasi hasil builder = **satu proyek EAS** di akun Expo milik pengguna.

### 6.3 Izin otomatis

Setiap komponen di registry mendeklarasikan izin yang dibutuhkan, dan worker menggabungkannya:

| Komponen | Izin Android |
|---|---|
| kamera / scan QR | `CAMERA` |
| lokasi / peta | `ACCESS_FINE_LOCATION` (atau coarse) |
| notifikasi | `POST_NOTIFICATIONS` |
| unggah foto | tergantung pemilih gambar yang dipakai |

Izin yang tidak dibutuhkan jangan diminta (mengurangi risiko penolakan Play Store dan menjaga kepercayaan pengguna). Tampilkan daftar izin ke pengguna sebelum build.

---

## 7. Mode A: EAS Cloud

Perintah inti di worker (non-interaktif):

```bash
export EXPO_TOKEN=...            # milik pengguna, dari pengaturan terenkripsi
cd /work/<job-id>/project
npm ci
npx eas-cli build --platform android --profile preview --non-interactive --no-wait
```

- `--no-wait` memicu build lalu langsung kembali dengan tautan progres. Worker kemudian **memantau status** lewat EAS CLI/API atau webhook, bukan menahan proses.
- Hasil: tautan unduh APK/AAB dari EAS, disimpan sebagai rujukan di job.
- Proyek EAS dibuat otomatis pada build pertama (langkah "Inisialisasi", lihat 7.1).

### 7.1 Inisialisasi pertama (satu kali per aplikasi)

Mode non-interaktif butuh konfigurasi awal. Wizard di web melakukan:
1. Membuat/menautkan proyek EAS (`projectId` disimpan di konfigurasi tenant).
2. Membuat keystore yang dikelola EAS untuk package name tersebut.
3. Menguji dengan build `preview` pertama.

Setelah itu, build berikutnya berjalan penuh otomatis.

---

## 8. Mode B: Lokal di Docker

```bash
npx eas-cli build --platform android --profile preview --local --non-interactive --output ./out/app.apk
```

- Dijalankan di container `worker-build` (Dockerfile ada di `mobile-builder-opensource-docker.md`).
- Tetap memerlukan autentikasi Expo (`EXPO_TOKEN`), tetapi kompilasi terjadi di server sendiri.
- Cache Gradle dan npm disimpan di volume agar build berikutnya cepat.
- Rekomendasi sumber daya: RAM sekitar 8 GB atau lebih, disk lega untuk cache. Atur batas di compose.

---

## 9. Mode C: Gradle mandiri (tanpa akun Expo)

```bash
cd /work/<job-id>/project
npx expo prebuild --platform android
cd android
./gradlew assembleRelease     # APK  -> app/build/outputs/apk/release/
./gradlew bundleRelease       # AAB  -> app/build/outputs/bundle/release/
```

Penandatanganan memakai keystore milik pengguna, disuntikkan lewat properti Gradle (jangan masuk repo):

```properties
# ~/.gradle/gradle.properties (di container, diisi saat runtime)
MYAPP_UPLOAD_STORE_FILE=/secrets/upload.keystore
MYAPP_UPLOAD_KEY_ALIAS=upload
MYAPP_UPLOAD_STORE_PASSWORD=******
MYAPP_UPLOAD_KEY_PASSWORD=******
```

Membuat keystore:

```bash
keytool -genkeypair -v -storetype PKCS12 -keystore upload.keystore \
  -alias upload -keyalg RSA -keysize 2048 -validity 10000
```

**Peringatan keras di UI:** keystore wajib dicadangkan di tempat aman. Di Google Play dengan Play App Signing, kunci unggah yang hilang bisa diatur ulang lewat Google, tetapi prosesnya merepotkan. Tanpa Play App Signing, kehilangan keystore berarti tidak bisa memperbarui aplikasi dengan identitas yang sama.

---

## 10. Distribusi

| Jalur | Cara | Catatan |
|---|---|---|
| **APK langsung** | Unduh dari tautan/QR, pasang di HP | Pengguna perlu mengizinkan instal dari sumber luar Play Store |
| **Internal distribution EAS** | Tautan instal dari EAS | Cocok untuk tim kecil |
| **Play Console: internal testing** | Unggah AAB, undang penguji lewat email | Tidak perlu review panjang |
| **Play Store produksi** | Lewat track produksi | Ada tinjauan Google |

### 10.1 Submit ke Google Play

- Aplikasi harus **sudah dibuat di Play Console** lebih dulu.
- Untuk submit otomatis dibutuhkan **Google Service Account key** (JSON) yang punya akses ke aplikasi.
- Catatan versi dokumentasi Expo: sebagian halaman menyebut unggahan pertama **harus manual** (batasan API Play), sedangkan halaman yang lebih baru menyebut `eas submit` bisa membuat rilis pertama di track internal. Karena panduan bisa berubah, wizard sebaiknya **menawarkan unggahan manual sebagai cadangan**.
- Pakai track `internal` dan `releaseStatus: draft` untuk rilis pertama.
- Akun pengembang baru di Google Play bisa dikenai syarat uji tertutup sebelum produksi. **Cek kebijakan Google Play terbaru** sebelum menjanjikan jadwal rilis kepada pengguna.

---

## 11. Pembaruan setelah rilis

| Jenis perubahan | Cara | Perlu build baru? |
|---|---|---|
| Isi aplikasi (layar, komponen, teks, warna, data) | Schema baru dari API, aplikasi mengambil saat dibuka | **Tidak** |
| Perbaikan JS runtime | EAS Update (opsional) | Tidak, selama versi runtime cocok |
| Modul native baru, versi Expo SDK, izin baru, ikon/nama | Build baru | **Ya** |

Catatan penting: karena aplikasi memakai **server-driven UI**, perubahan sehari-hari tidak membutuhkan EAS Update sama sekali. Atur `runtimeVersion` dengan benar agar pembaruan JS tidak dikirim ke binary yang tidak kompatibel.

---

## 12. Kode galat dan saran perbaikan (untuk dokumentasi dalam aplikasi)

| Kode | Arti | Saran |
|---|---|---|
| `ANDROID_PACKAGE_INVALID` | Format package name salah | Pakai huruf kecil, minimal dua segmen dipisah titik |
| `ANDROID_PACKAGE_TAKEN` | Sudah dipakai di Play Store | Ganti package name (hanya bisa sebelum rilis pertama) |
| `EXPO_TOKEN_MISSING` / `EXPO_TOKEN_INVALID` | Token tidak ada/salah/kedaluwarsa | Buat token baru di akun Expo, simpan di Pengaturan |
| `EAS_PROJECT_NOT_INITIALIZED` | Proyek EAS belum dibuat | Jalankan "Inisialisasi build" |
| `BUILD_QUOTA_EXCEEDED` | Kuota build akun Expo habis | Tunggu reset kuota atau pakai mode B/C |
| `GRADLE_OUT_OF_MEMORY` | Memori worker kurang | Naikkan batas RAM container (sekitar 8 GB atau lebih) |
| `ANDROID_SDK_MISSING` | SDK/Build-tools belum terpasang di image | Bangun ulang image worker dengan versi yang sesuai |
| `KEYSTORE_MISSING` | Mode C tanpa keystore | Unggah keystore atau buat baru di Pengaturan |
| `PLAY_SERVICE_ACCOUNT_INVALID` | Kunci service account salah/izin kurang | Cek akses akun layanan di Play Console |
| `PLAY_APP_NOT_FOUND` | Aplikasi belum dibuat di Play Console | Buat aplikasi di Play Console dulu |
| `BUILD_TIMEOUT` | Build melewati batas waktu | Coba ulang, periksa log, naikkan batas waktu |

---

## 13. Keamanan khusus Android

- Expo token dan keystore dienkripsi (envelope encryption), tidak pernah dikembalikan ke browser.
- Worker berjalan **non-root**, container **sekali pakai** per job, batas CPU/RAM/disk/waktu.
- Jangan simpan keystore di dalam image atau repo. Mount saat runtime dari penyimpanan terenkripsi, hapus setelah job selesai.
- Pindai APK/AAB hasil build (ukuran wajar, tidak ada rahasia tertanam) sebelum diberikan ke pengguna.
- Schema dari API divalidasi ketat, tidak ada eksekusi kode dari server.

---

## 14. Daftar periksa rilis Android

- [ ] Package name final dan unik
- [ ] Ikon adaptif dan splash diperiksa di beberapa ukuran layar
- [ ] Daftar izin ditinjau (hanya yang perlu)
- [ ] Build `preview` (APK) diuji di minimal satu HP asli
- [ ] Keystore/penandatanganan dicadangkan
- [ ] Kebijakan privasi tersedia (wajib bila meminta izin sensitif/mengumpulkan data)
- [ ] Aplikasi dibuat di Play Console, data safety diisi
- [ ] Build `production` (AAB) → track `internal` → uji → naik track
- [ ] Rencana pembaruan: schema (tanpa build) vs build baru

---

## 15. Roadmap Android

1. **Minggu 1–2:** generator proyek (`app.config.ts`, `eas.json`), validasi package name/ikon/izin.
2. **Minggu 2–3:** worker mode A (EAS Cloud), wizard inisialisasi, status build + log, unduh APK/QR.
3. **Minggu 3–4:** AAB production, submit ke Play (internal), halaman kode galat.
4. **Minggu 5+:** mode B (lokal Docker), lalu mode C (Gradle mandiri + manajemen keystore).
5. Setelah stabil: baru mulai `ios-build-guide.md`.

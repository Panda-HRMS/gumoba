# Blueprint Ketiga: Open Source, Kanvas Kosong, Pengaturan (AI / EAS / MCP), dan Docker

> Melengkapi `mobile-builder-blueprint.md` dan `mobile-builder-data-ai.md`.
> Fokus dokumen ini: (1) bisa mulai dari nol tanpa template, (2) cocok untuk open source,
> (3) halaman Pengaturan opsional untuk EAS, penyedia AI, dan MCP, (4) menjalankan semuanya dengan Docker, termasuk build ke EAS.
> Tanggal: 7 Desember 2026. Versi alat dan SDK selalu dicek ulang saat implementasi.

---

## 1. Jawaban singkat soal Docker

| Pertanyaan | Jawaban |
|---|---|
| Builder (editor + API + database + antrean) bisa dijalankan dengan Docker? | **Ya**, satu `docker compose up` |
| Build ke **EAS cloud** dari dalam Docker? | **Ya.** Container hanya menjalankan `eas-cli` dengan `EXPO_TOKEN`. Kompilasi terjadi di server Expo, jadi **Android dan iOS** sama-sama bisa tanpa Mac |
| Build **Android lokal** di dalam Docker? | **Ya.** Container Linux dengan JDK + Android SDK, memakai `eas build --local` atau Gradle langsung |
| Build **iOS lokal** di dalam Docker? | **Tidak.** iOS butuh macOS/Xcode, tidak bisa di container Linux. Pilihannya: EAS cloud, atau runner Mac sendiri (di luar Docker) |

Rekomendasi default: **Docker untuk builder + EAS cloud untuk kompilasi**. Mode lokal Android adalah opsi lanjutan untuk yang ingin 100% self-hosted.

---

## 2. Konsep "dari nol" (tanpa template)

Prinsip: **template adalah tambahan, bukan syarat.** Inti builder tidak boleh bergantung pada template apa pun.

### 2.1 Proyek kosong yang valid

Schema paling minimal harus sudah valid dan bisa di-preview:

```json
{
  "schemaVersion": 2,
  "app": { "name": "Aplikasi Baru", "initialScreen": "main" },
  "dataSources": [],
  "screens": [
    { "id": "main", "title": "Beranda", "root": { "type": "stack", "children": [] } }
  ]
}
```

Layar putih kosong inilah titik awal. Pengguna bebas menambah apa pun.

### 2.2 Tiga cara memulai (semuanya setara)

| Cara | Keterangan |
|---|---|
| **Kanvas kosong** | Mulai dari layar kosong, tambah komponen satu per satu |
| **Prompt AI** | "Buatkan aplikasi ..." (hanya bila AI diaktifkan, lihat bagian 5) |
| **Impor** | Dari file schema JSON, spesifikasi OpenAPI, atau proyek yang diekspor |

Template, jika ada, hanyalah **paket schema** di folder terpisah yang bisa dihapus tanpa memengaruhi inti.

### 2.3 Komponen primitif, bukan komponen "bisnis"

Inti hanya menyediakan blok dasar generik agar bebas dipakai untuk apa saja:

| Kelompok | Komponen |
|---|---|
| Tata letak | `stack`, `row`, `grid`, `scroll`, `spacer`, `tabs` |
| Konten | `text`, `image`, `icon`, `video`, `webview` |
| Input | `input`, `textarea`, `select`, `switch`, `checkbox`, `date`, `slider` |
| Aksi | `button`, `link` |
| Data | `list`, `form`, `table` |
| Logika | `if`, `repeat`, variabel, ekspresi sederhana |

Komponen yang lebih spesifik (kasir, keranjang, kalender) dibangun dari primitif lewat **komponen komposit**:

```json
{
  "components": {
    "ProductCard": {
      "props": ["name", "price", "photo"],
      "root": {
        "type": "stack",
        "children": [
          { "type": "image", "src": "$props.photo" },
          { "type": "text", "value": "$props.name" },
          { "type": "text", "value": "$props.price", "format": "currency:IDR" }
        ]
      }
    }
  }
}
```

Pengguna bisa membuat komponen sendiri tanpa menyentuh kode runtime.

### 2.4 Ekstensi (plugin) agar komunitas bebas menambah

Untuk open source, sediakan titik ekstensi resmi:

```
packages/
├── core/            # schema, validator, renderer (tanpa dependensi opsional)
├── components-base/ # komponen primitif
├── adapters/        # sqlite, supabase, firebase, rest (masing-masing paket sendiri)
└── plugins/         # komponen/aksi/adapter tambahan dari komunitas
```

Sebuah plugin mendaftarkan: komponen baru, aksi baru, adapter data baru, dan deskripsi untuk editor/AI (nama, properti, contoh). Plugin yang butuh kode native (mis. BLE) disertai modul Expo dan masuk lewat build baru.

---

## 3. Persiapan untuk open source

| Topik | Rekomendasi |
|---|---|
| **Lisensi** | Pilih satu lisensi permisif (MIT atau Apache-2.0) atau copyleft (AGPL-3.0 bila ingin layanan hosting turunan juga terbuka). Putuskan sebelum rilis pertama. Periksa kompatibilitas lisensi semua dependensi |
| **Tanpa vendor lock-in** | Spesifikasi schema didokumentasikan dan diberi versi, bisa diekspor/diimpor |
| **Self-host dulu** | Semua fitur inti jalan tanpa layanan eksternal. AI, EAS, dan MCP **opsional** |
| **BYOK (bawa kunci sendiri)** | Setiap pengguna/instalasi memakai akun Expo dan kunci AI sendiri. Jangan menanam kunci pemilik proyek di repo |
| **Privasi** | Tanpa telemetry secara default. Bila ada, harus opt-in dan terdokumentasi |
| **Keamanan** | `SECURITY.md`, kebijakan pelaporan kerentanan, dependabot/renovate, pemindaian rahasia di CI |
| **Dokumentasi** | `README`, panduan instalasi Docker, spesifikasi schema, panduan plugin, ADR untuk keputusan arsitektur |
| **Kontribusi** | `CONTRIBUTING.md`, kode etik, templat isu/PR, DCO atau CLA |
| **Merek dagang** | Pisahkan nama proyek dari merek Expo/Claude/Gemini/OpenAI. Gunakan sebagai "kompatibel dengan", bukan seolah resmi |

Catatan: layanan pihak ketiga (EAS, penyedia AI, Apple, Google) memiliki syarat penggunaan sendiri yang tidak tercakup oleh lisensi proyekmu. Jelaskan ini di dokumentasi.

---

## 4. Halaman Pengaturan

Prinsip: **semua pengaturan lanjutan opsional dan tersembunyi secara default.** Pengguna biasa tidak perlu membukanya.

```
Pengaturan
├── Umum                (bahasa, tema, nama instalasi)
├── Koneksi Data        (REST, Supabase, Firebase; lihat dokumen kedua)
├── Penyedia AI         (opsional)
├── Build & Rilis (EAS) (opsional)
├── MCP                 (opsional)
└── Keamanan & Peran    (admin)
```

### 4.1 Tingkat tampilan

| Mode | Isi |
|---|---|
| **Sederhana** (default) | Hanya bagian Umum dan Koneksi Data dasar |
| **Lanjutan** | Menampilkan Penyedia AI, Build (EAS), MCP, dan pengaturan keamanan |

### 4.2 Penyedia AI (opsional)

Pengguna dapat mengaktifkan satu atau beberapa penyedia. Jika tidak ada yang aktif, semua fitur AI disembunyikan dan builder tetap berfungsi penuh.

| Penyedia | Isian |
|---|---|
| Claude (Anthropic) | API key, model |
| Gemini (Google) | API key, model |
| OpenAI | API key, model |
| **OpenAI-compatible (kustom)** | Base URL, API key, model. Mencakup layanan gateway atau model lokal |

Aturan:
- Daftar model **diambil dari API penyedia**, jangan di-hardcode (daftar model sering berubah).
- Tombol **Uji koneksi** untuk memastikan kunci valid.
- Kunci disimpan terenkripsi di backend, tidak pernah dikirim kembali ke browser setelah disimpan (tampilkan `••••` + 4 karakter terakhir).
- Pilih **penyedia default** + opsi cadangan (fallback) bila yang utama gagal.
- Batas pemakaian (anggaran token per hari/bulan) agar tidak boros.
- Variabel lingkungan sebagai nilai awal (`ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `OPENAI_API_KEY`). Prioritas: **env > pengaturan di database**.

Antarmuka penyedia (satu kontrak untuk semuanya):

```ts
// packages/ai/src/llm-client.ts
export interface LlmClient {
  readonly provider: "anthropic" | "google" | "openai" | "openai-compatible";
  listModels(): Promise<string[]>;
  generateStructured<T>(args: {
    system: string;
    messages: { role: "user" | "assistant"; content: string }[];
    jsonSchema: object;          // schema keluaran yang diharapkan
    maxOutputTokens?: number;
  }): Promise<{ data: T; usage: { inputTokens: number; outputTokens: number } }>;
}
```

Cara termudah menyatukan penyedia: minta keluaran terstruktur lewat **tool/function call** dengan JSON Schema, lalu **selalu validasi ulang** di server (validator yang sama dengan editor). Jangan percaya keluaran model tanpa validasi.

### 4.3 Build & Rilis (EAS), opsional

| Pengaturan | Keterangan |
|---|---|
| **Mode build** | `Nonaktif` (hanya preview) / `EAS Cloud` / `Lokal Android (Docker)` |
| **Expo token** | Access token milik pengguna (bukan akun pemilik proyek). Disimpan terenkripsi |
| **Akun/organisasi Expo** | Nama akun tempat proyek dibuat |
| **Profil build** | `development`, `preview`, `production` (sesuai `eas.json`) |
| **Kredensial penandatanganan** | Dikelola EAS (disarankan) atau keystore sendiri untuk mode lokal |
| **Kirim ke store** | Opsional, EAS Submit (butuh akun Apple Developer / Google Play) |
| **Uji koneksi** | Menjalankan `eas whoami` untuk memverifikasi token |

Bila mode build `Nonaktif`, tombol Publish hanya menerbitkan **update schema** (aplikasi yang sudah terpasang membaca schema baru). Pembuatan binary tidak ditampilkan.

### 4.4 MCP, opsional (dua arah)

MCP (Model Context Protocol) adalah standar terbuka untuk menghubungkan aplikasi AI dengan alat dan data. Ada dua peran, dan keduanya opsional:

**A. Builder sebagai MCP Server** (agar Claude, Gemini, OpenAI, Cursor, dan sejenisnya bisa mengendalikan builder)

| Tool | Fungsi | Risiko |
|---|---|---|
| `list_projects` | Daftar proyek | rendah |
| `get_schema` | Baca schema | rendah |
| `validate_schema` | Validasi schema | rendah |
| `create_app` | Buat proyek dari schema | sedang |
| `apply_patch` | Ubah schema (patch) | sedang, bisa undo |
| `get_preview_link` | Tautan preview | rendah |
| `trigger_build` | Mulai build | **tinggi** (biaya) |
| `get_build_status` | Status build | rendah |

Aturan:
- Transport: **Streamable HTTP** untuk server jarak jauh, **stdio** untuk penggunaan lokal. Gunakan SDK TypeScript resmi MCP (cek versi stabil terbaru saat implementasi).
- Autentikasi lewat **token akses pribadi** (atau OAuth) dengan **cakupan** per token: `read`, `write`, `build`. Default hanya `read`.
- Tool berisiko tinggi (`trigger_build`) hanya aktif bila token punya cakupan `build`, dan idealnya butuh **konfirmasi pengguna**.
- Semua pemanggilan dicatat (audit) dan dibatasi lajunya.

**B. Builder sebagai MCP Client** (builder menyambung ke server MCP eksternal)

Contoh: Expo MCP Server untuk membaca dokumentasi dan riwayat build EAS. Pengguna menambahkan URL server MCP + token. Hasil dari tool eksternal diperlakukan sebagai **data tidak tepercaya**, dan setiap pemanggilan tool eksternal oleh AI harus lewat persetujuan pengguna.

---

## 5. Arsitektur Docker

### 5.1 Layanan

```
                    ┌────────────┐
   browser ───────▶ │   proxy    │ (Caddy/Traefik, HTTPS)
                    └─────┬──────┘
                          ▼
┌───────────────────────────────────────────┐
│ app  (editor web + API + MCP server)      │
└───┬───────────────┬──────────────┬────────┘
    ▼               ▼              ▼
┌────────┐    ┌──────────┐    ┌──────────┐
│  db    │    │  redis   │    │  storage │ (MinIO / S3 / R2)
│Postgres│    │ (antrean)│    └──────────┘
└────────┘    └────┬─────┘
                   ▼
            ┌──────────────┐
            │ worker-build │ (eas-cli; opsional JDK + Android SDK)
            └──────────────┘
```

| Layanan | Fungsi | Wajib? |
|---|---|---|
| `proxy` | HTTPS + reverse proxy | Disarankan |
| `app` | Editor, API, server MCP | Ya |
| `db` | PostgreSQL | Ya |
| `redis` | Antrean job build/AI | Ya (bila fitur build aktif) |
| `storage` | Objek (aset, hasil build) | Opsional (bisa volume lokal) |
| `worker-build` | Menjalankan build | Opsional |

### 5.2 `docker-compose.yml` (titik awal)

```yaml
services:
  proxy:
    image: caddy:2
    ports: ["80:80", "443:443"]
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy_data:/data
    depends_on: [app]

  app:
    build: ./apps/server
    env_file: .env
    environment:
      DATABASE_URL: postgres://builder:${DB_PASSWORD}@db:5432/builder
      REDIS_URL: redis://redis:6379
      SECRET_ENCRYPTION_KEY: ${SECRET_ENCRYPTION_KEY}   # kunci enkripsi rahasia (wajib)
    depends_on: [db, redis]
    expose: ["3000"]

  db:
    image: postgres:16
    environment:
      POSTGRES_USER: builder
      POSTGRES_PASSWORD: ${DB_PASSWORD}
      POSTGRES_DB: builder
    volumes: [db_data:/var/lib/postgresql/data]

  redis:
    image: redis:7
    volumes: [redis_data:/data]

  worker-build:
    build:
      context: .
      dockerfile: docker/worker-build.Dockerfile
    profiles: ["build"]          # hanya jalan bila: docker compose --profile build up
    env_file: .env
    environment:
      REDIS_URL: redis://redis:6379
      DATABASE_URL: postgres://builder:${DB_PASSWORD}@db:5432/builder
      SECRET_ENCRYPTION_KEY: ${SECRET_ENCRYPTION_KEY}
    volumes:
      - build_workdir:/work
      - gradle_cache:/root/.gradle
      - npm_cache:/root/.npm
    deploy:
      resources:
        limits: { memory: 8g }   # build Android butuh RAM besar
    depends_on: [redis, db]

volumes: { caddy_data: {}, db_data: {}, redis_data: {}, build_workdir: {}, gradle_cache: {}, npm_cache: {} }
```

Pengguna yang tidak memakai build cukup menjalankan `docker compose up`. Yang memakai build menambah `--profile build`.

### 5.3 Dockerfile worker build (Android + EAS)

```dockerfile
# docker/worker-build.Dockerfile
FROM node:22-bookworm-slim

# Sesuaikan nomor di bawah dengan versi yang dibutuhkan Expo SDK/RN yang dipakai
ARG CMDLINE_TOOLS_VERSION=REPLACE_ME      # cek nomor terbaru di dokumentasi Android Studio
ARG ANDROID_PLATFORM=REPLACE_ME           # mis. platforms;android-XX
ARG ANDROID_BUILD_TOOLS=REPLACE_ME        # mis. build-tools;XX.0.0

RUN apt-get update && apt-get install -y --no-install-recommends \
      openjdk-17-jdk-headless git unzip curl ca-certificates python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

ENV ANDROID_HOME=/opt/android-sdk
ENV ANDROID_SDK_ROOT=/opt/android-sdk
ENV PATH="${PATH}:${ANDROID_HOME}/cmdline-tools/latest/bin:${ANDROID_HOME}/platform-tools"

RUN mkdir -p ${ANDROID_HOME}/cmdline-tools \
 && curl -fsSL "https://dl.google.com/android/repository/commandlinetools-linux-${CMDLINE_TOOLS_VERSION}_latest.zip" -o /tmp/cmd.zip \
 && unzip -q /tmp/cmd.zip -d ${ANDROID_HOME}/cmdline-tools \
 && mv ${ANDROID_HOME}/cmdline-tools/cmdline-tools ${ANDROID_HOME}/cmdline-tools/latest \
 && rm /tmp/cmd.zip \
 && yes | sdkmanager --licenses >/dev/null \
 && sdkmanager "platform-tools" "${ANDROID_PLATFORM}" "${ANDROID_BUILD_TOOLS}"

RUN npm install -g eas-cli

# jalankan sebagai non-root
RUN useradd -m builder && mkdir -p /work && chown builder /work
USER builder
WORKDIR /work

COPY --chown=builder apps/worker /opt/worker
CMD ["node", "/opt/worker/dist/index.js"]
```

Catatan:
- Gradle akan mengunduh NDK/CMake yang dibutuhkan React Native bila belum ada. Untuk build lebih cepat, pre-install di image dan **cache** direktori Gradle (volume `gradle_cache`).
- Ada image komunitas yang meniru lingkungan build Android EAS, tetapi **tidak resmi**. Lebih aman membuat image sendiri dan memantau pembaruannya.
- Mode iOS **tidak** disertakan di image ini (butuh macOS).

### 5.4 Variabel lingkungan (`.env.example`)

```
# Wajib
DB_PASSWORD=ganti-ini
SECRET_ENCRYPTION_KEY=hasilkan-32-byte-acak     # openssl rand -base64 32
PUBLIC_URL=https://builder.example.com

# Opsional: nilai awal (bisa juga diisi lewat halaman Pengaturan)
ANTHROPIC_API_KEY=
GEMINI_API_KEY=
OPENAI_API_KEY=
EXPO_TOKEN=
```

---

## 6. Alur build di worker

```
Publish ─▶ job masuk antrean (Redis)
        ─▶ worker ambil job
        ─▶ 1. generate proyek Expo dari template runtime + app.config tenant
        ─▶ 2. npm ci
        ─▶ 3. pilih mode build:
              ├─ EAS Cloud : eas build --platform <android|ios|all> --non-interactive
              └─ Lokal     : eas build --platform android --local   (atau expo prebuild + gradle)
        ─▶ 4. ambil artefak/URL hasil, simpan ke storage
        ─▶ 5. update status job (queued/building/done/failed) + log
```

### 6.1 Mode 1: EAS Cloud (default)

- Worker memakai `EXPO_TOKEN` pengguna (non-interaktif).
- **Pembuatan kredensial pertama kali** (keystore Android, sertifikat iOS) biasanya perlu dijalankan sekali secara interaktif. Sediakan langkah "Inisialisasi build" di Pengaturan yang memandu ini, setelah itu build berikutnya bisa otomatis.
- iOS dikompilasi di mesin macOS milik Expo, jadi tidak perlu Mac.
- Biaya dan kuota mengikuti paket akun Expo pengguna, bukan akun pemilik proyek.

### 6.2 Mode 2: Lokal Android di Docker

- Menjalankan `eas build --platform android --local` di dalam container worker. Perintah ini tetap butuh autentikasi ke Expo (`eas login` atau `EXPO_TOKEN`).
- Alternatif yang **tidak** bergantung akun Expo sama sekali: `expo prebuild` lalu `./gradlew assembleRelease` / `bundleRelease` dengan **keystore sendiri**. Keystore wajib dijaga dan dicadangkan (kehilangan keystore berarti tidak bisa merilis pembaruan di Play Store dengan kunci yang sama).

### 6.3 Mode 3: iOS lokal (lanjutan, di luar Docker)

- Memerlukan Mac dengan Xcode. Bisa dijadikan **runner Mac** yang mengambil job dari antrean yang sama (agen kecil yang berjalan langsung di macOS).
- Untuk kebanyakan pengguna, pakai EAS Cloud untuk iOS.

---

## 7. Keamanan Docker dan build

| Risiko | Mitigasi |
|---|---|
| Rahasia (Expo token, kunci AI) bocor lewat image/log | Jangan masukkan ke image. Pakai env/secret saat runtime, masker di log |
| Proyek build menjalankan kode tak tepercaya (plugin/modul native komunitas) | Container **sekali pakai per job**, non-root, tanpa akses jaringan ke layanan internal, batas CPU/RAM/disk, timeout |
| Worker mengakses database/redis berlebihan | Jaringan terpisah untuk worker, kredensial minimal |
| Docker socket di-mount ke container | **Jangan** mount `/var/run/docker.sock` ke `app`/`worker` kecuali benar-benar perlu |
| Keystore hilang/bocor | Simpan terenkripsi, cadangkan, batasi akses |
| Biaya build tak terkendali | Antrean + batas job paralel + kuota per pengguna |
| Port database terbuka ke publik | Jangan publish port `db`/`redis`; hanya `proxy` yang terbuka |
| Token MCP bocor | Cakupan terbatas, kedaluwarsa, bisa dicabut, audit log |

---

## 8. Roadmap tambahan

**Fase 1: Inti open source**
- Monorepo (`core`, `components-base`, `adapters`, `plugins`), proyek kosong valid, preview.
- `docker compose up` menjalankan app + db tanpa fitur opsional.

**Fase 2: Pengaturan**
- Halaman Pengaturan (mode Sederhana/Lanjutan), penyimpanan rahasia terenkripsi.
- Penyedia AI: `LlmClient` untuk Claude, Gemini, OpenAI, dan OpenAI-compatible.

**Fase 3: Build**
- Worker + antrean, mode EAS Cloud, wizard "Inisialisasi build".
- Mode lokal Android di Docker.

**Fase 4: MCP**
- Server MCP (read dulu, lalu write, terakhir build), token bercakupan.
- Klien MCP untuk server eksternal (dengan persetujuan pengguna).

**Fase 5: Ekosistem**
- Dokumentasi plugin, galeri plugin/template komunitas, runner Mac opsional.

---

## 9. Langkah pertama

1. Putuskan lisensi dan nama proyek, buat repo + `README` + `SECURITY.md`.
2. Buat paket `core` (schema minimal + validator) dan runtime yang me-render layar kosong.
3. Buat `docker-compose.yml` hanya dengan `app` + `db`, pastikan `docker compose up` langsung jalan.
4. Tambah halaman Pengaturan + penyimpanan rahasia terenkripsi.
5. Tambah worker build mode EAS Cloud lebih dulu (paling sedikit masalah), lalu mode lokal Android.
6. Server MCP versi read-only sebagai percobaan pertama.

> Prinsip: **inti harus berguna tanpa AI, tanpa EAS, dan tanpa template.** Semua itu adalah tambahan yang bisa dinyalakan.

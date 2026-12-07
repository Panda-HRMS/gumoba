# Aplikasi Web Builder dan Sistem Dokumentasi

> Menjelaskan bentuk aplikasi sebagai **web app self-hosted** dan bagaimana dokumentasi dibuat supaya pengguna tidak bingung.
> Di bagian akhir (Lampiran) ada **isi dokumen "Mulai Cepat" yang siap disalin** ke folder `docs/`.
> Melengkapi: `mobile-builder-blueprint.md`, `mobile-builder-data-ai.md`, `mobile-builder-opensource-docker.md`, `android-build-guide.md`, `ios-build-guide.md`.
> Tanggal: 7 Desember 2026.

---

## 1. Bentuk aplikasi

Builder adalah **aplikasi web** yang dijalankan sendiri oleh pengguna (self-host) lewat Docker, lalu dibuka di browser.

```
Browser ──▶ [proxy] ──▶ [app: editor web + API + MCP] ──▶ [db] [redis] [storage]
                                                      └──▶ [worker-build] (opsional)
```

### 1.1 Rekomendasi teknologi (agar mudah dikontribusi)

| Lapisan | Rekomendasi | Alasan |
|---|---|---|
| Editor web | Next.js (React) + TypeScript | Satu bahasa dengan runtime React Native |
| API + MCP server | Node.js (TypeScript) | SDK MCP resmi tersedia untuk TypeScript |
| Worker build | Node.js (TypeScript) | Memanggil `eas-cli` dan Gradle |
| Paket bersama | `packages/schema` (tipe + validator) | Dipakai editor, API, dan runtime mobile |
| Database | PostgreSQL | Andal, mendukung JSONB untuk schema |

Catatan: bila kamu lebih nyaman memakai .NET untuk backend, cukup ganti `apps/server`. Kontrak antar komponen dijaga lewat **spesifikasi API (OpenAPI)** dan **JSON Schema** bersama, sehingga bagian lain tidak terpengaruh. Untuk proyek open source, satu bahasa (TypeScript) memudahkan kontributor.

### 1.2 Struktur repo

```
repo/
├── apps/
│   ├── web/              # editor + halaman pengaturan + dokumentasi
│   ├── server/           # API, auth, schema store, MCP server
│   ├── worker-build/     # antrean job build (EAS / Docker / Gradle)
│   └── runtime-app/      # aplikasi Expo yang me-render schema
├── packages/
│   ├── schema/           # tipe, validator, versi schema
│   ├── components-base/  # komponen primitif
│   ├── adapters/         # sqlite, supabase, firebase, rest
│   └── ai/               # LlmClient + generator
├── docs/
│   ├── id/               # dokumentasi Bahasa Indonesia
│   └── en/               # dokumentasi English
├── docker/
├── docker-compose.yml
├── .env.example
├── README.md
├── SECURITY.md
├── CONTRIBUTING.md
└── LICENSE
```

---

## 2. Peta halaman aplikasi

| Halaman | Fungsi |
|---|---|
| `/setup` | Wizard pertama kali (buat admin, cek sistem, pilihan opsional) |
| `/login` | Masuk |
| `/projects` | Daftar proyek, tombol "Proyek kosong", "Dari prompt AI", "Impor" |
| `/projects/:id/editor` | Kanvas, panel properti, daftar layar, data |
| `/projects/:id/preview` | Preview + QR |
| `/projects/:id/build/android` | Build Android (lihat `android-build-guide.md`) |
| `/projects/:id/build/ios` | Build iOS (nonaktif sampai diaktifkan) |
| `/settings` | Umum, Koneksi Data, Penyedia AI, Build (EAS), MCP, Keamanan |
| `/system` | **Cek Sistem** (diagnostik) |
| `/docs` | **Dokumentasi di dalam aplikasi** |

---

## 3. Dokumentasi: prinsip agar pengguna tidak bingung

1. **Satu sumber kebenaran.** Semua dokumen ditulis sekali sebagai berkas Markdown di `docs/`, lalu dipakai di tiga tempat: GitHub, halaman `/docs` dalam aplikasi, dan (opsional) situs dokumentasi publik.
2. **Dua bahasa.** `docs/id/` dan `docs/en/` dengan nama berkas yang sama. Bahasa mengikuti pengaturan pengguna.
3. **Bantuan di tempat kejadian.** Ikon `?` di setiap bagian penting membuka potongan dokumen yang relevan (panel samping), tanpa meninggalkan halaman.
4. **Galat yang bisa ditindaklanjuti.** Setiap pesan error punya **kode** (misalnya `EXPO_TOKEN_INVALID`) dan tautan ke bagian dokumen yang menjelaskan sebabnya serta cara memperbaikinya.
5. **Mulai tanpa membaca.** Wizard pertama dan Cek Sistem memandu langkah demi langkah, dokumentasi untuk pendalaman.
6. **Mode Sederhana.** Hal-hal rumit (EAS, MCP, penyedia AI) tersembunyi sampai pengguna membuka mode Lanjutan.
7. **Dokumentasi diuji.** Langkah "Mulai Cepat" dicoba di CI (mesin bersih → `docker compose up` → halaman `/setup` terbuka). Dokumentasi yang usang adalah bug.

### 3.1 Susunan dokumen

```
docs/id/
├── mulai-cepat.md            # instalasi dengan Docker (Lampiran A)
├── tur-singkat.md            # 10 menit pertama di editor
├── proyek-kosong.md          # memulai dari nol
├── koneksi-data.md           # SQLite, Supabase, Firebase, REST
├── ai.md                     # mengaktifkan penyedia AI (opsional)
├── android.md                # build Android (ringkas dari android-build-guide)
├── ios.md                    # build iOS (opsional, Fase 2)
├── mcp.md                    # menghubungkan AI eksternal (opsional)
├── pemecahan-masalah.md      # FAQ + daftar kode galat
├── keamanan.md               # praktik aman, cadangan, rahasia
└── kontribusi.md
```

### 3.2 Cara tampil di aplikasi

- Route `/docs/[...slug]` merender Markdown dari `docs/<bahasa>/`.
- Daftar isi otomatis dari heading, pencarian lokal (indeks sederhana di sisi server), tombol "Edit di GitHub".
- Blok peringatan standar: `> [!NOTE]`, `> [!WARNING]`, `> [!TIP]` dirender sebagai kotak berwarna.
- Tautan dalam dokumen memakai kode galat sebagai jangkar, misalnya `/docs/id/pemecahan-masalah#expo_token_invalid`.

---

## 4. Wizard pertama (`/setup`)

| Langkah | Isi | Wajib? |
|---|---|---|
| 1. Selamat datang | Pilih bahasa | Ya |
| 2. Buat admin | Email + kata sandi kuat | Ya |
| 3. Cek Sistem | Hasil diagnostik (lihat bagian 5) | Ya (otomatis) |
| 4. Mode tampilan | Sederhana / Lanjutan | Ya |
| 5. Hubungkan AI | Penyedia + kunci | **Lewati** boleh |
| 6. Hubungkan build (EAS) | Expo token | **Lewati** boleh |
| 7. Proyek pertama | Proyek kosong / tur singkat | Ya |

Tombol **Lewati** harus jelas di langkah 5 dan 6. Pengguna dapat menyelesaikan wizard tanpa mengisi satu pun yang opsional.

---

## 5. Cek Sistem (`/system`)

Halaman diagnostik yang mengubah masalah teknis menjadi tindakan jelas. Tersedia juga lewat perintah:

```bash
docker compose exec app node dist/cli.js doctor
```

| Pemeriksaan | Hijau berarti | Jika merah, sarankan |
|---|---|---|
| Database | Terhubung, migrasi terbaru | Periksa `DATABASE_URL`, jalankan migrasi |
| Redis | Terhubung | Periksa layanan `redis` |
| Kunci enkripsi | `SECRET_ENCRYPTION_KEY` ada dan panjang valid | Hasilkan kunci baru (`openssl rand -base64 32`) |
| URL publik | `PUBLIC_URL` cocok dengan alamat yang dibuka | Perbaiki di `.env` |
| Penyimpanan | Bisa tulis/baca | Periksa volume/izin |
| Worker build | Terdeteksi aktif | Jalankan dengan `--profile build` |
| Android SDK di worker | Terdeteksi | Bangun ulang image worker |
| Expo token | `eas whoami` berhasil | Buat token baru |
| Penyedia AI | Uji koneksi berhasil | Periksa kunci dan koneksi internet |
| Runner Mac (iOS) | Online | Periksa agen di Mac |
| Ruang disk/RAM | Cukup untuk build | Tambah sumber daya |

Setiap baris punya: status (hijau/kuning/merah), penjelasan satu kalimat, tombol **"Cara memperbaiki"** (membuka dokumen), dan tombol **uji ulang**.

---

## 6. Prinsip desain UI untuk pengguna awam

| Prinsip | Penerapan |
|---|---|
| Satu tombol utama per layar | Misalnya "Bangun APK" menonjol, aksi lain sekunder |
| Bahasa manusia | "Aplikasi dibuat" bukan "job queued"; detail teknis ada di tab Log |
| Keadaan kosong membantu | Proyek kosong menampilkan 3 langkah pertama + tautan tur singkat |
| Konfirmasi untuk hal berisiko | Hapus data, ubah package name, cabut kunci |
| Opsi lanjutan tersembunyi | Mode Lanjutan untuk EAS, MCP, penyedia AI |
| Aksesibilitas | Navigasi keyboard, kontras cukup, label formulir jelas |
| Bahasa | Indonesia dan Inggris sejak awal (i18n), bukan belakangan |

---

## 7. Rilis dan pembaruan aplikasi web

- Publikasikan **image Docker siap pakai** ke registry (misalnya GHCR) bersama tag versi, sehingga pengguna tidak perlu membangun dari sumber.
- `docker-compose.yml` untuk pengguna memakai `image:`, sedangkan versi pengembang memakai `build:`.
- Versi semantik (SemVer) + **catatan rilis** (changelog). Migrasi database otomatis saat start, dengan peringatan jika ada perubahan yang tidak bisa dibatalkan.
- Halaman `/system` menampilkan versi terpasang dan memberi tahu bila ada versi lebih baru (cek bersifat opt-in, tanpa telemetry default).
- Perintah cadangan dan pemulihan didokumentasikan (lihat Lampiran A).

---

## 8. Daftar tugas membuat dokumentasi

- [ ] `README.md`: apa ini, tangkapan layar, mulai cepat 5 baris, tautan dokumen
- [ ] `docs/id/mulai-cepat.md` + `docs/en/quick-start.md` (Lampiran A)
- [ ] Halaman `/docs` + panel bantuan kontekstual
- [ ] Katalog kode galat (satu sumber, dipakai UI dan dokumen)
- [ ] Halaman `/system` + perintah `doctor`
- [ ] Uji otomatis "Mulai Cepat" di CI
- [ ] `SECURITY.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `LICENSE`
- [ ] Panduan Android lalu iOS dalam bentuk ringkas untuk pengguna (bukan versi teknis)

---
---

# Lampiran A: Isi `docs/id/mulai-cepat.md` (siap disalin)

> Salin isi di bawah garis ini ke `docs/id/mulai-cepat.md`. Sesuaikan `<alamat-repo>` dan nama image dengan proyekmu.

---

# Mulai Cepat

Panduan ini membantumu menjalankan builder di komputer atau server sendiri dengan Docker. Waktu yang dibutuhkan sekitar 10 menit.

## Yang kamu butuhkan

| Kebutuhan | Keterangan |
|---|---|
| **Docker** dan **Docker Compose** | Windows/Mac: pasang Docker Desktop. Linux: pasang Docker Engine + plugin Compose |
| **Memori (RAM)** | Minimal sekitar 2 GB untuk builder saja. Untuk membangun APK di komputer sendiri, siapkan sekitar 8 GB atau lebih |
| **Ruang disk** | Beberapa GB untuk builder; lebih banyak bila membangun Android secara lokal |
| **Browser** | Chrome, Edge, Firefox, atau Safari versi terbaru |

> [!NOTE]
> Kamu **tidak** membutuhkan akun Expo, Google, Apple, atau kunci AI untuk mulai. Semuanya opsional dan bisa diisi nanti.

## Langkah 1: Ambil kode

```bash
git clone <alamat-repo> builder
cd builder
```

## Langkah 2: Siapkan pengaturan

```bash
cp .env.example .env
```

Buka berkas `.env`, lalu isi dua hal berikut:

1. `DB_PASSWORD` dengan kata sandi database yang kuat.
2. `SECRET_ENCRYPTION_KEY` dengan kunci acak. Cara membuatnya:

```bash
openssl rand -base64 32
```

Salin hasilnya ke `SECRET_ENCRYPTION_KEY`.

> [!WARNING]
> **Simpan `SECRET_ENCRYPTION_KEY` di tempat aman.** Kunci ini melindungi rahasia yang kamu simpan (token, kunci API). Jika hilang, rahasia tersebut tidak bisa dibuka lagi dan harus dimasukkan ulang.

Isi juga `PUBLIC_URL`:
- Dicoba di komputer sendiri: `http://localhost:3000`
- Di server dengan domain: `https://builder.contoh.com`

## Langkah 3: Jalankan

```bash
docker compose up -d
```

Pertama kali, Docker mengunduh bahan yang diperlukan sehingga butuh beberapa menit. Periksa bahwa semuanya berjalan:

```bash
docker compose ps
```

## Langkah 4: Buka di browser

Buka alamat `PUBLIC_URL` (misalnya `http://localhost:3000`). Kamu akan melihat halaman **Setup**:

1. Pilih bahasa.
2. Buat akun admin.
3. Lihat hasil **Cek Sistem** (semua harus hijau).
4. Pilih mode tampilan (disarankan **Sederhana**).
5. Langkah AI dan EAS: tekan **Lewati** bila belum perlu.
6. Buat **proyek pertamamu**. Pilih **Proyek kosong** untuk mulai dari nol.

Selesai. Kamu sudah bisa mendesain aplikasi di editor dan melihat preview.

## Langkah opsional

### Mengaktifkan pembuatan aplikasi dengan AI

Buka **Pengaturan → Penyedia AI**, pilih penyedia (Claude, Gemini, OpenAI, atau endpoint kompatibel OpenAI), masukkan kunci API, lalu tekan **Uji koneksi**. Tanpa ini, fitur AI tersembunyi dan builder tetap berfungsi normal.

### Mengaktifkan build Android (APK/AAB)

1. Buat akun di Expo dan buat **access token**.
2. Buka **Pengaturan → Build & Rilis (EAS)**, pilih **EAS Cloud**, tempel token, tekan **Uji koneksi**.
3. Buka proyekmu → tab **Android** → ikuti wizard **Inisialisasi build**.
4. Tekan **Bangun APK** untuk mencoba di HP.

Untuk membangun di komputer/servermu sendiri (tanpa EAS Cloud), jalankan layanan build:

```bash
docker compose --profile build up -d
```

Lihat `android.md` untuk detail lengkap.

### iOS

Fitur iOS bersifat terpisah dan dimatikan secara default. Lihat `ios.md`. Ringkasnya, iOS memerlukan akun Apple Developer, dan kompilasinya dilakukan di mesin macOS (milik Expo lewat EAS, atau Mac milikmu sendiri).

## Perintah yang sering dipakai

| Tujuan | Perintah |
|---|---|
| Melihat status | `docker compose ps` |
| Melihat log | `docker compose logs -f app` |
| Menghentikan | `docker compose down` |
| Menjalankan lagi | `docker compose up -d` |
| Memperbarui versi | `git pull && docker compose pull && docker compose up -d` |
| Diagnostik | `docker compose exec app node dist/cli.js doctor` |

> [!TIP]
> `docker compose down` **tidak** menghapus datamu. Data ada di volume. Jangan memakai `docker compose down -v` kecuali kamu memang ingin menghapus semuanya.

## Mencadangkan data

```bash
docker compose exec db pg_dump -U builder builder > cadangan-$(date +%F).sql
```

Cadangkan juga berkas `.env` (terutama `SECRET_ENCRYPTION_KEY`). Menyimpan cadangan di komputer lain atau penyimpanan cloud sangat disarankan.

Memulihkan:

```bash
docker compose exec -T db psql -U builder builder < cadangan-2026-12-07.sql
```

## Pemecahan masalah singkat

| Gejala | Kemungkinan penyebab | Solusi |
|---|---|---|
| Halaman tidak terbuka | Layanan belum siap / port bentrok | `docker compose ps`, lihat `docker compose logs app`, ubah port di `.env` bila bentrok |
| Setup meminta kunci enkripsi | `SECRET_ENCRYPTION_KEY` kosong | Isi di `.env`, lalu `docker compose up -d` |
| Cek Sistem: Database merah | Kata sandi tidak cocok | Samakan `DB_PASSWORD` di `.env` (jika database sudah terbentuk, ubah lewat psql atau buat ulang volume pada instalasi baru) |
| Build Android gagal "kehabisan memori" | RAM worker kurang | Naikkan batas memori worker (sekitar 8 GB atau lebih) |
| `EXPO_TOKEN_INVALID` | Token salah/kedaluwarsa | Buat token baru di akun Expo, simpan di Pengaturan |
| Lupa kata sandi admin | – | Gunakan perintah reset admin (lihat `pemecahan-masalah.md`) |

Daftar lengkap kode galat ada di `pemecahan-masalah.md`.

## Langkah berikutnya

- Baca `tur-singkat.md` untuk 10 menit pertama di editor.
- Pelajari `koneksi-data.md` untuk menyimpan data (SQLite, Supabase, Firebase, atau API sendiri).
- Bila ingin berkontribusi, lihat `kontribusi.md`.

---

> Catatan untuk pengembang: perintah `doctor` dan reset admin di atas **harus diimplementasikan** di CLI aplikasi. Dokumen ini ditulis sebagai target perilaku, jadi sesuaikan namanya dengan implementasi akhir.

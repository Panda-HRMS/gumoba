# Panduan Build iOS (Terpisah, Fase 2)

> Dokumen terpisah dari Android (`android-build-guide.md`). Android jadi prioritas, iOS dikerjakan setelahnya.
> Tanggal: 7 Desember 2026. Cek kembali pedoman Apple dan dokumentasi Expo saat implementasi.

---

## 1. Prinsip dasar

- **iOS hanya bisa dikompilasi di macOS (Xcode).** Tidak bisa di container Linux/Docker.
- Karena itu build iOS **tidak berada di worker Docker Linux**. Ada tiga jalur, dan tiap jalur memutuskan *di mana* kompilasi terjadi.
- Fitur iOS di builder **dimatikan secara default** (`IOS_ENABLED=false`) sampai pengguna memilih jalurnya di Pengaturan.

| Jalur | Kompilasi di | Perlu Mac sendiri? | Tingkat kerumitan |
|---|---|---|---|
| **1. EAS Cloud** (default) | Mesin macOS milik Expo | Tidak | Rendah |
| **2. Runner Mac sendiri** | Mac milik pengguna, agen terpisah dari Docker | Ya | Sedang |
| **3. Xcode manual/mandiri** | Mac milik pengguna, tanpa EAS | Ya | Tinggi |

Pada jalur 1, worker Docker Linux **hanya memicu dan memantau** build. Kompilasinya dilakukan di runner macOS Expo.

---

## 2. Prasyarat dari sisi Apple

| Kebutuhan | Untuk apa |
|---|---|
| **Apple Developer Program** (berbayar, tahunan) | Menandatangani build, TestFlight, App Store |
| **Bundle identifier** unik | Identitas aplikasi (format domain terbalik) |
| **Catatan aplikasi di App Store Connect** | Syarat untuk TestFlight/App Store |
| Sertifikat distribusi + provisioning profile | Penandatanganan (EAS bisa mengelola) |
| Push key (bila memakai notifikasi) | Notifikasi push |
| App Store Connect **API key** | Otomasi CI (membuat/memperbaiki kredensial, submit) |

Tanpa akun Apple Developer, yang masih bisa: **build simulator** (untuk uji di simulator iOS di Mac).

---

## 3. Jenis hasil build

| Jenis | Untuk apa | Butuh akun berbayar? |
|---|---|---|
| **Simulator build** (`.app`) | Uji di simulator Mac | Tidak |
| **Internal / ad hoc** | Dipasang di perangkat terdaftar (UDID) | Ya |
| **TestFlight** | Uji beta lewat Apple | Ya |
| **App Store** | Rilis publik | Ya |

---

## 4. Jalur 1: EAS Cloud dari Docker/Linux (default)

Perintah di worker (sama seperti Android, hanya platform berbeda):

```bash
export EXPO_TOKEN=...
npx eas-cli build --platform ios --profile production --non-interactive --no-wait
```

### 4.1 Kendala utama: kredensial Apple pertama kali

- Pembuatan kredensial pertama (sertifikat, profil, bahkan kunci App Store Connect) biasanya perlu **sesi interaktif** dengan login Apple dan **2FA**. Mode non-interaktif murni tidak bisa menjawab prompt 2FA.
- Kunci App Store Connect API **tidak bisa disiapkan dalam mode non-interaktif**. Jalankan sekali tanpa `--non-interactive`, sesudahnya build otomatis bisa berjalan.
- Untuk CI, EAS mendukung kunci App Store Connect lewat variabel lingkungan: `EXPO_ASC_API_KEY_PATH` (berkas `.p8`), `EXPO_ASC_KEY_ID`, dan `EXPO_ASC_ISSUER_ID`. Ini dipakai terutama saat kredensial perlu diperbaiki (misalnya profil perlu ditandatangani ulang).
- Kredensial untuk internal distribution dan store distribution **berbeda**. Jalankan inisialisasi interaktif untuk **tiap profil** yang akan dipakai.

### 4.2 Wizard "Inisialisasi iOS" di web

Karena langkah interaktif tidak bisa dijalankan dari browser, ada dua pilihan UI:

| Pilihan | Alur |
|---|---|
| **A. Panduan terminal (paling sederhana)** | Web menampilkan perintah untuk dijalankan **sekali** di komputer pengguna (`npx eas-cli build --platform ios`), lalu tombol "Saya sudah selesai" memverifikasi dengan memeriksa kredensial di EAS |
| **B. Kunci ASC API** | Pengguna mengunggah `.p8` + Key ID + Issuer ID ke Pengaturan (terenkripsi), builder memakainya di worker |

Mulai dari A (paling mudah dibangun), tambahkan B sebagai peningkatan.

### 4.3 Kirim ke TestFlight / App Store

```bash
npx eas-cli submit --platform ios --non-interactive
```

Memerlukan App Store Connect API key yang sudah tersimpan untuk aplikasi tersebut.

---

## 5. Jalur 2: Runner Mac sendiri (di luar Docker)

Untuk pengguna yang punya Mac dan ingin kompilasi lokal. Sebuah **agen kecil** berjalan di macOS dan mengambil job dari antrean builder.

```
[Docker: app + redis] ◀── agen mengambil job (koneksi keluar saja) ──┐
                                                                    │
                                              [Mac: builder-agent + Xcode + eas-cli]
```

### 5.1 Menyiapkan Mac

1. Pasang **Xcode** dari App Store lalu terima lisensi: `sudo xcodebuild -license accept`.
2. Pasang Command Line Tools: `xcode-select --install`.
3. Pasang Node.js LTS dan `eas-cli` (`npm install -g eas-cli`).
4. Pasang CocoaPods (atau pastikan toolchain sesuai Expo SDK yang dipakai).
5. Buat **pengguna macOS khusus** untuk agen (jangan akun pribadi, jangan keychain pribadi).
6. Atur `EXPO_TOKEN` untuk agen.
7. Jalankan agen dan sambungkan ke server dengan token pairing yang dibuat di halaman Pengaturan.

### 5.2 Perintah build di agen

```bash
npx eas-cli build --platform ios --profile production --local --non-interactive --output ./out/app.ipa
```

- Tetap membutuhkan autentikasi Expo. Kredensial penandatanganan bisa diambil dari EAS (remote) atau dari `credentials.json` lokal.
- Hasil `.ipa` diunggah balik ke storage builder, lalu dikirim ke App Store Connect lewat `eas submit`, aplikasi **Transporter**, atau `xcrun altool` dengan App Store Connect API key.

### 5.3 Desain agen

| Aspek | Aturan |
|---|---|
| Koneksi | Agen **menarik** job dari server (tanpa membuka port masuk di Mac) |
| Autentikasi | Token pairing per agen, bisa dicabut |
| Isolasi | Direktori kerja sementara per job, dibersihkan setelah selesai |
| Sumber daya | Satu job iOS bersamaan per Mac |
| Rahasia | Hanya diterima untuk durasi job, tidak ditulis ke disk permanen |
| Pemantauan | Heartbeat ke server; status `online/offline/sibuk` tampil di web |

---

## 6. Jalur 3: Xcode mandiri (tanpa EAS)

Untuk yang ingin lepas penuh dari Expo. Dijalankan di Mac:

```bash
npx expo prebuild --platform ios
cd ios && pod install && cd ..

xcodebuild archive \
  -workspace ios/NamaApp.xcworkspace \
  -scheme NamaApp \
  -configuration Release \
  -archivePath build/NamaApp.xcarchive

xcodebuild -exportArchive \
  -archivePath build/NamaApp.xcarchive \
  -exportOptionsPlist ExportOptions.plist \
  -exportPath build/out
```

- Penandatanganan memakai sertifikat dan profil milik pengguna (di keychain Mac atau lewat parameter penandatanganan Xcode).
- Unggah `.ipa` memakai Transporter atau `xcrun altool` dengan App Store Connect API key.
- Ini jalur paling fleksibel namun paling banyak langkah manual. Tawarkan hanya di dokumentasi lanjutan, bukan di UI utama.

---

## 7. Preview App di iOS

- Expo Go punya batasan (tidak mendukung modul native khusus). Untuk preview penuh dibutuhkan **development build** yang dibangun lewat jalur di atas.
- Build **simulator** adalah cara termurah untuk uji di Mac tanpa akun Apple berbayar.
- Perangkat fisik membutuhkan akun Apple Developer dan pendaftaran perangkat (UDID).

---

## 8. Risiko kebijakan yang WAJIB dipahami (penting untuk aplikasi builder)

Pedoman App Review Apple memuat ketentuan yang langsung menyentuh produk seperti ini:

| Topik | Risiko |
|---|---|
| Aplikasi dari **layanan template / generator aplikasi** | Apple bisa menolak aplikasi yang dibuat dari layanan pembuat aplikasi komersial bila tidak diajukan langsung oleh pemilik konten. Pengguna builder sebaiknya mengajukan lewat **akun Apple Developer miliknya sendiri**, bukan akun pemilik platform |
| Aplikasi yang mirip satu sama lain (spam) | Bisa ditolak. Dorong tiap aplikasi punya fungsi/konten yang jelas dan berbeda |
| Fungsi minimal | Aplikasi yang hanya membungkus web atau terlalu sederhana bisa ditolak |
| Mengunduh dan menjalankan kode | Konten/UI berbasis data (schema) umumnya berbeda dari mengunduh kode yang mengubah fungsi utama aplikasi. Tetap hindari eksekusi kode arbitrer dari server |

**Tindakan:** baca ulang **App Review Guidelines** terbaru sebelum merilis fitur iOS, dan tuliskan peringatan ini di dokumentasi serta di wizard iOS. Jangan menjanjikan bahwa semua aplikasi pasti lolos review.

---

## 9. Tampilan di web

```
Tab iOS  (nonaktif sampai diaktifkan)
 ├─ Status jalur      : [EAS Cloud] [Runner Mac] [Mandiri]
 ├─ Prasyarat Apple   : Developer Program ✓/✗, Bundle ID, App Store Connect, Kunci API
 ├─ Inisialisasi      : panduan terminal / unggah kunci ASC
 ├─ Bangun            : [Simulator] [Internal] [TestFlight/App Store]
 └─ Runner Mac        : daftar agen (online/offline), tambah agen baru
```

---

## 10. Kode galat iOS (untuk dokumentasi dalam aplikasi)

| Kode | Arti | Saran |
|---|---|---|
| `IOS_NOT_ENABLED` | Fitur iOS belum diaktifkan | Aktifkan di Pengaturan, pilih jalur |
| `APPLE_PROGRAM_REQUIRED` | Tidak ada akun Apple Developer | Daftar Apple Developer Program, atau pakai build simulator |
| `IOS_CREDENTIALS_NOT_INITIALIZED` | Kredensial belum dibuat | Jalankan inisialisasi interaktif sekali |
| `APPLE_2FA_REQUIRED` | Login Apple butuh kode 2FA | Lakukan inisialisasi di terminal pengguna atau pakai kunci ASC API |
| `ASC_KEY_INVALID` | Kunci App Store Connect salah/izin kurang | Buat ulang kunci dengan peran yang memadai |
| `BUNDLE_ID_TAKEN` | Bundle ID dipakai pihak lain | Ganti bundle ID |
| `MAC_RUNNER_OFFLINE` | Agen Mac tidak aktif | Periksa Mac menyala, terhubung internet, agen berjalan |
| `XCODE_NOT_READY` | Xcode/lisensi belum siap | Terima lisensi, pasang Command Line Tools |
| `PROFILE_EXPIRED` | Profil/sertifikat kedaluwarsa | Perbarui kredensial lewat inisialisasi |

---

## 11. Roadmap iOS (setelah Android stabil)

1. Jalur 1 (EAS Cloud): wizard inisialisasi (panduan terminal), build simulator/internal.
2. TestFlight lewat `eas submit` + dukungan kunci ASC API.
3. Jalur 2: agen Mac (pairing, antrean, heartbeat).
4. Jalur 3: dokumentasi lanjutan (tanpa UI khusus).
5. Dokumen peringatan kebijakan App Review di wizard.

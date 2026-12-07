# Mulai cepat

## Opsi A — Docker (disarankan)

```bash
cp .env.example .env
openssl rand -base64 32   # tempel ke SECRET_ENCRYPTION_KEY
openssl rand -hex 32      # tempel ke JWT_SECRET
docker compose up -d
```

Buka http://localhost:3000. Pengguna pertama otomatis menjadi admin.

Worker build tidak ikut jalan secara default:

```bash
docker compose --profile build up -d worker
```

Android SDK (untuk mode Gradle dan EAS lokal) dipasang dari web: **Settings → Build worker → Install Android SDK**. Worker mengunduhnya ke volume `android-sdk` (±5–6 GB), jadi tetap ada setelah restart. EAS Cloud tidak membutuhkannya.

`SECRET_ENCRYPTION_KEY` di server dan worker **harus sama**. Kalau berbeda, build gagal dengan kode `SECRET_DECRYPT_FAILED`.

## Opsi B — Lokal tanpa Docker

```bash
npm install                 # packages + server + web + worker
npm run app:install         # runtime-app (instalasi terpisah)
export DATABASE_URL=postgres://user:pass@localhost:5432/builder
export JWT_SECRET=... SECRET_ENCRYPTION_KEY=...
npm run dev:server          # :4000
npm run dev:web             # :3000
npm run dev:worker          # opsional
```

Mencoba aplikasi mobile dengan contoh Dashboard:

```bash
npm run build:packages
node scripts/dev-config.mjs       # tulis apps/runtime-app/builder.config.json
npm run dev:app                   # butuh development build, bukan Expo Go
```

Store Expo Go hanya mendukung SDK terbaru. Untuk SDK 58 pakai development build (`npx expo run:android`).

## Alur kerja

1. **Proyek → Buat proyek kosong**.
2. **Target perangkat**: HP/tablet, orientasi, versi Android. Lihat [target-config.md](target-config.md).
3. **Schema**: tulis JSON atau klik *Isi contoh Dashboard*.
4. **Publikasikan**: aplikasi yang sudah terpasang mengambil schema baru saat dibuka.
5. **Build**: pilih profil dan mode.

| Mode | Butuh | Hasil |
|---|---|---|
| EAS Cloud | Expo token + EAS project ID | Link unduh dari expo.dev |
| EAS lokal | Expo token + EAS project ID + JDK/Android SDK di worker | File di server |
| Gradle | JDK 17 + Android SDK di worker | File di server (APK ditandatangani debug key) |

APK/AAB untuk Play Store harus ditandatangani dengan upload key milik Anda. Pakai EAS (credentials dikelola Expo) atau konfigurasi signing sendiri.

## Uji

```bash
npm test          # unit test packages, server, worker
npm run typecheck
```

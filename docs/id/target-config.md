# Target perangkat, versi Android, dan SDK

Diatur per proyek di tab **Target perangkat**. Modelnya ada di `packages/models/src/target.ts`.

## Jenis perangkat

| Pilihan | Efek |
|---|---|
| HP dan tablet | Orientasi mengikuti perangkat; `Grid` memakai `tabletColumns` di tablet |
| HP saja | Orientasi dikunci portrait |
| Tablet | Layout tablet; orientasi bebas |

Tablet = sisi terpendek layar ≥ 600 dp (`useDevice()` di runtime). Android tidak punya flag manifest "hanya HP" yang setara iOS. Untuk membatasi distribusi, atur **Device catalog** di Play Console.

## Versi Android

| Field | Arti | Default |
|---|---|---|
| `minSdk` | Android tertua yang bisa memasang | 24 (Android 7.0) |
| `targetSdk` | Perilaku Android yang diikuti aplikasi | 36 (Android 16) |
| `compileSdk` | SDK untuk kompilasi | 37 (Android 17) |

Aturan validasi:

- `minSdk` ≥ batas minimal Expo SDK (24).
- `minSdk` ≤ `targetSdk` ≤ `compileSdk`.
- `compileSdk` ≥ 37 (bawaan React Native 0.88).
- `targetSdk` < 36 diperbolehkan untuk uji internal, tapi **Google Play menolak upload** (aturan sejak 31 Agustus 2026).

Nilainya diterapkan lewat plugin `expo-build-properties` → `android/gradle.properties`.

## Expo SDK

| SDK | React Native | React | Rilis |
|---|---|---|---|
| 58 | 0.88 | 19.3.0 | 15 Okt 2026 |

Hanya SDK 58 yang dikirim, karena template runtime-app dikunci ke satu set versi native. Variabel `AVAILABLE_SDKS` di `.env` menentukan SDK mana yang aktif. Cara menambah SDK baru ada di [pemeliharaan.md](pemeliharaan.md).

## Izin Android

Izin dihitung otomatis dari komponen yang dipakai (`packages/schema/src/permissions.ts`):

| Komponen/aksi | Izin |
|---|---|
| `scanQr` | CAMERA |
| `voiceInput` | RECORD_AUDIO |
| aksi `notify` | POST_NOTIFICATIONS |

Izin lain diblokir (`android.blockedPermissions`), termasuk media, lokasi, biometrik, dan overlay. Dengan contoh Dashboard, manifest hanya berisi INTERNET dan VIBRATE.

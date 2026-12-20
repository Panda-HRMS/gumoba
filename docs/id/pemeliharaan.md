# Pemeliharaan jangka panjang

Tidak ada versi Expo, React Native, atau Node.js yang didukung selama 5 tahun tanpa update. Yang bisa dibuat adalah proyek yang **mudah dinaikkan versinya** setiap tahun.

## Jendela dukungan resmi

| Komponen | Dukungan | Konsekuensi |
|---|---|---|
| React Native | Hanya 3 versi minor terbaru yang dirawat (rilis ± tiap 2 bulan) | 0.88 berhenti dapat patch saat 0.91 keluar |
| Expo SDK | Store Expo Go hanya mendukung SDK terbaru; perbaikan kritis biasanya hanya untuk SDK terbaru | Naikkan SDK setidaknya sekali setahun |
| Node.js 26 LTS | Sampai 30 April 2029 | Pindah ke Node 28 LTS sebelum itu |
| Node.js 24 LTS | Sampai 30 April 2028 | |
| Google Play | Target API naik setiap Agustus | targetSdk 37 kemungkinan wajib sekitar Agustus 2027 |

## Rutinitas tahunan (± 1 hari kerja)

1. Baca changelog Expo SDK baru (bagian *Breaking changes* dan *Known regressions*).
2. Di `apps/runtime-app`: `npx expo install expo@^<baru> --fix`, lalu `npx expo-doctor`.
3. Tambah entri SDK di `EXPO_SDKS` (`packages/models/src/target.ts`): versi RN, React, minAndroidApi, compileSdk, targetSdk, Node.
4. Naikkan `PLAY_MIN_TARGET_SDK` sesuai aturan Play terbaru.
5. Sesuaikan ARG di `docker/worker-build.Dockerfile` (platform, build-tools, NDK).
6. `npm test && npm run typecheck`, lalu `npx expo prebuild --platform android --clean` dan `npx expo export --platform android`.
7. Ubah `AVAILABLE_SDKS` di `.env`.

## Yang dibuat agar upgrade murah

- Semua versi SDK/Android ada di satu file model (`target.ts`) dan divalidasi Zod.
- Runtime-app tidak bergantung pada workspace; dependensinya bisa di-upgrade sendiri dengan `npx expo install`.
- Tidak ada deep import React Native (`react-native/Libraries/*`); sejak RN 0.87 API TypeScript strict menjadi default.
- Tidak memakai API yang dihapus di SDK 58: libSQL di `expo-sqlite`, `InteractionManager`, `File.write()` sinkron.
- Izin Android dihitung dari schema, jadi perubahan kebijakan Play cukup diatasi di satu tempat.

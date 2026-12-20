# Referensi konfigurasi dan sumbernya

Setiap nilai di bawah diambil dari situs resmi atau dari paket npm resminya, per 7 Desember 2026. Kalau situs resmi berubah, ikuti situsnya.

## Versi inti

| Pengaturan | Nilai | Di mana | Sumber resmi |
|---|---|---|---|
| Expo SDK | 58 (`expo@~58.1.1`) | `apps/runtime-app/package.json` | https://expo.dev/changelog/sdk-58 |
| React Native | 0.88.1 | idem | https://reactnative.dev/blog/2026/10/19/react-native-0.88 |
| React | 19.3.0 | idem | `bundledNativeModules.json` di paket `expo@58.1.1` |
| Versi tiap paket `expo-*` | sesuai `bundledNativeModules.json` | idem | `npx expo install --check` |
| Node.js | `^22.13 \|\| ^24.3 \|\| >=26`; Docker memakai 26 | `package.json` → `engines`, Dockerfile | https://nodejs.org/en/about/previous-releases · `engines` di `expo@58` |
| TypeScript | ~5.9.3 | `package.json` | Sengaja tidak memakai TS 7 sampai Expo/RN menyatakan dukungan |
| eas-cli | 28.x | `eas.json` → `cli.version`, worker | https://docs.expo.dev/eas/json/ |

## Android

| Pengaturan | Nilai | Di mana | Sumber resmi |
|---|---|---|---|
| `minSdkVersion` | 24 | `expo-build-properties` | `gradle/libs.versions.toml` di `react-native@0.88.1` |
| `compileSdkVersion` | 37 | idem | idem; React Native 0.87 blog (compileSdk 37) |
| `targetSdkVersion` | 36 | idem | https://developer.android.com/google/play/requirements/target-sdk |
| Build tools | 37.0.0 | worker Dockerfile | `libs.versions.toml` React Native 0.88.1 |
| NDK | 27.1.12297006 | worker Dockerfile | idem + https://docs.expo.dev/build-reference/infrastructure/ |
| AGP / Gradle | 9.2.1 / 9.4.1 | dihasilkan `expo prebuild` | template `expo-template-bare-minimum@sdk-58` |
| JDK | 17 | worker Dockerfile | Image EAS Android memakai Java 17 (halaman infrastructure di atas) |
| R8 (minify) | aktif di release | default SDK 58 | Changelog SDK 58: `android.enableMinifyInReleaseBuilds=true` |
| Opsi `expo-build-properties` | `android.minSdkVersion` dsb. | `app.config.ts` | https://docs.expo.dev/versions/latest/sdk/build-properties/ |

## Pustaka pihak ketiga

| Paket | Versi | Catatan |
|---|---|---|
| `@react-navigation/*` | 7.x (`latest` di npm) | v8 masih alpha |
| `react-native-gifted-charts` | ^1.4.83 | peer: `react-native-svg`, `expo-linear-gradient` |
| `expo-share-intent` | ^9.0.0 | peer: `expo ^58`, `expo-linking >=58.0.13` |
| `expo-speech-recognition` | ^58.2.0 | Tag npm mengikuti SDK |

## Belum diverifikasi dari sini

- `CMDLINE_TOOLS` di `docker/worker-build.Dockerfile`: nama file diambil dari rilis sebelumnya. Cek nama terbaru di https://developer.android.com/studio#command-line-tools-only. Kalau unduhan gagal, ganti ARG-nya.
- `node:26-slim`, `postgres:18`, `eclipse-temurin:17-jdk-noble`: tag Docker Hub resmi; build image belum dijalankan di lingkungan ini.

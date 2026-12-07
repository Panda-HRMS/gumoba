# Login Google & backup ke Google Drive

Aplikasi bisa menampilkan kartu profil (foto, nama, email Google) dan mem-backup data di HP ke Google Drive milik pengguna, di folder aplikasi tersembunyi (scope `drive.appdata`). Pengguna tidak bisa melihat/mengubah file itu, dan aplikasi tidak bisa melihat file Drive lainnya. Panduan lengkap berbahasa Inggris ada di panel: **Guides → Google sign-in and Drive backup**.

## Ringkas langkahnya

1. **Google Cloud** (console.cloud.google.com) → buat project baru.
2. **APIs & Services → Library → Google Drive API → Enable** (khusus backup).
3. **Google Auth Platform → Get started**: nama aplikasi, email, Audience **External**.
   - **Data Access** → tambah scope `.../auth/drive.appdata` (non-sensitive, tidak perlu review Google).
   - **Audience**: selama status *Testing*, hanya *test users* yang bisa login. Tambahkan Gmail Anda. Kalau sudah siap untuk umum → **Publish app**.
4. **Clients → Create client → Web application** → salin Client ID → di builder: **Design → Screens and app → Sign-in and backup** → centang **Sign in with Google**, tempel di **Web client ID**. Centang juga backup Drive (dan backup harian kalau mau). Tekan **Add a settings screen** → **Publish**.
5. **Build** aplikasinya. Di tab Build, di bawah tombol Download muncul **SHA-1** → klik untuk menyalin.
6. **Clients → Create client → Android** → isi *package name* (lihat App info, mis. `app.builder.kas_toko`) dan SHA-1 → Create. Tunggu ±5 menit, lalu coba login di HP.

Setiap kunci tanda tangan butuh Android client sendiri: build **Gradle only** (debug key), build **EAS** (kunci di expo.dev), dan aplikasi dari **Google Play** (SHA-1 *App signing key* di halaman **App integrity** Play Console).

## Komponen baru

| Komponen | Isi |
|---|---|
| Profile card | Pengguna yang login, atau tombol "Sign in with Google" |
| Drive backup | Tombol **Back up now** dan **Restore**, plus waktu backup terakhir |
| Menu row | Ikon di kotak berwarna lembut, judul, keterangan, panah; bisa teks peringatan merah atau pil seperti "Plus" |
| Section title | Label kecil huruf kapital di atas grup menu |
| Tombol tengah tab bar | Tombol bulat "+" di tengah tab bawah (Screens and app → Tab bar) |

Aksi tombol baru: **Sign in with Google**, **Sign out**, **Back up to Drive**, **Restore from Drive**.

## Yang di-backup

Semua data **On the phone** (SQLite). Data dari REST API tidak ikut karena memang sudah ada di server Anda. **Restore** mengganti data di HP dengan salinan di Drive (ada konfirmasi dulu).

## Kalau gagal

| Pesan | Solusi |
|---|---|
| Google rejected this app… (DEVELOPER_ERROR) | SHA-1 build ini belum didaftarkan, atau package name beda. Cek lalu tunggu 5 menit. |
| Access blocked / app isn't available | Akun belum jadi test user (status Testing). Tambahkan di Audience. |
| The Google Drive API is turned off | Aktifkan Google Drive API di project yang sama. |
| Google sign-in is not set up in this app build | Build ulang setelah login Google dinyalakan. |

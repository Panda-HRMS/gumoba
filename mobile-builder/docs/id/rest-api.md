# Menyambungkan REST API

Sumber data **API** membuat list, tabel, grafik, dan form di aplikasi membaca dan menulis data di server Anda sendiri (bukan di HP). Formatnya REST + JSON biasa.

## Request yang dikirim aplikasi

| Kejadian di aplikasi | Request | Body |
|---|---|---|
| List/tabel/grafik dibuka | `GET {alamat}` | – |
| Tombol **Save the form** | `POST {alamat}` | isi form (JSON) |
| Tombol **Update this row** | `PUT {alamat}/{id}` (atau `PATCH`) | field yang diatur |
| Tombol **Delete this row** | `DELETE {alamat}/{id}` | – |
| Tombol **Call the API** | method & path bebas | field yang diatur |

Selalu mengirim `Accept: application/json`; request ber-body mengirim `Content-Type: application/json`, ditambah header Anda.

## Cara pakai

1. Tab **Design** → panel **Data**.
2. Isi nama (mis. `products`), pilih **From an API**, tekan **Add**.
3. **Address**: `https://api.contoh.com/products` (wajib https).
4. Kalau API butuh kunci: **Headers** → `Authorization` = `Bearer abc123`.
5. Tekan **Test the list request** → muncul kode status, waktu, dan jumlah baris.
6. Kalau muncul *No list*, klik path yang disarankan (mis. `data.items`).
7. Tekan **Use these fields**.
8. Pilih list/grafik di HP → pilih sumber ini → **Publish**.

Preview di builder tidak memanggil API; data asli muncul di hasil tes dan di aplikasi.

## Pengaturan

- **ID field**: default `id`; ganti jika API memakai `_id`, `product_id`, dll.
- **Edit with**: `PUT` (ganti seluruh data) atau `PATCH` (sebagian).
- **Paths, query and retries**: path per operasi (boleh `/{id}/archive` atau URL https lengkap), **Wrap sent data in** (mis. `data` untuk Strapi), query parameter, timeout (default 20 dtk), retry (default 2).

## Aksi "Call the API"

Untuk endpoint khusus (mis. bayar pesanan, login, kirim OTP):

- **Method**: GET/POST/PUT/PATCH/DELETE
- **Path**: `/orders/{item.id}/pay` — `{item.x}`, `{form.x}`, `{params.x}` otomatis diisi
- **Data sent**: nilai `$form.catatan`, `$item.harga`, atau teks tetap. `12`/`true`/`null` dikirim sebagai angka/boolean/null, `0812` tetap teks.
- **On success**: pesan singkat. Setelah POST/PUT/PATCH/DELETE berhasil, list di layar dimuat ulang otomatis.

## Penanganan kode status

| Jawaban | Perilaku aplikasi |
|---|---|
| 200, 201, 202 | Sukses; JSON dibaca, teks biasa juga diterima |
| 204, 205 | Sukses tanpa body |
| 301, 302, 303, 307, 308 | Redirect diikuti otomatis |
| 304 | Pakai salinan terakhir (via `ETag` / `If-None-Match`) |
| 300 & 3xx lain | Error: tidak ada satu tujuan yang jelas |
| 400, 422 | "The server rejected the data" + pesan dari API |
| 401, 403 | Kunci/login salah atau tidak diizinkan |
| 404 | "Not found" |
| 409 | "Conflict" + pesan |
| 408, 429 | Tunggu lalu coba lagi (ikut `Retry-After`) |
| 500, 502, 503, 504 | Coba lagi sampai 2×, lalu "The server had a problem" |
| Tanpa koneksi / timeout | Coba lagi, lalu "Can't reach" / "took too long" |

Retry hanya untuk GET, PUT, DELETE. POST dan PATCH **tidak pernah** diulang, supaya data tidak tersimpan dua kali.

Pesan error diambil dari body API dengan bentuk umum: `message`, `error`, `error.message`, `detail`, `errors[0].message`, atau gaya Laravel `errors: {"title": ["wajib diisi"]}`.

## Contoh server (Express)

```js
app.get("/products", (req, res) => res.json(products));
app.post("/products", (req, res) => { const p = { id: nextId(), ...req.body }; products.push(p); res.status(201).json(p); });
app.patch("/products/:id", (req, res) => { const p = find(req.params.id); if (!p) return res.status(404).json({ message: "Produk tidak ada" }); Object.assign(p, req.body); res.json(p); });
app.delete("/products/:id", (req, res) => { remove(req.params.id); res.status(204).end(); });
```

Laravel `Route::apiResource(...)`, json-server, Supabase REST, Strapi, NestJS CRUD mengikuti pola yang sama.

## Keamanan

Header dan query ikut tertanam di desain yang dipublish, jadi siapa pun yang punya aplikasinya bisa membacanya. Pakai hanya kunci untuk aplikasi publik; kunci rahasia simpan di server Anda sendiri.

## Format JSON (untuk AI/MCP atau Design JSON)

```json
{
  "id": "products",
  "provider": "rest",
  "url": "https://api.contoh.com/products",
  "responsePath": "data",
  "api": {
    "headers": { "Authorization": "Bearer PUBLIC_KEY" },
    "idField": "id",
    "update": { "method": "PATCH" }
  }
}
```

```json
{ "action": "request", "source": "orders", "method": "POST", "path": "/{item.id}/pay", "values": { "note": "$form.note" }, "successMessage": "Lunas" }
```

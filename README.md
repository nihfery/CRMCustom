# CRM Workspace

Aplikasi CRM lokal untuk pelanggan, penawaran, kontrak, faktur, dan pekerjaan tim. Perubahan pada data contoh disimpan di browser yang digunakan.

## Menjalankan aplikasi

Gunakan Node.js 24 atau lebih baru. Dari folder proyek, jalankan perintah berikut.

```sh
npm ci
npm run dev
```

Buka [dashboard](http://localhost:3000/home) atau [asisten Rune](http://localhost:3000/). Pada pemakaian berikutnya cukup jalankan `npm run dev`.

## Mengubah aplikasi

| Bagian | Lokasi |
| --- | --- |
| Nama aplikasi dan deskripsi tab | [src/lib/branding.ts](src/lib/branding.ts) |
| Ikon tab browser | [src/app/favicon.ico](src/app/favicon.ico) |
| Nama dan logo workspace | [Settings → General](http://localhost:3000/settings/general#branding) |
| Tema, warna, dan font | [Settings → Preferences](http://localhost:3000/settings/preferences#theme-colour) |
| Komponen, navigasi, dan gaya CRM | [src/components/sites/accordee/](src/components/sites/accordee/) |
| Gambar, font, dan data tampilan | [public/sites/accordee/](public/sites/accordee/) |

Jalankan `npm run check` untuk memeriksa lint, tipe TypeScript, dan build produksi. Untuk memetakan perubahan ke halaman tertentu, gunakan [panduan modul](docs/research/accordee/README.md) dan [daftar URL](docs/research/accordee/urls.csv).

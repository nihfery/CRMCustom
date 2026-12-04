# Referensi CRM lokal

Jalankan `npm ci` sekali dengan Node.js 24 atau lebih baru, lalu jalankan `npm run dev` dari direktori proyek. Buka [Ask Rune di localhost](http://localhost:3000/). Alamat `/home` membuka dashboard operasional. Antarmuka menggunakan bahasa Inggris dan data contoh yang terlihat di [demo Accordee](https://demo.accordee.app/).

## Menemukan halaman

Daftar ini memuat **1.549 alamat lokal**. Penelusuran halaman, pencarian, panel dan aksi berbagi di demo menghasilkan 1.441 alamat, termasuk 66 tautan penawaran publik. Alamat tambahan membuka aplikasi, rapat, indeks Settings seluler, atau dokumen tertentu berdasarkan ID lokal. ID membedakan dokumen bernama sama milik pelanggan yang berbeda. [Daftar URL](urls.csv)

Kolom `url_sumber` dan `url_lokal` bisa dipakai untuk membuka tampilan yang sama di kedua situs. Parameter dapat memilih invoice, dokumen, filter atau panel. Fragmen dapat memilih percakapan atau tab di dalam suatu record. Daftar terpisah mencatat 325 tujuan eksternal serta asal 357 berkas aset, data kartu, dan unduhan. [Tujuan eksternal](tautan-eksternal.csv) · [Aset dan asalnya](aset.csv)

| Bagian | Isi yang bisa dibuka | Contoh lokal |
| --- | --- | --- |
| Ask Rune dan dashboard | Lima agen bawaan, riwayat chat, pustaka aplikasi, enam tab dashboard, kartu dan grafik | [Ask Rune](http://localhost:3000/) · [Dashboard](http://localhost:3000/home) |
| Inbox, Messages, Emails | 129 notifikasi, 68 utas pesan dan 31 email. Pesan bisa dibuka dari pencarian, dibalas, dan disimpan sebagai draf | [Inbox](http://localhost:3000/inbox) · [Email](http://localhost:3000/emails#EM-002) |
| Meetings, Tasks, Notes | 20 rapat, 49 tugas dan 27 catatan, dengan kalender, tampilan tugas, editor dan tautan ke record terkait | [Kalender](http://localhost:3000/meetings) · [Catatan](http://localhost:3000/notes?note=NT-1) |
| Leads, Customers, Network | 88 lead, 50 baris di tabel pelanggan, profil Global Dynamics tambahan pada `/customers/0`, 140 kontak dan peta relasi | [Pelanggan](http://localhost:3000/customers) · [Billing pelanggan](http://localhost:3000/customers/0#billing) · [Peta](http://localhost:3000/network?map=1) |
| Quotes, Contracts, Helpdesk | 66 penawaran pada tabel, 65 kontrak dan 160 tiket dukungan, termasuk riwayat dan tab terkait yang ditampilkan sumber | [Kontrak](http://localhost:3000/contracts/CT-1002) · [Tiket jatuh tempo](http://localhost:3000/helpdesk?view=due) |
| Documents dan Whiteboards | 23 entri dokumen dengan pratinjau dan unduhan, 16 papan dengan 302 objek serta 20 templat | [Dokumen](http://localhost:3000/documents) · [Whiteboard](http://localhost:3000/whiteboards/WB-1001) |
| Workflows | 31 workflow, editor langkah, status, riwayat simulasi dan pembuatan dari templat atau formulir | [Daftar](http://localhost:3000/workflows) · [Buat workflow](http://localhost:3000/workflows/new) |
| Invoices, Balances, Transactions | 236 invoice termasuk 36 tagihan mendatang, 21 saldo pelanggan, dan 178 transaksi | [Invoice](http://localhost:3000/invoices?open=INV-00001) · [Transaksi](http://localhost:3000/transactions) |
| Apps dan Memory | 64 aplikasi dengan deskripsi, konfigurasi dan tautan sumber, serta 15 percakapan contoh di Memory | [Stripe MCP](http://localhost:3000/apps?app=stripe) · [Memory](http://localhost:3000/memory) |
| Settings | 21 halaman untuk workspace, tampilan, sidebar, agen AI, bidang khusus, tahap pipeline, billing, keamanan dan pengaturan lain | [Settings](http://localhost:3000/settings/general) |

## Alur yang bisa dicoba

| Mulai di | Aksi dan hasil yang dapat diperiksa |
| --- | --- |
| [Dashboard](http://localhost:3000/home) | Klik **Edit Cards**. Kartu tetap berada di tab yang sedang dibuka. Seret pegangan kartu atau gunakan tombol panah, ubah ukuran, dan duplikasi kartu. **Add Dashboard** membuat tab yang dapat diberi nama sendiri. **Add Card** menyediakan 41 pilihan. Muat ulang untuk melihat susunan yang tersimpan. |
| [Customers](http://localhost:3000/customers) | **Filter & Sort** memperbarui baris dan jumlah hasil. Klik judul kolom untuk mengurutkan atau memfilter kolom itu. Pilih beberapa baris untuk mengubah rating, pemilik akun, atau tag sekaligus. **View** menyediakan Table, List, Kanban, Grouped, Gallery, Folders, Map, dan Timeline. Memindahkan kartu Kanban mengubah data pelanggan. |
| [Heritage Manufacturing](http://localhost:3000/customers/1) | Gunakan menu di samping **Location** untuk mengubah kota, lalu periksa tabel pelanggan. **Add Note** membuka editor dengan perusahaan terisi. Setiap profil memiliki angka dan riwayatnya sendiri, dengan 19 pilihan kartu serta rentang grafik 3, 6 dan 12 bulan. Susunan kartu profil berlaku juga saat pindah pelanggan, sesuai perilaku demo. |
| [Network](http://localhost:3000/network) | **Add person** membuka pemilih perusahaan dengan pencarian. Simpan kontak, buka kembali melalui URL-nya, lalu pilih **Email**, **Meeting**, **Note** atau **Task**. Formulir membawa konteks perusahaan atau alamat penerima. |
| [Leads](http://localhost:3000/leads) dan [Quotes](http://localhost:3000/quotes) | Buat lead, pilih tahap, buat penawaran, lalu edit baris harga, diskon, pajak, dan jadwal penagihan. Penawaran yang diterbitkan memiliki halaman pelanggan tersendiri. Tanda tangan memperbarui tahap lead, membuat kontrak dan menerbitkan invoice pertama. Versi penawaran dan keputusan pelanggan dapat dibuka lagi. [Contoh halaman pelanggan untuk QT-1063](http://localhost:3000/q/qt10631wwq5f) |
| [Invoices](http://localhost:3000/invoices) | Pilih pelanggan, kontrak, dan templat. Edit jumlah atau tarif, periksa diskon dan pajak, kemudian simpan sebagai draf. Pengiriman lokal mengunci isi tagihan. Menu tindakan menyediakan cetak PDF, pengiriman ulang, dan berbagi ke Messages. **Mark as paid** memperbarui status dan saldo. |
| [Helpdesk](http://localhost:3000/helpdesk) | Buat tiket dari pemilihan pelanggan sampai pengisian masalah. Ubah penanggung jawab, prioritas dan antrean, tambahkan balasan atau catatan internal, unggah lampiran, buat tugas, atau gabungkan dua tiket. Riwayat mencatat tindakan pada tiket terkait. |
| [Notes](http://localhost:3000/notes?note=NT-1) | Editor mendukung perintah blok dengan `/`, templat, gambar, favorit, serta tautan ke record pelanggan. Dari catatan yang terkait rapat, buka rapatnya dan kembali ke catatan. Perubahan isi tersimpan saat halaman dimuat ulang. |

Workspace baru dibuat dalam empat langkah. Pengaturan umum menerima logo lokal dan menyediakan tautan untuk mengubah warna tema. Alamat lama `/settings/plans` mengarah ke `/settings/general`.

## Struktur kode

| Lokasi | Peran |
| --- | --- |
| `src/app/page.tsx`, `src/app/[...segments]/page.tsx` | Halaman awal, metadata, parameter URL, pemilihan modul dan 404 |
| `src/lib/accordee.ts` | Memuat definisi halaman dan dataset lokal dari katalog rute |
| `src/components/sites/accordee/AgentHome.tsx`, `ChatComposer.tsx`, `Discovery.tsx` | Agen, editor chat, aplikasi yang disarankan dan riwayat |
| `src/components/sites/accordee/WorkspaceShell.tsx`, `SettingsFrame.tsx` | Sidebar, pencarian, shortcut, header, tema dan pengaturan |
| `src/components/sites/accordee/CrmModule.tsx`, `WorkspaceBlocks.tsx`, `catalog/` | Tabel dan grafik, pilihan tab, panel record, ekspor, rute dan data contoh |
| `src/components/sites/accordee/` | Komponen khusus kalender, email, pesan, tugas, dokumen, workflow, whiteboard dan pustaka aplikasi |
| `public/sites/accordee/` | Font, logo, avatar, ikon, dokumen unduhan, pratinjau whiteboard serta data tampilan JSON |

## Tampilan dan verifikasi

Font utama adalah Inter. Sapaan pada halaman agen menggunakan Hedvig Letters Serif. Pada viewport desktop 1440 × 900, sidebar memiliki lebar awal 196 px. Di ponsel, menu berpindah ke drawer dan daftar kartu dapat digeser. Gambar di bawah mendokumentasikan versi awal sebelum penyesuaian lokal, dengan ukuran viewport dan posisi gulir yang sama.

- Ask Rune pada [desktop](../../design-references/accordee/comparison-desktop.webp) dan [ponsel](../../design-references/accordee/comparison-mobile.webp).
- Grafik dan kartu pada [dashboard](../../design-references/accordee/comparison-dashboard.webp).
- Profil pelanggan serta kartu billing pada [halaman pelanggan](../../design-references/accordee/comparison-customer.webp).
- Mode [Edit Cards](../../design-references/accordee/comparison-dashboard-edit.webp) dan [Filter & Sort pelanggan](../../design-references/accordee/comparison-customers-filter.webp). Pada kedua gambar ini demo ada di kiri dan localhost di kanan.
- Formulir [lead baru di desktop](../../design-references/accordee/comparison-sales-wizard.webp) dan [penawaran publik di ponsel](../../design-references/accordee/comparison-sales-proposal-mobile.webp).

Untuk mengecek kode, jalankan `npm run check`. Perintah ini menjalankan ESLint, TypeScript, dan build produksi. Pemeriksaan katalog memvalidasi referensi file, isi tab, ikon dan gambar. Pengujian browser mencakup navigasi antarmodul, filter invoice, perubahan rentang grafik, penyimpanan catatan, ekspor CSV, dokumen, rapat, whiteboard, workflow, serta pengaturan di desktop dan ponsel.

Server produksi lokal mengembalikan HTTP 200 dengan isi halaman untuk **1.255 kombinasi path dan parameter**. Sebanyak 294 variasi lainnya memilih fragmen di browser. Pengujian browser membuka tab dari fragmen dan memastikan alamat yang tak dikenal menghasilkan 404.

Dalam sesi uji terpisah, menandai invoice INV-00007 sebesar $420 sebagai lunas menurunkan saldo Summit Software Systems dari $840 menjadi $420. Angka **Owed to you** pada Customers dan Dashboard juga berubah dari $186.250 menjadi $185.830. Sesi uji lain membuat faktur dari tiga unit seharga $250, diskon 10%, dan pajak 10%. Total $742,50 muncul di draf, pada invoice yang dikirim, dan di hasil cetak PDF.

Perubahan tersimpan di browser yang dipakai. Penawaran baru, tanda tangan, pesan, draf dan lampiran kembali tersedia setelah memuat ulang pada alamat localhost yang sama. Browser lain mempunyai data lokalnya sendiri. Chat AI dan brief Rune menggunakan respons atau aturan lokal. Pengiriman ke alamat email sungguhan, pembayaran, autentikasi penyedia, dan eksekusi workflow memerlukan layanan eksternal. Tautan dokumentasi integrasi membuka situs penyedianya. Selisih tampilan yang masih terlihat mencakup jarak kontrol filter dan ukuran beberapa menu pada ponsel.

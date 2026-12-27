# 3SPADA Cloudflare Worker

Backend API tahap awal untuk Cloudflare Workers + Cloudflare D1.

## D1 binding
Database: `3spada-db`
Binding: `DB`
Database ID: `ff1db959-c1c3-48f4-a02e-b73a54eec61b`

## Initialize schema
Untuk database baru, buka Cloudflare Dashboard > Storage & databases > D1 SQL Database, lalu jalankan isi file `schema.sql`.

Untuk database staging yang sudah berjalan, database D1 yang digunakan adalah `3spada-staging`. Sebelum memasang Worker dengan fitur absensi otomatis, buka database tersebut > Console, lalu jalankan seluruh isi file `migrations/0008_attendance_automation.sql`. Migrasi ini membuat tabel kalender libur nasional dan catatan penutupan sesi, sekaligus mengisi tanggal libur nasional 2026–2027. Jangan deploy Worker baru sebelum migrasi ini selesai.

## Attendance automation
- Sesi latihan dihitung setiap hari kalender, termasuk Sabtu/Minggu dan hari cuti bersama.
- Hanya tanggal yang tercantum sebagai **Hari Libur Nasional** yang dibebaskan dari absensi. Tanggal Cuti Bersama tidak otomatis libur.
- Anggota dengan role `player` atau `community` wajib memilih HADIR atau IZIN sebelum hari berakhir.
- Cron menutup tanggal sebelumnya setiap pukul 00.05 Asia/Pontianak (17.05 UTC). Anggota tanpa catatan akan mendapat status ALPHA.
- Tanggal awal otomasi saat ini 27 Desember 2026. Cron idempoten dan tidak menimpa HADIR/IZIN yang sudah tersimpan.
- Setiap pembaruan daftar libur tahunan perlu memasukkan tanggal resmi baru ke tabel `attendance_national_holidays`.


## Deploy
Dari folder `backend/worker`:
```bash
npm install
npx wrangler deploy --env staging
```

Perintah di atas memasang Worker staging beserta Cron Trigger yang sudah didefinisikan di `wrangler.jsonc`. Deploy production dilakukan terpisah tanpa `--env staging`, setelah migrasi 0008 juga diterapkan ke database production.

Worker URL akan berbentuk `https://3spada-api-staging.<subdomain>.workers.dev` untuk staging.

## Current scope
API Worker sudah menangani autentikasi, role authorization, pengumuman, absensi, statistik pertandingan, laporan performa, dan admin write endpoints. Pertahankan layanan lama sampai seluruh alur dan data produksi selesai diverifikasi.


## Weekly Player Spotlight (Supabase Storage)
The admin panel uploads the weekly player PNG to the Supabase Storage bucket `weekly-player`. The bucket must be created in Supabase Dashboard > Storage and configured as **Public** so the homepage can display the image.

Worker variables are configured in `wrangler.jsonc`:
- `SUPABASE_URL`: project URL.
- `SUPABASE_BUCKET`: `weekly-player`.

Set the Supabase **secret key** as a Worker secret (never commit it or expose it in frontend code):

```bash
npx wrangler secret put SUPABASE_SECRET_KEY --env staging
npx wrangler secret put SUPABASE_SECRET_KEY
```

For the first prompt, paste the Supabase project's secret key. The first command configures staging; the second configures production. Deploy staging from this directory with:

```bash
npx wrangler deploy --env staging
```

After the secret is configured and the Worker is deployed, admins can open Dashboard > Panel Admin > Weekly Player to upload a transparent PNG (maximum 4 MB), set player name/IGN and publication dates. The homepage reads the current spotlight through the Worker API; weekly changes do not require a Pages redeploy.

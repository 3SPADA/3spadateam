# 3SPADA Cloudflare Worker

Backend API tahap awal untuk Cloudflare Workers + Cloudflare D1.

## D1 binding
Database: `3spada-db`
Binding: `DB`
Database ID: `ff1db959-c1c3-48f4-a02e-b73a54eec61b`

## Initialize schema
Buka Cloudflare Dashboard > Storage & databases > D1 SQL Database > 3spada-db > Console.
Jalankan isi file `schema.sql` dari folder ini.

## Deploy
Dari folder `backend/worker`:
`npm install`
`npx wrangler deploy`

Worker URL akan berbentuk `https://3spada-api.<subdomain>.workers.dev`.
Atur frontend API base URL ke URL Worker setelah deploy.

## Current scope
Health check dan public read endpoints sudah menggunakan D1.
Login/register, role authorization, admin write endpoints, announcements, attendance, match statistics, dan laporan performa masih perlu dipindahkan dari Express sebelum Railway dapat dihentikan. Jangan hapus database atau layanan lama sampai pengujian migrasi lengkap.


## Weekly Player Spotlight (R2)
The admin panel uploads the weekly player PNG to Cloudflare R2. Create both buckets once:

```bash
npx wrangler r2 bucket create 3spada-weekly-assets
npx wrangler r2 bucket create 3spada-weekly-assets-staging
```

The Worker binds the production bucket as `WEEKLY_ASSETS` and the staging bucket under the `staging` environment. Deploy staging from this directory with:

```bash
npx wrangler deploy --env staging
```

After the R2 buckets exist and the Worker is deployed, admins can open Dashboard > Panel Admin > Weekly Player to upload a transparent PNG (maximum 4 MB), set the player name/IGN and publication dates. The homepage reads the current spotlight from the API; weekly changes do not require a Pages redeploy.

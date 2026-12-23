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

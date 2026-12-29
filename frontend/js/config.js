// API utama 3SPADA: Cloudflare Workers + D1.
// Domain production memakai API production; seluruh Pages Preview dan localhost
// diarahkan ke staging agar pengujian tidak menyentuh data production.
const PRODUCTION_API = 'https://api.3spada.my.id/api';
const STAGING_API = 'https://3spada-api-staging.r3dlavaofficial.workers.dev/api';

const hostname = window.location.hostname;
const isProduction =
  hostname === '3spada.my.id' ||
  hostname === 'www.3spada.my.id' ||
  hostname === '3spadateam.pages.dev';

const API_BASE = isProduction ? PRODUCTION_API : STAGING_API;

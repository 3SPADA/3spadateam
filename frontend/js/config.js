// API configuration 3SPADA.
// Domain production menggunakan API production.
// Cloudflare Pages Preview dan localhost menggunakan API staging.

const PRODUCTION_API = 'https://api.3spada.my.id/api';
const STAGING_API = 'https://3spada-api-staging.r3dlavaofficial.workers.dev/api';

const hostname = window.location.hostname;

const isProduction =
  hostname === '3spada.my.id' ||
  hostname === 'www.3spada.my.id' ||
  hostname === '3spadateam.pages.dev';

const API_BASE = isProduction ? PRODUCTION_API : STAGING_API;

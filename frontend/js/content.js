// Dipakai di semua halaman publik (home, team, about) untuk mengisi teks
// yang bisa diedit admin. Elemen dengan id "c-<key>" diisi textContent-nya,
// elemen dengan id "href-<key>" diisi atribut href-nya.
(async () => {
  try {
    const res = await fetch(API_BASE + '/content');
    const content = await res.json();
    Object.entries(content).forEach(([key, value]) => {
      const textEl = document.getElementById('c-' + key);
      if (textEl) textEl.textContent = value;

      const hrefEl = document.getElementById('href-' + key);
      if (hrefEl) hrefEl.setAttribute('href', value);
    });
  } catch (err) {
    console.error('Gagal memuat teks halaman:', err);

  // Admin-only draft preview bridge. Drafts are applied only when this page
  // is opened in the same-origin admin iframe; normal public visits are unchanged.
  let adminDraftPreview = null;
  const applyAdminDraftPreview = () => {
    if (!adminDraftPreview || new URLSearchParams(location.search).get('adminPreview') !== '1') return;
    Object.entries(adminDraftPreview).forEach(([key, value]) => {
      const textEl = document.getElementById('c-' + key);
      if (textEl) textEl.textContent = value == null ? '' : String(value);
      const hrefEl = document.getElementById('href-' + key);
      if (hrefEl) hrefEl.setAttribute('href', value == null ? '' : String(value));
    });
  };
  if (new URLSearchParams(location.search).get('adminPreview') === '1') {
    window.addEventListener('message', event => {
      if (event.origin !== location.origin || event.source !== window.parent) return;
      if (event.data?.type !== '3spada-admin-content-preview' || !event.data.content || typeof event.data.content !== 'object') return;
      adminDraftPreview = event.data.content;
      applyAdminDraftPreview();
    });
    document.addEventListener('content-loaded', applyAdminDraftPreview);
  }

  } finally {
    // Kasih tahu script lain (animate.js) kalau teks dari API sudah kepasang,
    // biar animasi angka statistik pakai nilai yang benar, bukan placeholder HTML.
    document.dispatchEvent(new CustomEvent('content-loaded'));
  }
})();

// Dipakai di semua halaman publik (home, team, about) untuk mengisi teks
// yang bisa diedit admin. Elemen dengan id "c-<key>" diisi textContent-nya,
// elemen dengan id "href-<key>" diisi atribut href-nya.
window.__3spadaContentPromise = (async () => {
  // Admin-only draft preview bridge. Register it before fetching saved content
  // so the first draft message cannot be missed while the page is loading.
  const isAdminPreview = new URLSearchParams(location.search).get('adminPreview') === '1';
  let adminDraftPreview = null;

  const applyAdminDraftPreview = () => {
    if (!isAdminPreview || !adminDraftPreview) return;
    Object.entries(adminDraftPreview).forEach(([key, value]) => {
      const textEl = document.getElementById('c-' + key);
      if (textEl) textEl.textContent = value == null ? '' : String(value);

      const hrefEl = document.getElementById('href-' + key);
      if (hrefEl) hrefEl.setAttribute('href', value == null ? '' : String(value));
    });
  };

  if (isAdminPreview) {
    window.addEventListener('message', event => {
      if (event.origin !== location.origin || event.source !== window.parent) return;
      if (event.data?.type !== '3spada-admin-content-preview' ||
          !event.data.content || typeof event.data.content !== 'object' ||
          Array.isArray(event.data.content)) return;
      adminDraftPreview = event.data.content;
      applyAdminDraftPreview();
    });
    document.addEventListener('content-loaded', applyAdminDraftPreview);
  }

  try {
    const res = await fetch(API_BASE + '/content');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const content = await res.json();
    window.__3spadaContentData = content;
    Object.entries(content).forEach(([key, value]) => {
      const normalizedValue = value == null ? '' : String(value);
      const textEl = document.getElementById('c-' + key);
      if (textEl) textEl.textContent = normalizedValue;

      const hrefEl = document.getElementById('href-' + key);
      if (hrefEl) hrefEl.setAttribute('href', normalizedValue);
    });
    return content;
  } catch (err) {
    console.error('Gagal memuat teks halaman:', err);
    return null;
  } finally {
    // Re-apply draft after saved content loads, and let dependent scripts
    // (such as animate.js) know that content initialization has completed.
    applyAdminDraftPreview();
    document.dispatchEvent(new CustomEvent('content-loaded'));
  }
})();

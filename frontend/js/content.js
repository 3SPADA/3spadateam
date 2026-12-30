// Dipakai di semua halaman publik (home, team, about) untuk mengisi teks
// yang bisa diedit admin. Elemen dengan id "c-<key>" diisi textContent-nya,
// elemen dengan id "href-<key>" diisi atribut href-nya.
window.__3spadaContentPromise = (async () => {
  // Admin-only draft preview bridge. Register it before fetching saved content
  // so the first draft message cannot be missed while the page is loading.
  const isAdminPreview = new URLSearchParams(location.search).get('adminPreview') === '1';

  // Admin-managed social links may be entered as a bare domain/profile URL.
  // Normalize them to absolute HTTPS URLs so the browser does not resolve
  // them as relative paths under /about/ (which can look like a redirect).
  const normalizeManagedHref = (key, value) => {
    const raw = String(value == null ? '' : value).trim();
    if (!raw) return '';
    if (key === 'contact_email_url') {
      if (/^mailto:/i.test(raw)) return raw;
      if (/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(raw)) return 'mailto:' + raw;
    }
    if (/^https?:\\/\\//i.test(raw)) return raw;
    if (/^\\/\\//.test(raw)) return 'https:' + raw;
    // Never allow executable or unsupported schemes from editable content.
    if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) return '';
    return 'https://' + raw.replace(/^\\/+/, '');
  };

  const applyManagedHref = (element, key, value) => {
    const href = normalizeManagedHref(key, value);
    element.setAttribute('href', href || '#');
    if (/^https?:\\/\\//i.test(href)) {
      element.setAttribute('target', '_blank');
      element.setAttribute('rel', 'noopener noreferrer');
      element.removeAttribute('aria-disabled');
      element.removeAttribute('tabindex');
    } else {
      element.removeAttribute('target');
      element.removeAttribute('rel');
      if (href) {
        element.removeAttribute('aria-disabled');
        element.removeAttribute('tabindex');
      } else {
        element.setAttribute('aria-disabled', 'true');
        element.setAttribute('tabindex', '-1');
      }
    }
  };
  let adminDraftPreview = null;

  const applyAdminDraftPreview = () => {
    if (!isAdminPreview || !adminDraftPreview) return;
    Object.entries(adminDraftPreview).forEach(([key, value]) => {
      const textEl = document.getElementById('c-' + key);
      if (textEl) textEl.textContent = value == null ? '' : String(value);

      const hrefEl = document.getElementById('href-' + key);
      if (hrefEl) applyManagedHref(hrefEl, key, value);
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
      if (hrefEl) applyManagedHref(hrefEl, key, normalizedValue);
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

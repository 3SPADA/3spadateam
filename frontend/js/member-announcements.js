async function loadAnnouncements(authHeaders) {
  const list = document.getElementById('announcements-list');
  if (!list) return;
  try {
    const res = await fetch(API_BASE + '/announcements', { headers: authHeaders });
    const rows = await res.json();
    if (!res.ok) throw new Error(rows.error || 'Gagal memuat pengumuman');

    if (rows.length === 0) {
      list.innerHTML = '<p style="color:var(--muted); font-size:14px; margin:0;">Belum ada pengumuman.</p>';
      return;
    }

    list.innerHTML = rows.map(a => `
      <div class="announcement-item${a.pinned ? ' pinned' : ''}">
        <div class="announcement-head">
          <div class="announcement-title">${escapeHtml(a.title)}</div>
          ${a.pinned ? '<span class="pin-badge">Disematkan</span>' : ''}
        </div>
        <p class="announcement-msg">${escapeHtml(a.message)}</p>
        <div class="announcement-meta">${escapeHtml(a.created_by_name || 'Staff')} &middot; ${escapeHtml(a.created_at)}</div>
      </div>
    `).join('');
  } catch (err) {
    list.innerHTML = '<p style="color:var(--loss); font-size:14px; margin:0;">Gagal memuat pengumuman.</p>';
  }
}

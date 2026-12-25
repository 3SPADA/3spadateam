// Mengisi halaman Team dengan roster asli dari akun yang terdaftar (GET /api/roster).

const AVATAR_COLORS = ['#ff2e4d', '#4a5568', '#33c17a', '#c9a227', '#6c7686', '#8a5cf6', '#2b9fd6'];

function initialsFromName(name) {
  const parts = name.trim().split(/\s+/);
  const letters = parts.length >= 2 ? parts[0][0] + parts[1][0] : name.slice(0, 2);
  return letters.toUpperCase();
}

function avatarColorFor(id) {
  return AVATAR_COLORS[id % AVATAR_COLORS.length];
}

function renderPlayerCard(p) {
  return window.TeamCards.create(p);
}

function renderRoster(box, records, emptyMessage) {
  box.replaceChildren();
  if (!records.length) {
    const empty = document.createElement('div');
    empty.className = 'roster-empty';
    empty.textContent = emptyMessage;
    box.append(empty);
    return;
  }
  const fragment = document.createDocumentFragment();
  records.forEach(record => fragment.append(window.TeamCards.create(record)));
  box.append(fragment);
}

(async () => {
  const playersBox = document.getElementById('roster-players');
  const staffBox = document.getElementById('roster-staff');

  try {
    const res = await fetch(API_BASE + '/roster');
    const roster = await res.json();

    const players = roster.filter(r => r.role === 'player');
    const staff = roster.filter(r => r.role === 'staff' || r.role === 'admin');

    renderRoster(playersBox, players, 'Belum ada player terdaftar.');
    renderRoster(staffBox, staff, 'Belum ada staff terdaftar.');
  } catch (err) {
    playersBox.innerHTML = '<div style="color:var(--loss); padding:20px;">Gagal memuat roster.</div>';
    staffBox.innerHTML = '<div style="color:var(--loss); padding:20px;">Gagal memuat roster.</div>';
  }

  // ---------- ACHIEVEMENT ----------
  const achList = document.getElementById('achievement-list');
  try {
    const res = await fetch(API_BASE + '/achievements');
    const achievements = await res.json();

    achList.innerHTML = achievements.length
      ? achievements.map(a => `
          <div class="achievement-card">
            <div class="achievement-year">${escapeHtml(a.year || '-')}</div>
            <div>
              <div class="achievement-title">${escapeHtml(a.title)}</div>
              ${a.description ? `<p class="achievement-desc">${escapeHtml(a.description)}</p>` : ''}
            </div>
          </div>`).join('')
      : '<div class="achievement-card"><div style="color:var(--muted)">Belum ada achievement yang dicatat.</div></div>';
  } catch (err) {
    achList.innerHTML = '<div class="achievement-card"><div style="color:var(--loss)">Gagal memuat achievement.</div></div>';
  }
})();

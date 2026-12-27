// Mengisi halaman Team dengan roster asli dari akun yang terdaftar (GET /api/roster).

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
  const groups = new Map();
  records.forEach(record => {
    const key = record.division_id ? String(record.division_id) : 'unassigned';
    if (!groups.has(key)) groups.set(key, { name: record.division_name || 'Belum ditempatkan', color: record.division_color || '#777777', records: [] });
    groups.get(key).records.push(record);
  });
  groups.forEach(group => {
    const section = document.createElement('section');
    section.className = 'roster-division';
    const heading = document.createElement('div');
    heading.className = 'roster-division-heading';
    heading.style.setProperty('--division-color', group.color);
    const title = document.createElement('h3');
    title.textContent = group.name;
    const count = document.createElement('span');
    count.textContent = String(group.records.length) + ' anggota';
    heading.append(title, count);
    const cards = document.createElement('div');
    cards.className = 'roster-division-cards';
    group.records.forEach(record => cards.append(window.TeamCards.create(record)));
    section.append(heading, cards);
    fragment.append(section);
  });
  box.append(fragment);
  if (box.classList.contains('active')) attachRosterChainFX(box);
}

function attachRosterChainFX(box) {
  if (!box || !window.ChainFX) return;
  box.querySelectorAll('.tc25-card-wrap').forEach(wadah => {
    if (wadah.dataset.chainFxAttached === 'true') return;
    const kartu = wadah.querySelector('.tc25-card');
    if (!kartu || wadah.offsetWidth === 0 || wadah.offsetHeight === 0) return;
    window.ChainFX.attach(wadah, kartu);
    wadah.dataset.chainFxAttached = 'true';
  });
}

window.addEventListener('team:tab-open', event => {
  const group = event.detail && event.detail.group;
  if (group === 'staff') attachRosterChainFX(document.getElementById('roster-staff'));
  if (group === 'players') attachRosterChainFX(document.getElementById('roster-players'));
});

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
    playersBox.replaceChildren();
    staffBox.replaceChildren();
    const playerError = document.createElement('div');
    const staffError = document.createElement('div');
    playerError.className = 'roster-empty';
    staffError.className = 'roster-empty';
    playerError.textContent = 'Gagal memuat roster.';
    staffError.textContent = 'Gagal memuat roster.';
    playersBox.append(playerError);
    staffBox.append(staffError);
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

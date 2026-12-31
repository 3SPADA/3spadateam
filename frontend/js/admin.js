// Dialog konfirmasi terpusat agar tidak memakai popup native browser.
function showAdminConfirm(message, options = {}) {
  return new Promise(resolve => {
    let overlay = document.getElementById('admin-confirm-overlay');
    if (!overlay) {
      const style = document.createElement('style');
      style.id = 'admin-confirm-style';
      style.textContent = ".admin-confirm-overlay{position:fixed;inset:0;z-index:10050;display:grid;place-items:center;padding:22px;background:rgba(4,4,8,.78);backdrop-filter:blur(9px);opacity:0;visibility:hidden;transition:opacity .18s ease,visibility .18s ease}.admin-confirm-overlay.is-open{opacity:1;visibility:visible}.admin-confirm-card{width:min(100%,440px);padding:26px;background:var(--ink-2,#151519);border:1px solid var(--line,#303039);box-shadow:0 28px 90px #000c;color:var(--paper,#f4f4f6);transform:translateY(12px) scale(.98);transition:transform .18s ease}.admin-confirm-overlay.is-open .admin-confirm-card{transform:translateY(0) scale(1)}.admin-confirm-kicker{margin:0 0 7px;color:var(--red,#ff3154);font:600 10px 'IBM Plex Mono',monospace;letter-spacing:.16em;text-transform:uppercase}.admin-confirm-title{margin:0 0 10px;font:700 30px 'Big Shoulders Display',sans-serif;text-transform:uppercase}.admin-confirm-message{margin:0;color:var(--muted,#a1a1aa);font-size:14px;line-height:1.65;white-space:pre-wrap}.admin-confirm-actions{display:flex;justify-content:flex-end;gap:10px;margin-top:24px}.admin-confirm-actions button{min-width:112px;padding:11px 16px;border:1px solid var(--line,#303039);font:600 12px 'IBM Plex Sans',sans-serif;cursor:pointer}.admin-confirm-cancel{background:transparent;color:var(--paper,#f4f4f6)}.admin-confirm-accept{background:var(--red,#ff3154);border-color:var(--red,#ff3154)!important;color:white}.admin-confirm-actions button:focus-visible{outline:2px solid white;outline-offset:3px}@media(max-width:480px){.admin-confirm-card{padding:22px 18px}.admin-confirm-actions{flex-direction:column-reverse}.admin-confirm-actions button{width:100%}}";
      document.head.appendChild(style);
      overlay = document.createElement('div');
      overlay.id = 'admin-confirm-overlay';
      overlay.className = 'admin-confirm-overlay';
      overlay.innerHTML = '<section class="admin-confirm-card" role="dialog" aria-modal="true" aria-labelledby="admin-confirm-title" aria-describedby="admin-confirm-message"><p class="admin-confirm-kicker">3SPADA ADMIN</p><h2 class="admin-confirm-title" id="admin-confirm-title">Konfirmasi tindakan</h2><p class="admin-confirm-message" id="admin-confirm-message"></p><div class="admin-confirm-actions"><button type="button" class="admin-confirm-cancel">Batal</button><button type="button" class="admin-confirm-accept">Ya, lanjutkan</button></div></section>';
      document.body.appendChild(overlay);
    }
    const title = overlay.querySelector('#admin-confirm-title');
    const body = overlay.querySelector('#admin-confirm-message');
    const cancel = overlay.querySelector('.admin-confirm-cancel');
    const accept = overlay.querySelector('.admin-confirm-accept');
    title.textContent = options.title || 'Konfirmasi tindakan';
    body.textContent = String(message || 'Apakah kamu yakin ingin melanjutkan?');
    accept.textContent = options.confirmText || 'Ya, lanjutkan';
    cancel.textContent = options.cancelText || 'Batal';
    overlay.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    const finish = value => {
      overlay.classList.remove('is-open');
      document.body.style.overflow = '';
      cancel.removeEventListener('click', onCancel);
      accept.removeEventListener('click', onAccept);
      overlay.removeEventListener('click', onBackdrop);
      document.removeEventListener('keydown', onKey);
      resolve(value);
    };
    const onCancel = () => finish(false);
    const onAccept = () => finish(true);
    const onBackdrop = event => { if (event.target === overlay) finish(false); };
    const onKey = event => { if (event.key === 'Escape') finish(false); };
    cancel.addEventListener('click', onCancel);
    accept.addEventListener('click', onAccept);
    overlay.addEventListener('click', onBackdrop);
    document.addEventListener('keydown', onKey);
    requestAnimationFrame(() => cancel.focus());
  });
}

// Halaman ini memakai auth-core.js lebih dulu (getToken, clearToken, API_BASE, showMsg)

const adminRoot = document.getElementById('admin-root');
const adminGuardMsg = document.getElementById('admin-guard-msg');

let _adminAuthHeaders = null;
let _eventsCache = [];
let _matchesCache = [];
let _accountsOffset = 0;
let _accountsTotal = 0;
const _accountsLimit = 50;
let _divisionHistoryId = null;
let _divisionHistoryOffset = 0;
const _divisionHistoryLimit = 25;
let _adminSiteContentPromise = null;
let _adminRosterPromise = null;

if (adminRoot) {
  (async () => {
    const token = getToken();
    if (!token) { window.location.href = '../login/'; return; }

    _adminAuthHeaders = { 'Authorization': 'Bearer ' + token };

    try {
      const meRes = await fetch(API_BASE + '/me', { headers: _adminAuthHeaders });
      if (meRes.status === 401) { clearToken(); window.location.href = '../login/'; return; }
      const me = await meRes.json();

      if (me.role !== 'admin') {
        adminGuardMsg.style.display = 'block';
        return;
      }

      adminRoot.style.display = 'block';

      setupTabs();
      document.getElementById('weekly-player-form').addEventListener('submit', handleWeeklyPlayerSubmit);
      document.getElementById('weekly-player-image').addEventListener('change', previewWeeklyPlayerFile);
      document.getElementById('weekly-player-delete').addEventListener('click', handleWeeklyPlayerDelete);
      document.getElementById('event-form').addEventListener('submit', handleEventSubmit);
      document.getElementById('event-cancel-btn').addEventListener('click', exitEventEditMode);
      document.getElementById('match-form').addEventListener('submit', handleMatchSubmit);
      document.getElementById('match-cancel-btn').addEventListener('click', exitMatchEditMode);
      document.getElementById('sponsor-form').addEventListener('submit', handleSponsorSubmit);
      document.getElementById('sponsor-cancel-btn').addEventListener('click', exitSponsorEditMode);
      document.getElementById('ach-form').addEventListener('submit', handleAchSubmit);
      document.getElementById('ach-cancel-btn').addEventListener('click', exitAchEditMode);
      document.getElementById('content-form').addEventListener('submit', handleContentSubmit);
      document.getElementById('marquee-form').addEventListener('submit', handleMarqueeSubmit);
      document.getElementById('marquee-message').addEventListener('input', updateMarqueePreview);
      document.getElementById('att-form').addEventListener('submit', handleAttSubmit);
      document.getElementById('att-cancel-btn').addEventListener('click', exitAttEditMode);

      document.getElementById('event-date').value = new Date().toISOString().slice(0, 10);
      document.getElementById('match-date').value = new Date().toISOString().slice(0, 10);

      document.getElementById('accounts-prev').addEventListener('click', () => loadAccounts(_adminAuthHeaders, Math.max(0, _accountsOffset - _accountsLimit)));
      document.getElementById('accounts-next').addEventListener('click', () => loadAccounts(_adminAuthHeaders, _accountsOffset + _accountsLimit));
      document.getElementById('division-history-prev').addEventListener('click', () => loadDivisionHistory(_divisionHistoryId, Math.max(0, _divisionHistoryOffset - _divisionHistoryLimit)));
      document.getElementById('division-history-next').addEventListener('click', () => loadDivisionHistory(_divisionHistoryId, _divisionHistoryOffset + _divisionHistoryLimit));
      document.getElementById('division-form').addEventListener('submit', handleDivisionSubmit);
      document.getElementById('division-edit-form').addEventListener('submit', handleDivisionEditSubmit);
      document.getElementById('division-edit-cancel').addEventListener('click', closeDivisionEditModal);
      document.getElementById('division-edit-cancel-bottom').addEventListener('click', closeDivisionEditModal);
      document.getElementById('division-edit-modal').addEventListener('click', event => {
        if (event.target.id === 'division-edit-modal') closeDivisionEditModal();
      });
      document.addEventListener('keydown', event => {
        if (event.key === 'Escape') closeDivisionEditModal();
      });

      // Independent admin panels load concurrently; shared content/roster helpers deduplicate common requests.
      await Promise.all([
        loadWeeklyPlayer(),
        loadEvents(),
        loadMatches(),
        loadSponsors(),
        loadAchievements(),
        loadContent(),
        loadMarqueeConfig(),
        loadAccounts(_adminAuthHeaders),
        loadDivisionAdmin(),
        loadAttendanceAdmin()
      ]);
    } catch (err) {
      console.error(err);
    }
  })();

  document.getElementById('btn-logout')?.addEventListener('click', () => {
    clearToken();
    window.location.href = '../login/';
  });
}

function setupTabs() {
  const tabs = [...document.querySelectorAll('.admin-tab')];
  const activate = panel => {
    const tab = tabs.find(item => item.dataset.panel === panel);
    if (!tab) return;
    tabs.forEach(item => item.classList.toggle('active', item === tab));
    document.querySelectorAll('.admin-panel').forEach(item => item.classList.toggle('active', item.id === 'panel-' + panel));
  };
  tabs.forEach(tab => tab.addEventListener('click', () => activate(tab.dataset.panel)));
  const requested = new URLSearchParams(window.location.search).get('panel');
  if (requested) activate(requested);
}

// ================= EVENT =================
async function loadEvents() {
  const tbody = document.getElementById('event-body');
  try {
    const res = await fetch(API_BASE + '/events');
    const rows = await res.json();
    _eventsCache = rows;

    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" style="color:var(--muted)">Belum ada event.</td></tr>';
      return;
    }
    tbody.innerHTML = rows.map(r => `
      <tr>
        <td>${escapeHtml(r.event_date)}</td>
        <td>${escapeHtml(r.name)}</td>
        <td>${escapeHtml(r.location || '-')}</td>
        <td>${escapeHtml(r.tag || '-')}</td>
        <td>
          <button type="button" class="row-action edit" data-id="${r.id}">Edit</button>
          <button type="button" class="row-action delete" data-id="${r.id}">Hapus</button>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('.row-action.edit').forEach(btn => {
      btn.addEventListener('click', () => {
        const row = _eventsCache.find(r => String(r.id) === btn.dataset.id);
        if (row) enterEventEditMode(row);
      });
    });
    tbody.querySelectorAll('.row-action.delete').forEach(btn => {
      btn.addEventListener('click', () => handleEventDelete(btn.dataset.id));
    });
  } catch (err) {
    tbody.innerHTML = '<tr><td colspan="5" style="color:var(--loss)">Gagal memuat data.</td></tr>';
  }
}

async function handleEventSubmit(e) {
  e.preventDefault();
  const msg = document.getElementById('event-form-msg');
  const editId = document.getElementById('event-edit-id').value;
  const body = {
    event_date: document.getElementById('event-date').value,
    name: document.getElementById('event-name').value.trim(),
    location: document.getElementById('event-location').value.trim(),
    tag: document.getElementById('event-tag').value.trim()
  };
  const isEdit = !!editId;
  const url = isEdit ? `${API_BASE}/events/${editId}` : `${API_BASE}/events`;
  const method = isEdit ? 'PUT' : 'POST';

  try {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', ..._adminAuthHeaders },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal menyimpan event');
    showMsg(msg, isEdit ? 'Event diperbarui.' : 'Event ditambahkan.', 'success');
    exitEventEditMode();
    await loadEvents();
  } catch (err) {
    showMsg(msg, err.message, 'error');
  }
}

function enterEventEditMode(row) {
  document.getElementById('event-edit-id').value = row.id;
  document.getElementById('event-date').value = row.event_date;
  document.getElementById('event-name').value = row.name;
  document.getElementById('event-location').value = row.location || '';
  document.getElementById('event-tag').value = row.tag || '';
  document.getElementById('event-form-title').textContent = 'Edit Event';
  document.getElementById('event-submit-btn').textContent = 'Simpan Perubahan';
  document.getElementById('event-cancel-btn').style.display = 'block';
  document.getElementById('event-form-msg').textContent = '';
  document.getElementById('event-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function exitEventEditMode() {
  document.getElementById('event-form').reset();
  document.getElementById('event-edit-id').value = '';
  document.getElementById('event-date').value = new Date().toISOString().slice(0, 10);
  document.getElementById('event-form-title').textContent = 'Tambah Event Baru';
  document.getElementById('event-submit-btn').textContent = 'Simpan Event';
  document.getElementById('event-cancel-btn').style.display = 'none';
}

async function handleEventDelete(id) {
  if (!(await showAdminConfirm('Hapus event ini?', { title: 'Hapus event', confirmText: 'Hapus' }))) return;
  const msg = document.getElementById('event-form-msg');
  try {
    const res = await fetch(`${API_BASE}/events/${id}`, { method: 'DELETE', headers: _adminAuthHeaders });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal menghapus event');
    showMsg(msg, 'Event dihapus.', 'success');
    if (document.getElementById('event-edit-id').value == id) exitEventEditMode();
    await loadEvents();
  } catch (err) {
    showMsg(msg, err.message, 'error');
  }
}

// ================= HASIL PERTANDINGAN =================
async function loadMatches() {
  const tbody = document.getElementById('match-body');
  try {
    const res = await fetch(API_BASE + '/matches');
    const rows = await res.json();
    _matchesCache = rows;

    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" style="color:var(--muted)">Belum ada hasil pertandingan.</td></tr>';
      return;
    }
    tbody.innerHTML = rows.map(r => `
      <tr>
        <td>${escapeHtml(r.match_date)}</td>
        <td>${escapeHtml(r.opponent)}</td>
        <td>${escapeHtml(r.score)}</td>
        <td>${r.result === 'menang' ? 'Menang' : 'Kalah'}</td>
        <td>
          <button type="button" class="row-action edit" data-id="${r.id}">Edit</button>
          <button type="button" class="row-action delete" data-id="${r.id}">Hapus</button>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('.row-action.edit').forEach(btn => {
      btn.addEventListener('click', () => {
        const row = _matchesCache.find(r => String(r.id) === btn.dataset.id);
        if (row) enterMatchEditMode(row);
      });
    });
    tbody.querySelectorAll('.row-action.delete').forEach(btn => {
      btn.addEventListener('click', () => handleMatchDelete(btn.dataset.id));
    });
  } catch (err) {
    tbody.innerHTML = '<tr><td colspan="5" style="color:var(--loss)">Gagal memuat data.</td></tr>';
  }
}

async function handleMatchSubmit(e) {
  e.preventDefault();
  const msg = document.getElementById('match-form-msg');
  const editId = document.getElementById('match-edit-id').value;
  const body = {
    match_date: document.getElementById('match-date').value,
    opponent: document.getElementById('match-opponent').value.trim(),
    score: document.getElementById('match-score').value.trim(),
    result: document.getElementById('match-result').value
  };
  const isEdit = !!editId;
  const url = isEdit ? `${API_BASE}/matches/${editId}` : `${API_BASE}/matches`;
  const method = isEdit ? 'PUT' : 'POST';

  try {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', ..._adminAuthHeaders },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal menyimpan hasil pertandingan');
    showMsg(msg, isEdit ? 'Hasil pertandingan diperbarui.' : 'Hasil pertandingan ditambahkan.', 'success');
    exitMatchEditMode();
    await loadMatches();
  } catch (err) {
    showMsg(msg, err.message, 'error');
  }
}

function enterMatchEditMode(row) {
  document.getElementById('match-edit-id').value = row.id;
  document.getElementById('match-date').value = row.match_date;
  document.getElementById('match-opponent').value = row.opponent;
  document.getElementById('match-score').value = row.score;
  document.getElementById('match-result').value = row.result;
  document.getElementById('match-form-title').textContent = 'Edit Hasil Pertandingan';
  document.getElementById('match-submit-btn').textContent = 'Simpan Perubahan';
  document.getElementById('match-cancel-btn').style.display = 'block';
  document.getElementById('match-form-msg').textContent = '';
  document.getElementById('match-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function exitMatchEditMode() {
  document.getElementById('match-form').reset();
  document.getElementById('match-edit-id').value = '';
  document.getElementById('match-date').value = new Date().toISOString().slice(0, 10);
  document.getElementById('match-form-title').textContent = 'Tambah Hasil Pertandingan';
  document.getElementById('match-submit-btn').textContent = 'Simpan Hasil';
  document.getElementById('match-cancel-btn').style.display = 'none';
}

async function handleMatchDelete(id) {
  if (!(await showAdminConfirm('Hapus hasil pertandingan ini?', { title: 'Hapus hasil', confirmText: 'Hapus' }))) return;
  const msg = document.getElementById('match-form-msg');
  try {
    const res = await fetch(`${API_BASE}/matches/${id}`, { method: 'DELETE', headers: _adminAuthHeaders });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal menghapus data');
    showMsg(msg, 'Hasil pertandingan dihapus.', 'success');
    if (document.getElementById('match-edit-id').value == id) exitMatchEditMode();
    await loadMatches();
  } catch (err) {
    showMsg(msg, err.message, 'error');
  }
}

// ================= SPONSOR =================
let _sponsorsCache = [];

async function loadSponsors() {
  const tbody = document.getElementById('sponsor-body');
  try {
    const res = await fetch(API_BASE + '/sponsors');
    const rows = await res.json();
    _sponsorsCache = rows;

    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="3" style="color:var(--muted)">Belum ada sponsor.</td></tr>';
      return;
    }
    tbody.innerHTML = rows.map(r => `
      <tr>
        <td>${escapeHtml(r.name)}</td>
        <td>${escapeHtml(r.kind || '-')}</td>
        <td>
          <button type="button" class="row-action edit" data-id="${r.id}">Edit</button>
          <button type="button" class="row-action delete" data-id="${r.id}">Hapus</button>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('.row-action.edit').forEach(btn => {
      btn.addEventListener('click', () => {
        const row = _sponsorsCache.find(r => String(r.id) === btn.dataset.id);
        if (row) enterSponsorEditMode(row);
      });
    });
    tbody.querySelectorAll('.row-action.delete').forEach(btn => {
      btn.addEventListener('click', () => handleSponsorDelete(btn.dataset.id));
    });
  } catch (err) {
    tbody.innerHTML = '<tr><td colspan="3" style="color:var(--loss)">Gagal memuat data.</td></tr>';
  }
}

async function handleSponsorSubmit(e) {
  e.preventDefault();
  const msg = document.getElementById('sponsor-form-msg');
  const editId = document.getElementById('sponsor-edit-id').value;
  const body = {
    name: document.getElementById('sponsor-name').value.trim(),
    kind: document.getElementById('sponsor-kind').value.trim()
  };
  const isEdit = !!editId;
  const url = isEdit ? `${API_BASE}/sponsors/${editId}` : `${API_BASE}/sponsors`;
  const method = isEdit ? 'PUT' : 'POST';

  try {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', ..._adminAuthHeaders },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal menyimpan sponsor');
    showMsg(msg, isEdit ? 'Sponsor diperbarui.' : 'Sponsor ditambahkan.', 'success');
    exitSponsorEditMode();
    await loadSponsors();
  } catch (err) {
    showMsg(msg, err.message, 'error');
  }
}

function enterSponsorEditMode(row) {
  document.getElementById('sponsor-edit-id').value = row.id;
  document.getElementById('sponsor-name').value = row.name;
  document.getElementById('sponsor-kind').value = row.kind || '';
  document.getElementById('sponsor-form-title').textContent = 'Edit Sponsor';
  document.getElementById('sponsor-submit-btn').textContent = 'Simpan Perubahan';
  document.getElementById('sponsor-cancel-btn').style.display = 'block';
  document.getElementById('sponsor-form-msg').textContent = '';
  document.getElementById('sponsor-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function exitSponsorEditMode() {
  document.getElementById('sponsor-form').reset();
  document.getElementById('sponsor-edit-id').value = '';
  document.getElementById('sponsor-form-title').textContent = 'Tambah Sponsor Baru';
  document.getElementById('sponsor-submit-btn').textContent = 'Simpan Sponsor';
  document.getElementById('sponsor-cancel-btn').style.display = 'none';
}

async function handleSponsorDelete(id) {
  if (!(await showAdminConfirm('Hapus sponsor ini?', { title: 'Hapus sponsor', confirmText: 'Hapus' }))) return;
  const msg = document.getElementById('sponsor-form-msg');
  try {
    const res = await fetch(`${API_BASE}/sponsors/${id}`, { method: 'DELETE', headers: _adminAuthHeaders });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal menghapus sponsor');
    showMsg(msg, 'Sponsor dihapus.', 'success');
    if (document.getElementById('sponsor-edit-id').value == id) exitSponsorEditMode();
    await loadSponsors();
  } catch (err) {
    showMsg(msg, err.message, 'error');
  }
}

// ================= TEKS HALAMAN =================
const CONTENT_KEYS = [
  'hero_eyebrow', 'hero_title_line1', 'hero_title_line2', 'hero_title_accent', 'hero_tagline',
  'stat_founded', 'stat_members', 'stat_tournaments', 'stat_record',
  'intro_title', 'intro_paragraph_1', 'intro_paragraph_2', 'philosophy_text',
  'team_title', 'team_subtitle',
  'community_title', 'community_subtitle',
  'about_eyebrow', 'about_paragraph_1', 'about_paragraph_2',
  'vision_text', 'mission_text', 'values_text',
  'timeline_2023_title', 'timeline_2023_desc',
  'timeline_2024_title', 'timeline_2024_desc',
  'timeline_2025_title', 'timeline_2025_desc',
  'timeline_2026_title', 'timeline_2026_desc',
  'contact_intro', 'contact_instagram_url', 'contact_tiktok_url', 'contact_discord_url', 'contact_email_url'
];

async function getAdminSiteContent() {
  if (!_adminSiteContentPromise) {
    _adminSiteContentPromise = fetch(API_BASE + '/content').then(async res => {
      const content = await res.json();
      if (!res.ok) throw new Error(content.error || 'Gagal memuat konten situs');
      return content;
    }).catch(error => {
      _adminSiteContentPromise = null;
      throw error;
    });
  }
  return _adminSiteContentPromise;
}

async function getAdminRoster() {
  if (!_adminRosterPromise) {
    _adminRosterPromise = fetch(API_BASE + '/roster').then(async res => {
      const roster = await res.json();
      if (!res.ok) throw new Error(roster.error || 'Gagal memuat roster');
      return roster;
    }).catch(error => {
      _adminRosterPromise = null;
      throw error;
    });
  }
  return _adminRosterPromise;
}

async function loadContent() {
  try {
    const content = await getAdminSiteContent();
    CONTENT_KEYS.forEach(key => {
      const el = document.getElementById('cf-' + key);
      if (el && content[key] !== undefined) el.value = content[key];
    });
  } catch (err) {
    console.error('Gagal memuat teks landing page:', err);
  }
}

async function handleContentSubmit(e) {
  e.preventDefault();
  const msg = document.getElementById('content-form-msg');
  const body = {};
  CONTENT_KEYS.forEach(key => {
    const el = document.getElementById('cf-' + key);
    if (el) body[key] = el.value;
  });

  try {
    const res = await fetch(API_BASE + '/content', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ..._adminAuthHeaders },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal menyimpan perubahan');
    showMsg(msg, 'Teks tersimpan. Cek halaman Home/Team/About Us untuk lihat hasilnya.', 'success');
  } catch (err) {
    showMsg(msg, err.message, 'error');
  }
}

// ================= TEXT RUNNING / PARTNERSHIP BAR =================
function readMarqueeForm() {
  return {
    enabled: document.getElementById('marquee-enabled').value === 'true',
    type: document.getElementById('marquee-type').value,
    message: document.getElementById('marquee-message').value.trim(),
    speed: document.getElementById('marquee-speed').value,
    priority: document.getElementById('marquee-priority').value,
    start_date: document.getElementById('marquee-start').value,
    end_date: document.getElementById('marquee-end').value
  };
}

function updateMarqueePreview() {
  const preview = document.getElementById('marquee-admin-preview');
  if (preview) preview.textContent = document.getElementById('marquee-message').value.trim() || 'Preview pesan berjalan';
}

async function loadMarqueeConfig() {
  try {
    const content = await getAdminSiteContent();
    const config = content.marquee_config ? JSON.parse(content.marquee_config) : {};
    document.getElementById('marquee-enabled').value = String(config.enabled !== false);
    document.getElementById('marquee-type').value = config.type || 'community';
    document.getElementById('marquee-message').value = config.message || 'THREE MINDS. ONE TEAM. • KALIMANTAN BARAT ESPORTS COMMUNITY • PLAY WITH PURPOSE.';
    document.getElementById('marquee-speed').value = config.speed || 'normal';
    document.getElementById('marquee-priority').value = config.priority || 'normal';
    document.getElementById('marquee-start').value = config.start_date || '';
    document.getElementById('marquee-end').value = config.end_date || '';
    updateMarqueePreview();
  } catch (err) {
    console.error('Gagal memuat konfigurasi text running:', err);
    showMsg(document.getElementById('marquee-form-msg'), 'Gagal memuat konfigurasi.', 'error');
  }
}

async function handleMarqueeSubmit(e) {
  e.preventDefault();
  const msg = document.getElementById('marquee-form-msg');
  const config = readMarqueeForm();
  if (config.message.length > 240) {
    showMsg(msg, 'Pesan maksimal 240 karakter.', 'error');
    return;
  }
  if (config.start_date && config.end_date && config.end_date < config.start_date) {
    showMsg(msg, 'Tanggal akhir tidak boleh sebelum tanggal mulai.', 'error');
    return;
  }
  try {
    const res = await fetch(API_BASE + '/content', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ..._adminAuthHeaders },
      body: JSON.stringify({ marquee_config: JSON.stringify(config) })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal menyimpan text running');
    showMsg(msg, 'Text running berhasil disimpan.', 'success');
  } catch (err) {
    showMsg(msg, err.message, 'error');
  }
}

// ================= KELOLA AKUN =================
async function loadAccounts(authHeaders, offset = _accountsOffset) {
  const tbody = document.getElementById('accounts-body');
  const status = document.getElementById('accounts-pagination-status');
  const previous = document.getElementById('accounts-prev');
  const next = document.getElementById('accounts-next');
  try {
    const res = await fetch(`${API_BASE}/admin/users?limit=${_accountsLimit}&offset=${offset}`, { headers: authHeaders });
    const payload = await res.json();
    if (!res.ok) throw new Error(payload.error || 'Gagal memuat data akun');
    const rows = payload.rows || [];
    _accountsOffset = payload.offset || 0;
    _accountsTotal = payload.total || 0;

    if (rows.length === 0 && _accountsOffset > 0) {
      return loadAccounts(authHeaders, Math.max(0, _accountsOffset - _accountsLimit));
    }
    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="color:var(--muted)">Belum ada akun player/staff.</td></tr>';
    } else {
      tbody.innerHTML = rows.map(r => `
        <tr>
          <td>${escapeHtml(r.full_name)}</td>
          <td>${escapeHtml(r.username)}</td>
          <td>
            <select class="role-select" data-id="${r.id}" data-name="${escapeHtml(r.full_name)}" style="background:var(--ink); border:1px solid var(--line); color:var(--paper); padding:6px 10px; font-family:'IBM Plex Sans', sans-serif; font-size:13px;">
              <option value="community" ${r.role === 'community' ? 'selected' : ''}>Komunitas</option>
              <option value="player" ${r.role === 'player' ? 'selected' : ''}>Player</option>
              <option value="staff" ${r.role === 'staff' ? 'selected' : ''}>Staff</option>
              <option value="journalist" ${r.role === 'journalist' ? 'selected' : ''}>Jurnalis</option>
            </select>
          </td>
          <td>${escapeHtml(r.game_role || '-')}</td>
          <td>${escapeHtml(r.rank || '-')}</td>
          <td>${r.age || '-'}</td>
          <td><button type="button" class="row-action delete" data-id="${r.id}" data-name="${escapeHtml(r.full_name)}">Hapus</button></td>
        </tr>
      `).join('');
      tbody.querySelectorAll('.role-select').forEach(select => {
        select.dataset.previousValue = select.value;
        select.addEventListener('change', () => handleRoleChange(select, authHeaders));
      });
      tbody.querySelectorAll('.row-action.delete').forEach(btn => {
        btn.addEventListener('click', () => handleAccountDelete(btn.dataset.id, btn.dataset.name, authHeaders));
      });
    }

    const first = _accountsTotal ? _accountsOffset + 1 : 0;
    const last = Math.min(_accountsOffset + rows.length, _accountsTotal);
    status.textContent = `Menampilkan ${first}–${last} dari ${_accountsTotal} akun`;
    previous.disabled = _accountsOffset === 0;
    next.disabled = _accountsOffset + rows.length >= _accountsTotal;
  } catch (err) {
    tbody.innerHTML = '<tr><td colspan="7" style="color:var(--loss)">Gagal memuat data.</td></tr>';
    status.textContent = 'Gagal memuat daftar akun.';
    previous.disabled = true;
    next.disabled = true;
  }
}

async function handleRoleChange(select, authHeaders) {
  const { id, name } = select.dataset;
  const newRole = select.value;
  const roleLabel = { community: 'Komunitas', player: 'Player', staff: 'Staff', journalist: 'Jurnalis' };
  const msg = document.getElementById('accounts-msg');

  if (!(await showAdminConfirm(`Ubah status "${name}" jadi ${roleLabel[newRole]}?`, { title: 'Ubah role anggota', confirmText: 'Ubah role' }))) {
    select.value = select.dataset.previousValue;
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/admin/users/${id}/role`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ role: newRole })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal mengubah status akun');
    showMsg(msg, `Status "${name}" diubah jadi ${roleLabel[newRole]}.`, 'success');
    select.dataset.previousValue = newRole;
    _adminRosterPromise = null;
    _attMembersLoaded = false;
    await Promise.all([loadDivisionAdmin(), loadAttendanceAdmin()]);
    if (_divisionHistoryId) await loadDivisionHistory(_divisionHistoryId, _divisionHistoryOffset);
  } catch (err) {
    showMsg(msg, err.message, 'error');
    select.value = select.dataset.previousValue;
  }
}

async function handleAccountDelete(id, name, authHeaders) {
  if (!(await showAdminConfirm(`Hapus akun "${name}"? Data absen dan statistik pertandingannya ikut terhapus. Tidak bisa dibatalkan.`, { title: 'Hapus akun', confirmText: 'Hapus permanen' }))) return;
  const msg = document.getElementById('accounts-msg');
  try {
    const res = await fetch(`${API_BASE}/admin/users/${id}`, { method: 'DELETE', headers: authHeaders });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal menghapus akun');
    showMsg(msg, `Akun "${name}" dihapus.`, 'success');
    _adminRosterPromise = null;
    _attMembersLoaded = false;
    await Promise.all([
      loadAccounts(authHeaders, _accountsOffset),
      loadDivisionAdmin(),
      loadAttendanceAdmin()
    ]);
    if (_divisionHistoryId) await loadDivisionHistory(_divisionHistoryId, _divisionHistoryOffset);
  } catch (err) {
    showMsg(msg, err.message, 'error');
  }
}

// ================= KELOLA ABSENSI =================
let _attCache = [];
let _attMembersLoaded = false;

async function loadAttMembersDropdown() {
  if (_attMembersLoaded) return;
  try {
    const [roster, communityRes] = await Promise.all([
      getAdminRoster(),
      fetch(API_BASE + '/community-roster')
    ]);
    const communityRows = await communityRes.json();
    if (!communityRes.ok) throw new Error(communityRows.error || 'Gagal memuat komunitas');
    const community = communityRows.map(c => ({ ...c, role: 'community' }));
    const members = [...roster, ...community];
    const select = document.getElementById('att-user');
    select.innerHTML = members.map(m =>
      `<option value="${m.id}">${escapeHtml(m.full_name)}${m.role === 'community' ? ' (Komunitas)' : ''}</option>`
    ).join('');
    _attMembersLoaded = true;
  } catch (err) {
    console.error('Gagal memuat daftar anggota buat absensi:', err);
  }
}

async function loadAttendanceAdmin() {
  await loadAttMembersDropdown();
  document.getElementById('att-date').value = new Date().toISOString().slice(0, 10);

  const tbody = document.getElementById('att-body');
  try {
    const res = await fetch(API_BASE + '/attendance/all', { headers: _adminAuthHeaders });
    const rows = await res.json();
    if (!res.ok) throw new Error(rows.error || 'Gagal memuat data absensi');

    _attCache = rows;
    const labelMap = { hadir: 'Hadir', izin: 'Izin', alpha: 'Alpha' };
    const roleLabelMap = { player: 'Player', staff: 'Staff', admin: 'Admin', community: 'Komunitas' };

    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="color:var(--muted)">Belum ada data absensi.</td></tr>';
      return;
    }

    tbody.innerHTML = rows.map(r => `
      <tr>
        <td>${escapeHtml(r.session_date)}</td>
        <td>${escapeHtml(r.full_name)}</td>
        <td>${labelMap[r.status] || escapeHtml(r.status)}</td>
        <td>${roleLabelMap[r.role] || escapeHtml(r.role)}</td>
        <td>${escapeHtml(r.note || '-')}</td>
        <td>
          <button type="button" class="row-action edit" data-id="${r.id}">Edit</button>
          <button type="button" class="row-action delete" data-id="${r.id}">Hapus</button>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('.row-action.edit').forEach(btn => {
      btn.addEventListener('click', () => {
        const row = _attCache.find(r => String(r.id) === btn.dataset.id);
        if (row) enterAttEditMode(row);
      });
    });
    tbody.querySelectorAll('.row-action.delete').forEach(btn => {
      btn.addEventListener('click', () => handleAttDelete(btn.dataset.id));
    });
  } catch (err) {
    tbody.innerHTML = '<tr><td colspan="6" style="color:var(--loss)">Gagal memuat data.</td></tr>';
  }
}

async function handleAttSubmit(e) {
  e.preventDefault();
  const msg = document.getElementById('att-form-msg');
  const editId = document.getElementById('att-edit-id').value;
  const isEdit = !!editId;

  const body = isEdit
    ? {
        session_date: document.getElementById('att-date').value,
        status: document.getElementById('att-status').value,
        note: document.getElementById('att-note').value.trim()
      }
    : {
        user_id: Number(document.getElementById('att-user').value),
        session_date: document.getElementById('att-date').value,
        status: document.getElementById('att-status').value,
        note: document.getElementById('att-note').value.trim()
      };

  const url = isEdit ? `${API_BASE}/admin/attendance/${editId}` : `${API_BASE}/admin/attendance`;
  const method = isEdit ? 'PUT' : 'POST';

  try {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', ..._adminAuthHeaders },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal menyimpan absensi');
    showMsg(msg, isEdit ? 'Absensi diperbarui.' : 'Absensi tersimpan.', 'success');
    exitAttEditMode();
    await loadAttendanceAdmin();
  } catch (err) {
    showMsg(msg, err.message, 'error');
  }
}

function enterAttEditMode(row) {
  document.getElementById('att-edit-id').value = row.id;
  document.getElementById('att-user').value = row.user_id;
  document.getElementById('att-user').disabled = true;
  document.getElementById('att-date').value = row.session_date;
  document.getElementById('att-status').value = row.status;
  document.getElementById('att-note').value = row.note || '';
  document.getElementById('att-form-title').textContent = 'Edit Absen';
  document.getElementById('att-submit-btn').textContent = 'Simpan Perubahan';
  document.getElementById('att-cancel-btn').style.display = 'block';
  document.getElementById('att-form-msg').textContent = '';
  document.getElementById('att-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function exitAttEditMode() {
  document.getElementById('att-form').reset();
  document.getElementById('att-edit-id').value = '';
  document.getElementById('att-user').disabled = false;
  document.getElementById('att-date').value = new Date().toISOString().slice(0, 10);
  document.getElementById('att-form-title').textContent = 'Tambah/Koreksi Absen';
  document.getElementById('att-submit-btn').textContent = 'Simpan Absen';
  document.getElementById('att-cancel-btn').style.display = 'none';
}

async function handleAttDelete(id) {
  if (!(await showAdminConfirm('Hapus data absen ini?', { title: 'Hapus absensi', confirmText: 'Hapus' }))) return;
  const msg = document.getElementById('att-form-msg');
  try {
    const res = await fetch(`${API_BASE}/admin/attendance/${id}`, { method: 'DELETE', headers: _adminAuthHeaders });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal menghapus absensi');
    showMsg(msg, 'Absensi dihapus.', 'success');
    if (document.getElementById('att-edit-id').value == id) exitAttEditMode();
    await loadAttendanceAdmin();
  } catch (err) {
    showMsg(msg, err.message, 'error');
  }
}

// ================= ACHIEVEMENT =================
let _achievementsCache = [];

async function loadAchievements() {
  const tbody = document.getElementById('ach-body');
  try {
    const res = await fetch(API_BASE + '/achievements');
    const rows = await res.json();
    _achievementsCache = rows;

    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" style="color:var(--muted)">Belum ada achievement.</td></tr>';
      return;
    }
    tbody.innerHTML = rows.map(r => `
      <tr>
        <td>${escapeHtml(r.year || '-')}</td>
        <td>${escapeHtml(r.title)}</td>
        <td>${escapeHtml(r.description || '-')}</td>
        <td>
          <button type="button" class="row-action edit" data-id="${r.id}">Edit</button>
          <button type="button" class="row-action delete" data-id="${r.id}">Hapus</button>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('.row-action.edit').forEach(btn => {
      btn.addEventListener('click', () => {
        const row = _achievementsCache.find(r => String(r.id) === btn.dataset.id);
        if (row) enterAchEditMode(row);
      });
    });
    tbody.querySelectorAll('.row-action.delete').forEach(btn => {
      btn.addEventListener('click', () => handleAchDelete(btn.dataset.id));
    });
  } catch (err) {
    tbody.innerHTML = '<tr><td colspan="4" style="color:var(--loss)">Gagal memuat data.</td></tr>';
  }
}

async function handleAchSubmit(e) {
  e.preventDefault();
  const msg = document.getElementById('ach-form-msg');
  const editId = document.getElementById('ach-edit-id').value;
  const body = {
    title: document.getElementById('ach-title').value.trim(),
    year: document.getElementById('ach-year').value.trim(),
    description: document.getElementById('ach-desc').value.trim()
  };
  const isEdit = !!editId;
  const url = isEdit ? `${API_BASE}/achievements/${editId}` : `${API_BASE}/achievements`;
  const method = isEdit ? 'PUT' : 'POST';

  try {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', ..._adminAuthHeaders },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal menyimpan achievement');
    showMsg(msg, isEdit ? 'Achievement diperbarui.' : 'Achievement ditambahkan.', 'success');
    exitAchEditMode();
    await loadAchievements();
  } catch (err) {
    showMsg(msg, err.message, 'error');
  }
}

function enterAchEditMode(row) {
  document.getElementById('ach-edit-id').value = row.id;
  document.getElementById('ach-title').value = row.title;
  document.getElementById('ach-year').value = row.year || '';
  document.getElementById('ach-desc').value = row.description || '';
  document.getElementById('ach-form-title').textContent = 'Edit Achievement';
  document.getElementById('ach-submit-btn').textContent = 'Simpan Perubahan';
  document.getElementById('ach-cancel-btn').style.display = 'block';
  document.getElementById('ach-form-msg').textContent = '';
  document.getElementById('ach-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function exitAchEditMode() {
  document.getElementById('ach-form').reset();
  document.getElementById('ach-edit-id').value = '';
  document.getElementById('ach-form-title').textContent = 'Tambah Achievement Baru';
  document.getElementById('ach-submit-btn').textContent = 'Simpan Achievement';
  document.getElementById('ach-cancel-btn').style.display = 'none';
}

async function handleAchDelete(id) {
  if (!(await showAdminConfirm('Hapus achievement ini?', { title: 'Hapus achievement', confirmText: 'Hapus' }))) return;
  const msg = document.getElementById('ach-form-msg');
  try {
    const res = await fetch(`${API_BASE}/achievements/${id}`, { method: 'DELETE', headers: _adminAuthHeaders });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal menghapus achievement');
    showMsg(msg, 'Achievement dihapus.', 'success');
    if (document.getElementById('ach-edit-id').value == id) exitAchEditMode();
    await loadAchievements();
  } catch (err) {
    showMsg(msg, err.message, 'error');
  }
}


// ================= WEEKLY PLAYER SPOTLIGHT =================
function previewWeeklyPlayerFile() {
  const file = document.getElementById('weekly-player-image').files[0];
  if (!file) return;
  const preview = document.getElementById('weekly-player-preview');
  const empty = document.getElementById('weekly-player-empty');
  if (file.type !== 'image/png' || file.size > 4 * 1024 * 1024) {
    showMsg(document.getElementById('weekly-player-msg'), 'Pilih file PNG maksimal 4 MB.', 'error');
    document.getElementById('weekly-player-image').value = '';
    return;
  }
  preview.src = URL.createObjectURL(file);
  preview.style.display = 'block';
  empty.style.display = 'none';
}

async function loadWeeklyPlayer() {
  const preview = document.getElementById('weekly-player-preview');
  const empty = document.getElementById('weekly-player-empty');
  const current = document.getElementById('weekly-player-current');
  try {
    const res = await fetch(API_BASE + '/weekly-player');
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal memuat spotlight');
    if (!data.active) {
      preview.style.display = 'none';
      empty.style.display = 'block';
      current.textContent = 'Belum ada spotlight aktif.';
      document.getElementById('weekly-player-delete').style.display = 'none';
      return;
    }
    preview.src = API_BASE + '/weekly-player/image?v=' + encodeURIComponent(data.updated_at || Date.now());
    preview.style.display = 'block';
    empty.style.display = 'none';
    document.getElementById('weekly-player-name-input').value = data.name || '';
    document.getElementById('weekly-player-ign-input').value = data.ign || '';
    document.getElementById('weekly-player-start').value = data.start_date || '';
    document.getElementById('weekly-player-end').value = data.end_date || '';
    document.getElementById('weekly-player-delete').style.display = 'block';
    current.textContent = 'Terpasang: ' + (data.name || data.ign || 'Weekly Player') +
      (data.start_date ? ' · ' + data.start_date : '') + (data.end_date ? ' — ' + data.end_date : '');
    document.getElementById('weekly-player-image').required = false;
  } catch (err) {
    current.textContent = err.message;
  }
}

async function handleWeeklyPlayerSubmit(e) {
  e.preventDefault();
  const msg = document.getElementById('weekly-player-msg');
  const fileInput = document.getElementById('weekly-player-image');
  const file = fileInput.files[0];
  if (!file) {
    showMsg(msg, 'Pilih PNG pemain yang akan dipublikasikan.', 'error');
    return;
  }
  if (file.type !== 'image/png' || file.size > 4 * 1024 * 1024) {
    showMsg(msg, 'File harus PNG dan maksimal 4 MB.', 'error');
    return;
  }
  const reader = new FileReader();
  reader.onload = async () => {
    const submit = document.getElementById('weekly-player-submit');
    submit.disabled = true;
    submit.textContent = 'Mengunggah...';
    try {
      const res = await fetch(API_BASE + '/weekly-player', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ..._adminAuthHeaders },
        body: JSON.stringify({
          image_data: reader.result,
          name: document.getElementById('weekly-player-name-input').value.trim(),
          ign: document.getElementById('weekly-player-ign-input').value.trim(),
          start_date: document.getElementById('weekly-player-start').value,
          end_date: document.getElementById('weekly-player-end').value
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengunggah PNG');
      showMsg(msg, 'Weekly Player berhasil dipublikasikan.', 'success');
      fileInput.value = '';
      fileInput.required = false;
      await loadWeeklyPlayer();
    } catch (err) {
      showMsg(msg, err.message, 'error');
    } finally {
      submit.disabled = false;
      submit.textContent = 'Publikasikan Spotlight';
    }
  };
  reader.onerror = () => showMsg(msg, 'File tidak dapat dibaca.', 'error');
  reader.readAsDataURL(file);
}

async function handleWeeklyPlayerDelete() {
  if (!(await showAdminConfirm('Hapus Weekly Player Spotlight dari halaman utama?', { title: 'Hapus spotlight', confirmText: 'Hapus' }))) return;
  const msg = document.getElementById('weekly-player-msg');
  try {
    const res = await fetch(API_BASE + '/weekly-player', { method: 'DELETE', headers: _adminAuthHeaders });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal menghapus spotlight');
    showMsg(msg, 'Spotlight berhasil dihapus.', 'success');
    document.getElementById('weekly-player-form').reset();
    document.getElementById('weekly-player-image').required = true;
    await loadWeeklyPlayer();
  } catch (err) {
    showMsg(msg, err.message, 'error');
  }
}

// ================= DIVISION MANAGEMENT =================
async function loadDivisionAdmin() {
  const body = document.getElementById('division-roster-body');
  const list = document.getElementById('division-list-body');
  const msg = document.getElementById('division-roster-msg');
  try {
    const [divisionRes, roster] = await Promise.all([
      fetch(API_BASE + '/admin/divisions', { headers: _adminAuthHeaders }),
      getAdminRoster()
    ]);
    const divisions = await divisionRes.json();
    if (!divisionRes.ok) throw new Error(divisions.error || 'Gagal memuat divisi');
    const active = divisions.filter(d => d.status === 'active');
    list.innerHTML = divisions.length ? divisions.map(d => '<tr><td><strong>' + escapeHtml(d.name) + '</strong><br><small>' + escapeHtml(d.slug) + '</small></td><td>' + d.member_count + '</td><td>' + (d.status === 'active' ? 'Aktif' : 'Diarsipkan') + '</td><td><button type="button" class="row-action edit division-edit" data-id="' + d.id + '">Edit</button><button type="button" class="row-action edit division-history" data-id="' + d.id + '">Riwayat</button><button type="button" class="row-action delete division-status" data-id="' + d.id + '" data-status="' + (d.status === 'active' ? 'archived' : 'active') + '">' + (d.status === 'active' ? 'Arsipkan' : 'Aktifkan') + '</button></td></tr>').join('') : '<tr><td colspan="4">Belum ada divisi.</td></tr>';
    list.querySelectorAll('.division-edit').forEach(button => button.addEventListener('click', () => editDivision(button.dataset.id, divisions)));
    list.querySelectorAll('.division-history').forEach(button => button.addEventListener('click', () => loadDivisionHistory(button.dataset.id)));
    list.querySelectorAll('.division-status').forEach(button => button.addEventListener('click', () => updateDivisionStatus(button.dataset.id, button.dataset.status)));
    if (!roster.length) { body.innerHTML = '<tr><td colspan="4">Belum ada anggota roster.</td></tr>'; return; }
    body.innerHTML = roster.map(member => {
      const options = ['<option value="">Belum ditempatkan</option>'].concat(active.map(d => '<option value="' + d.id + '" ' + (String(member.division_id || '') === String(d.id) ? 'selected' : '') + '>' + escapeHtml(d.name) + '</option>')).join('');
      return '<tr><td>' + escapeHtml(member.full_name) + '</td><td>' + escapeHtml(member.role) + '</td><td><select class="division-member-select" data-id="' + member.id + '">' + options + '</select></td><td><button type="button" class="row-action edit division-save" data-id="' + member.id + '">Simpan</button></td></tr>';
    }).join('');
    body.querySelectorAll('.division-save').forEach(button => button.addEventListener('click', () => saveMemberDivision(button.dataset.id)));
    showMsg(msg, 'Divisi dan roster berhasil dimuat.', 'success');
  } catch (error) {
    body.innerHTML = '<tr><td colspan="4">Gagal memuat data divisi.</td></tr>';
    list.innerHTML = '<tr><td colspan="4">Gagal memuat divisi.</td></tr>';
    showMsg(msg, error.message, 'error');
  }
}

function editDivision(id, divisions) {
  const division = divisions.find(item => String(item.id) === String(id));
  if (!division) return;
  document.getElementById('division-edit-id').value = division.id;
  document.getElementById('division-edit-name').value = division.name || '';
  document.getElementById('division-edit-slug').value = division.slug || '';
  document.getElementById('division-edit-description').value = division.description || '';
  document.getElementById('division-edit-color').value = division.color || '#ff2e4d';
  document.getElementById('division-edit-order').value = Number(division.sort_order || 0);
  document.getElementById('division-edit-msg').textContent = '';
  const modal = document.getElementById('division-edit-modal');
  modal.classList.add('is-open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('modal-open');
  document.getElementById('division-edit-name').focus();
}
function closeDivisionEditModal() {
  const modal = document.getElementById('division-edit-modal');
  if (!modal) return;
  modal.classList.remove('is-open');
  modal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('modal-open');
}
async function handleDivisionEditSubmit(event) {
  event.preventDefault();
  const id = document.getElementById('division-edit-id').value;
  const msg = document.getElementById('division-edit-msg');
  const body = {
    name: document.getElementById('division-edit-name').value.trim(),
    slug: document.getElementById('division-edit-slug').value.trim(),
    description: document.getElementById('division-edit-description').value.trim(),
    color: document.getElementById('division-edit-color').value,
    sort_order: Number(document.getElementById('division-edit-order').value) || 0
  };
  try {
    const response = await fetch(API_BASE + '/admin/divisions/' + id, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ..._adminAuthHeaders },
      body: JSON.stringify(body)
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Gagal memperbarui divisi');
    closeDivisionEditModal();
    showMsg(document.getElementById('division-roster-msg'), 'Divisi berhasil diperbarui.', 'success');
    await loadDivisionAdmin();
  } catch (error) {
    showMsg(msg, error.message, 'error');
  }
}

async function updateDivisionStatus(id, status) {
  const label = status === 'archived' ? 'mengarsipkan' : 'mengaktifkan kembali';
  if (!(await showAdminConfirm('Yakin ' + label + ' divisi ini?', { title: 'Konfirmasi status divisi', confirmText: 'Ya, lanjutkan' }))) return;
  try {
    const response = await fetch(API_BASE + '/admin/divisions/' + id + '/status', { method: 'PATCH', headers: { 'Content-Type': 'application/json', ..._adminAuthHeaders }, body: JSON.stringify({ status }) });
    const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Gagal mengubah status divisi');
    showMsg(document.getElementById('division-roster-msg'), 'Status divisi diperbarui.', 'success'); await loadDivisionAdmin();
  } catch (error) { showMsg(document.getElementById('division-roster-msg'), error.message, 'error'); }
}

async function loadDivisionHistory(id, offset = 0) {
  const body = document.getElementById('division-history-body');
  const status = document.getElementById('division-history-status');
  const previous = document.getElementById('division-history-prev');
  const next = document.getElementById('division-history-next');
  if (!id) return;
  _divisionHistoryId = id;
  try {
    const response = await fetch(`${API_BASE}/admin/divisions/${id}/history?limit=${_divisionHistoryLimit}&offset=${offset}`, { headers: _adminAuthHeaders });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || 'Gagal memuat riwayat');
    const rows = payload.rows || [];
    _divisionHistoryOffset = payload.offset || 0;
    body.innerHTML = rows.length ? rows.map(row => '<tr><td>' + escapeHtml(new Date(row.changed_at).toLocaleString('id-ID')) + '</td><td>' + escapeHtml(row.full_name || ('ID ' + row.member_id)) + '</td><td>' + escapeHtml(row.from_division_name || 'Belum ditempatkan') + '</td><td>' + escapeHtml(row.to_division_name || 'Belum ditempatkan') + '</td><td>' + escapeHtml(row.note || '-') + '</td></tr>').join('') : '<tr><td colspan="5">Belum ada riwayat perpindahan.</td></tr>';
    const total = payload.total || 0;
    const first = total ? _divisionHistoryOffset + 1 : 0;
    const last = Math.min(_divisionHistoryOffset + rows.length, total);
    status.textContent = `Menampilkan ${first}–${last} dari ${total} riwayat`;
    previous.disabled = _divisionHistoryOffset === 0;
    next.disabled = _divisionHistoryOffset + rows.length >= total;
  } catch (error) {
    body.innerHTML = '<tr><td colspan="5">' + escapeHtml(error.message) + '</td></tr>';
    status.textContent = 'Gagal memuat riwayat.';
    previous.disabled = true;
    next.disabled = true;
  }
}
async function handleDivisionSubmit(event) {
  event.preventDefault();
  const msg = document.getElementById('division-form-msg');
  const name = document.getElementById('division-name').value.trim();
  const slugInput = document.getElementById('division-slug').value.trim();
  const slug = slugInput || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  try {
    const response = await fetch(API_BASE + '/admin/divisions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ..._adminAuthHeaders },
      body: JSON.stringify({ name, slug, description: document.getElementById('division-description').value, color: document.getElementById('division-color').value, sort_order: Number(document.getElementById('division-order').value) || 0 })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Gagal membuat divisi');
    document.getElementById('division-form').reset();
    document.getElementById('division-color').value = '#ff2e4d';
    showMsg(msg, 'Divisi berhasil ditambahkan.', 'success');
    await loadDivisionAdmin();
  } catch (error) { showMsg(msg, error.message, 'error'); }
}

async function saveMemberDivision(memberId) {
  const select = document.querySelector('.division-member-select[data-id="' + memberId + '"]');
  if (!select) return;
  const msg = document.getElementById('division-roster-msg');
  try {
    const response = await fetch(API_BASE + '/admin/users/' + memberId + '/division', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ..._adminAuthHeaders },
      body: JSON.stringify({ division_id: select.value || null })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Gagal memindahkan anggota');
    showMsg(msg, 'Penempatan divisi anggota diperbarui.', 'success');
    _adminRosterPromise = null;
    await loadDivisionAdmin();
  } catch (error) { showMsg(msg, error.message, 'error'); }
}

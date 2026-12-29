// Halaman ini butuh js/auth.js dimuat lebih dulu (pakai getToken, clearToken, API_BASE, showMsg)

const staffRoot = document.getElementById('staff-input-root');
const guardMsg = document.getElementById('staff-guard-msg');

let _authHeaders = null;
let _statsCache = [];
let _statsModalResolver = null;
let _currentStaffUser = null;

function showStatsModal({ type = 'success', title, message, confirm = false }) {
  const modal = document.getElementById('stats-modal');
  const card = document.getElementById('stats-modal-card');
  const icon = document.getElementById('stats-modal-icon');
  const cancel = document.getElementById('stats-modal-cancel');
  const ok = document.getElementById('stats-modal-ok');
  if (!modal || !card) return Promise.resolve(!confirm);

  card.className = 'stats-modal-card ' + (confirm ? 'confirm' : type);
  icon.textContent = confirm ? '!' : (type === 'error' ? '×' : '✓');
  document.getElementById('stats-modal-title').textContent = title || (confirm ? 'Konfirmasi' : type === 'error' ? 'Terjadi Kesalahan' : 'Berhasil');
  document.getElementById('stats-modal-message').textContent = message || '';
  cancel.style.display = confirm ? 'block' : 'none';
  cancel.textContent = 'Batal';
  ok.textContent = confirm ? 'Ya, Hapus' : 'Mengerti';
  modal.classList.add('is-open');
  modal.setAttribute('aria-hidden', 'false');
  ok.focus();

  return new Promise(resolve => { _statsModalResolver = resolve; });
}

function closeStatsModal(result = false) {
  const modal = document.getElementById('stats-modal');
  if (!modal) return;
  modal.classList.remove('is-open');
  modal.setAttribute('aria-hidden', 'true');
  if (_statsModalResolver) {
    const resolve = _statsModalResolver;
    _statsModalResolver = null;
    resolve(result);
  }
}

document.getElementById('stats-modal-ok')?.addEventListener('click', () => closeStatsModal(true));
document.getElementById('stats-modal-cancel')?.addEventListener('click', () => closeStatsModal(false));
document.getElementById('stats-modal')?.addEventListener('click', e => {
  if (e.target.id === 'stats-modal') closeStatsModal(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && document.getElementById('stats-modal')?.classList.contains('is-open')) closeStatsModal(false);
});

if (staffRoot) {
  (async () => {
    const token = getToken();
    if (!token) { window.location.href = '../login/'; return; }

    _authHeaders = { 'Authorization': 'Bearer ' + token };

    try {
      const meRes = await fetch(API_BASE + '/me', { headers: _authHeaders });
      if (meRes.status === 401) { clearToken(); window.location.href = '../login/'; return; }
      const me = await meRes.json();
      _currentStaffUser = me;

      if (me.role !== 'staff' && me.role !== 'admin') {
        guardMsg.style.display = 'block';
        return;
      }

      staffRoot.style.display = 'block';

      // Player DAN member komunitas sama-sama bisa diinput statistiknya
      const [rosterRes, communityRes] = await Promise.all([
        fetch(API_BASE + '/roster'),
        fetch(API_BASE + '/community-roster')
      ]);
      if (!rosterRes.ok || !communityRes.ok) {
        throw new Error('Gagal memuat daftar pemain. Muat ulang halaman atau hubungi Admin.');
      }
      const roster = await rosterRes.json();
      const community = (await communityRes.json()).map(c => ({ ...c, role: 'community' }));
      if (!Array.isArray(roster) || !Array.isArray(community)) {
        throw new Error('Format data daftar pemain tidak valid.');
      }
      const players = [...roster.filter(r => r.role === 'player'), ...community]
        .filter(p => Number.isInteger(Number(p.id)) && Number(p.id) > 0);
      const select = document.getElementById('stat-player');
      select.innerHTML = '<option value="">Pilih pemain</option>' + players.map(p =>
        `<option value="${Number(p.id)}">${escapeHtml(p.full_name)}${p.ign ? ' — ' + escapeHtml(p.ign) : ''}${p.role === 'community' ? ' (Komunitas)' : ''}</option>`
      ).join('');
      select.disabled = players.length === 0;
      document.getElementById('stats-submit-btn').disabled = players.length === 0;

      document.getElementById('stat-date').value = new Date().toISOString().slice(0, 10);

      await loadAllStats();

      document.getElementById('stats-form').addEventListener('submit', handleFormSubmit);
      document.getElementById('stats-cancel-btn').addEventListener('click', exitEditMode);
    } catch (err) {
      console.error(err);
    }
  })();

  document.getElementById('btn-logout')?.addEventListener('click', () => {
    clearToken();
    window.location.href = '../login/';
  });
}

async function handleFormSubmit(e) {
  e.preventDefault();
  const editId = document.getElementById('stat-edit-id').value;
  const select = document.getElementById('stat-player');
  const selectedUserId = Number(select.value);
  if (!Number.isInteger(selectedUserId) || selectedUserId <= 0) {
    await showStatsModal({
      type: 'error',
      title: 'Pemain Belum Dipilih',
      message: 'Pilih pemain yang valid sebelum menyimpan statistik.'
    });
    select.focus();
    return;
  }

  const body = {
    user_id: selectedUserId,
    match_date: document.getElementById('stat-date').value,
    opponent: document.getElementById('stat-opponent').value.trim(),
    result: document.getElementById('stat-result').value,
    goals: Number(document.getElementById('stat-goals').value) || 0,
    assists: Number(document.getElementById('stat-assists').value) || 0,
    passes: Number(document.getElementById('stat-passes').value) || 0,
    defense: Number(document.getElementById('stat-defense').value) || 0
  };

  const isEdit = !!editId;
  const url = isEdit ? `${API_BASE}/stats/${editId}` : `${API_BASE}/stats`;
  const method = isEdit ? 'PUT' : 'POST';

  try {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', ..._authHeaders },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal menyimpan statistik');

    const ratingMsg = data.rating !== undefined ? ` (rating: ${data.rating})` : '';
    exitEditMode();
    await loadAllStats();
    await showStatsModal({ type: 'success', title: isEdit ? 'Statistik Diperbarui' : 'Statistik Tersimpan', message: (isEdit ? 'Perubahan statistik berhasil disimpan.' : 'Statistik pertandingan berhasil ditambahkan.') + ratingMsg });
  } catch (err) {
    await showStatsModal({ type: 'error', title: 'Gagal Menyimpan', message: err.message });
  }
}

function enterEditMode(row) {
  document.getElementById('stat-edit-id').value = row.id;
  document.getElementById('stat-player').value = row.user_id;
  document.getElementById('stat-date').value = row.match_date;
  document.getElementById('stat-opponent').value = row.opponent;
  document.getElementById('stat-result').value = row.result;
  document.getElementById('stat-goals').value = row.goals;
  document.getElementById('stat-assists').value = row.assists;
  document.getElementById('stat-passes').value = row.passes;
  document.getElementById('stat-defense').value = row.defense || 0;

  document.getElementById('form-mode-title').textContent = 'Edit Statistik';
  document.getElementById('stats-submit-btn').textContent = 'Simpan Perubahan';
  document.getElementById('stats-cancel-btn').style.display = 'block';
  document.getElementById('stats-form-msg').textContent = '';
  document.getElementById('stats-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function exitEditMode() {
  document.getElementById('stats-form').reset();
  document.getElementById('stat-edit-id').value = '';
  document.getElementById('stat-date').value = new Date().toISOString().slice(0, 10);
  document.getElementById('form-mode-title').textContent = 'Tambah Statistik Baru';
  document.getElementById('stats-submit-btn').textContent = 'Simpan Statistik';
  document.getElementById('stats-cancel-btn').style.display = 'none';
}

async function handleDelete(id) {
    const confirmed = await showStatsModal({ confirm: true, title: 'Hapus Statistik?', message: 'Data statistik ini akan dihapus permanen dan tidak bisa dibatalkan.' });
  if (!confirmed) return;
  try {
    const res = await fetch(`${API_BASE}/stats/${id}`, {
      method: 'DELETE',
      headers: _authHeaders
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal menghapus statistik');
    if (document.getElementById('stat-edit-id').value == id) exitEditMode();
    await loadAllStats();
    await showStatsModal({ type: 'success', title: 'Statistik Dihapus', message: 'Data statistik berhasil dihapus.' });
  } catch (err) {
    await showStatsModal({ type: 'error', title: 'Gagal Menghapus', message: err.message });
  }
}

async function loadAllStats() {
  const tbody = document.getElementById('stats-all-body');

  // Staff biasa boleh input, tetapi tidak boleh melihat statistik seluruh tim.
  // Jangan panggil endpoint manager-only; tampilkan alasan akses secara jelas.
  if (_currentStaffUser?.role === 'staff' && _currentStaffUser?.staff_level !== 'manager') {
    tbody.innerHTML = '<tr><td colspan="10" style="color:var(--muted);white-space:normal;line-height:1.7">Akses dibatasi. Staff hanya dapat menginput statistik. Melihat statistik seluruh tim dan mengedit data hanya dapat dilakukan Manager/Admin. Menghapus statistik hanya dapat dilakukan Admin.</td></tr>';
    if (!loadAllStats._restrictionNotified) {
      loadAllStats._restrictionNotified = true;
      await showStatsModal({
        type: 'error',
        title: 'Akses Statistik Dibatasi',
        message: 'Akun Staff hanya memiliki izin untuk menginput statistik pertandingan. Melihat statistik seluruh tim dan mengedit data hanya dapat dilakukan Manager/Admin. Menghapus data hanya dapat dilakukan Admin.'
      });
    }
    return false;
  }

  try {
    const res = await fetch(API_BASE + '/stats/all', { headers: _authHeaders });
    const rows = await res.json();
    if (!res.ok) throw new Error(rows.error || 'Gagal memuat data');

    _statsCache = rows;

    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="10" style="color:var(--muted)">Belum ada data.</td></tr>';
      return;
    }
    tbody.innerHTML = rows.map(r => `
      <tr>
        <td>${escapeHtml(r.match_date)}</td>
        <td>${escapeHtml(r.full_name)}</td>
        <td>${escapeHtml(r.opponent)}</td>
        <td>${r.result === 'menang' ? 'Menang' : 'Kalah'}</td>
        <td>${r.goals}</td>
        <td>${r.assists}</td>
        <td>${r.passes}</td>
        <td>${r.defense || 0}</td>
        <td>${Number(r.rating).toFixed(1)}</td>
        <td>
          <button type="button" class="row-action edit" data-id="${r.id}">Edit</button>
          <button type="button" class="row-action delete" data-id="${r.id}">Hapus</button>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('.row-action.edit').forEach(btn => {
      btn.addEventListener('click', () => {
        const row = _statsCache.find(r => String(r.id) === btn.dataset.id);
        if (row) enterEditMode(row);
      });
    });
    tbody.querySelectorAll('.row-action.delete').forEach(btn => {
      btn.addEventListener('click', () => handleDelete(btn.dataset.id));
    });
  } catch (err) {
    const denied = /akses khusus|khusus manager|forbidden/i.test(err.message || '');
    tbody.innerHTML = `<tr><td colspan="10" style="color:var(--loss)">${denied ? 'Akses dibatasi. Statistik seluruh tim hanya dapat diakses Manager/Admin.' : 'Gagal memuat data. Silakan coba lagi.'}</td></tr>`;
    if (denied && !loadAllStats._restrictionNotified) {
      loadAllStats._restrictionNotified = true;
      await showStatsModal({ type: 'error', title: 'Akses Statistik Dibatasi', message: 'Statistik seluruh tim hanya dapat diakses Manager/Admin. Staff tetap dapat menginput statistik, tetapi tidak dapat melihat atau mengedit data tim. Penghapusan hanya dapat dilakukan Admin.' });
    }
    return false;
  }
  return true;
}

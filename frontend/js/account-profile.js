// Profile page: profile data, media uploads, and profile editor.
const profileForm = document.getElementById('profile-form');
let _currentRole = '';
let _currentPhotoUrl = null;
let _currentBannerUrl = null;
// Batasi ukuran unggahan agar permintaan profil tetap ringan.
const MAX_PHOTO_SIZE = 2 * 1024 * 1024;

async function uploadProfileMedia(file, endpoint, authHeaders) {
  const form = new FormData(); form.append('file', file, file.name);
  const res = await fetch(API_BASE + endpoint, { method: 'POST', headers: authHeaders, body: form });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Gagal mengunggah gambar');
  return data.url;
}

async function handleProfileSubmit(e, authHeaders) {
  e.preventDefault();
  const msg = document.getElementById('profile-form-msg');
  const roleRadio = document.querySelector('input[name="profile-role"]:checked');
  const rankRadio = document.querySelector('input[name="profile-rank"]:checked');
  const usia = document.getElementById('profile-usia').value;
  const saveButton = profileForm.querySelector('button[type="submit"]');
  if (saveButton) { saveButton.disabled = true; saveButton.textContent = 'Menyimpan...'; }
  try {
    const body = {
      full_name: document.getElementById('profile-name').value.trim(),
      ign: document.getElementById('profile-ign').value.trim(),
      game_role: roleRadio ? roleRadio.value : '',
      rank: rankRadio ? rankRadio.value : '',
      age: usia ? Number(usia) : null
    };
    const res = await fetch(API_BASE + '/me', { method: 'PUT', headers: { 'Content-Type': 'application/json', ...authHeaders }, body: JSON.stringify(body) });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal menyimpan profil');
    showMsg(msg, 'Profil dan gambar berhasil disimpan.', 'success');
    const identityRole = document.getElementById('identity-position');
    if (identityRole) identityRole.textContent = 'POSISI ' + (body.game_role || 'BELUM DIATUR');
    const identityRank = document.getElementById('identity-rank');
    if (identityRank) identityRank.textContent = 'RANK ' + (body.rank || 'UNRANKED');
    const identityCard = document.getElementById('profile-identity');
    if (identityCard && _currentBannerUrl) identityCard.style.backgroundImage = 'url("' + _currentBannerUrl.replace(/["\\\\]/g, '') + '")';
    setTimeout(() => setProfileEditModal(false), 650);
    const identityName = document.getElementById('identity-name');
    if (identityName) identityName.textContent = body.full_name;
    const identityIgn = document.getElementById('identity-username');
    if (identityIgn) identityIgn.textContent = '@' + (body.ign || '—');
    const dashName = document.getElementById('dash-name');
    if (dashName) dashName.textContent = body.full_name;
    const dashRole = document.getElementById('dash-role');
    if (dashRole) dashRole.textContent = (body.game_role || '-') + ' · ' + _currentRole.toUpperCase();
  } catch (err) { showMsg(msg, err.message, 'error'); }
  finally { if (saveButton) { saveButton.disabled = false; saveButton.textContent = 'Simpan Profil'; } }
}


const profileEditModal = document.getElementById('profile-edit-modal');
const profileEditOpen = document.getElementById('profile-edit-open');
const profileEditClose = document.getElementById('profile-edit-close');
function setProfileEditModal(open) {
  if (!profileEditModal) return;
  profileEditModal.classList.toggle('is-open', open);
  profileEditModal.setAttribute('aria-hidden', String(!open));
  document.body.classList.toggle('profile-modal-open', open);
  if (open) {
    const first = profileEditModal.querySelector('input:not([type="file"])');
    first?.focus();
  } else {
    profileEditOpen?.focus();
  }
}
profileEditOpen?.addEventListener('click', e => { e.preventDefault(); setProfileEditModal(true); });
function openProfileMediaPicker(inputId) {
  const input = document.getElementById(inputId);
  if (input) { input.value = ''; input.click(); }
}
document.getElementById('profile-photo-edit')?.addEventListener('click', () => openProfileMediaPicker('profile-photo'));
document.getElementById('profile-banner-edit')?.addEventListener('click', () => openProfileMediaPicker('profile-banner'));
profileEditClose?.addEventListener('click', () => setProfileEditModal(false));
profileEditModal?.addEventListener('click', e => { if (e.target === profileEditModal) setProfileEditModal(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && profileEditModal?.classList.contains('is-open')) setProfileEditModal(false); });
if (profileForm) {
  (async () => {
    const token = getToken();
    if (!token) { window.location.href = '../login/'; return; }
    const authHeaders = { Authorization: 'Bearer ' + token };
    try {
      const res = await fetch(API_BASE + '/me', { headers: authHeaders });
      if (res.status === 401) { clearToken(); window.location.href = '../login/'; return; }
      const me = await res.json();
      if (!res.ok) throw new Error(me.error || 'Gagal memuat akun');
      _currentPhotoUrl = me.photo_url || null;
      if (profileForm) {
        document.getElementById('profile-name').value = me.full_name || '';
        document.getElementById('profile-ign').value = me.ign || '';
        document.getElementById('profile-usia').value = me.age || '';
        if (_currentPhotoUrl) {
          const preview = document.getElementById('profile-photo-preview');
          if (preview) { preview.src = _currentPhotoUrl; preview.style.display = 'block'; }
        }
        const gameIdField = document.getElementById('profile-game-id');
        if (gameIdField) gameIdField.value = me.in_game_player_id || 'Belum diisi';
        _currentBannerUrl = me.banner_url || null;
        const photoInput = document.getElementById('profile-photo');
        const bannerInput = document.getElementById('profile-banner');
        photoInput?.addEventListener('change', async function(){
          const file = this.files && this.files[0]; if (!file) return;
          if (file.size > MAX_PHOTO_SIZE || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { alert('Gunakan JPG, PNG, atau WebP maksimal 2 MB.'); this.value=''; return; }
          try {
            const url = await uploadProfileMedia(file, '/me/profile-photo', authHeaders);
            _currentPhotoUrl = url;
            const avatar = document.getElementById('identity-avatar');
            if (avatar) avatar.innerHTML = '<img src="' + url + '" alt="Foto profil">';
          } catch (err) { alert(err.message || 'Gagal mengunggah foto profil.'); }
          this.value = '';
        });
        bannerInput?.addEventListener('change', async function(){
          const file = this.files && this.files[0]; if (!file) return;
          if (file.size > MAX_PHOTO_SIZE || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { alert('Gunakan JPG, PNG, atau WebP maksimal 2 MB.'); this.value=''; return; }
          try {
            const url = await uploadProfileMedia(file, '/me/profile-banner', authHeaders);
            _currentBannerUrl = url;
            const card = document.getElementById('profile-identity');
            if (card) card.style.backgroundImage = 'url("' + url.replace(/["\\\\]/g, '') + '")';
          } catch (err) { alert(err.message || 'Gagal mengunggah banner profil.'); }
          this.value = '';
        });
        if (me.game_role) { const el=document.querySelector(`input[name="profile-role"][value="${me.game_role}"]`); if(el) el.checked=true; }
        if (me.rank) { const el=document.querySelector(`input[name="profile-rank"][value="${me.rank}"]`); if(el) el.checked=true; }
        profileForm.addEventListener('submit', e => handleProfileSubmit(e, authHeaders));
      }
    } catch (err) {
      const msg = document.getElementById('account-page-msg');
      if (msg) showMsg(msg, err.message || 'Gagal memuat akun', 'error');
    }
  })();
}

document.querySelectorAll('#account-logout, #account-logout-link').forEach(el => el.addEventListener('click', () => { clearToken(); window.location.href = '../login/'; }));

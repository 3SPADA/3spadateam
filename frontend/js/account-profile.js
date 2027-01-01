// Profile page: profile data, media uploads, and profile editor.
const profileForm = document.getElementById('profile-form');
let _currentRole = '';
let _currentPhotoUrl = null;
let _currentBannerUrl = null;
let _profilePhotoCropper = null;
let _profilePhotoCropObjectUrl = null;
let _profilePhotoCropAuthHeaders = null;
let _profilePhotoCropOutputType = 'image/jpeg';
// Batasi ukuran unggahan agar permintaan profil tetap ringan.
const MAX_PHOTO_SIZE = 2 * 1024 * 1024;

async function uploadProfileMedia(file, endpoint, authHeaders) {
  const form = new FormData(); form.append('file', file, file.name);
  const res = await fetch(API_BASE + endpoint, { method: 'POST', headers: authHeaders, body: form });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Gagal mengunggah gambar');
  return data.url;
}


async function initLastTournamentEditor(authHeaders) {
  const form=document.getElementById('last-tournament-form'); if(!form)return;
  const msg=document.getElementById('last-tournament-msg'),preview=document.getElementById('last-tournament-preview'),del=document.getElementById('last-tournament-delete');
  const show=(text,type='')=>{if(msg){msg.textContent=text;msg.className='form-msg '+type;}};
  const render=t=>{
    if(!t){preview.hidden=true;preview.innerHTML='';del.hidden=true;return;}
    preview.hidden=false;preview.innerHTML='<strong>Dokumentasi tersimpan</strong><br><img src="'+String(t.image_url||'').replace(/&/g,'&amp;').replace(/"/g,'&quot;')+'" alt="Dokumentasi Last Tournament"><p>'+String(t.name||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))+' · '+String(t.event_date||'')+'</p>';
    del.hidden=false;
    for(const [key,value] of Object.entries({name:t.name,organizer:t.organizer,event_date:t.event_date,game_title:t.game_title,team_name:t.team_name,result:t.result,caption:t.caption})){const field=form.elements.namedItem(key);if(field)field.value=value||'';}
  };
  try{const r=await fetch(API_BASE+'/me/last-tournament',{headers:authHeaders});const d=await r.json();if(r.ok)render(d.tournament);else show(d.error||'Gagal memuat dokumentasi','error');}catch{show('Gagal memuat dokumentasi','error');}
  form.addEventListener('submit',async e=>{
    e.preventDefault();const file=form.elements.namedItem('file').files[0];if(!file){show('Pilih dokumentasi gambar terlebih dahulu','error');return;}
    if(file.size>2*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type)){show('Gunakan JPG, PNG, atau WebP maksimal 2 MB','error');return;}
    const button=form.querySelector('[type=submit]');button.disabled=true;show('Mengunggah dokumentasi...');
    try{const body=new FormData(form);const r=await fetch(API_BASE+'/me/last-tournament',{method:'POST',headers:authHeaders,body});const d=await r.json();if(!r.ok)throw new Error(d.error||'Upload gagal');render(d.tournament);form.elements.namedItem('file').value='';show('Last Tournament berhasil disimpan','success');window.dispatchEvent(new Event('3spada:profile-refresh'));}
    catch(error){show(error.message||'Upload gagal','error');}finally{button.disabled=false;}
  });
  del.addEventListener('click',async()=>{if(!confirm('Hapus dokumentasi Last Tournament?'))return;del.disabled=true;try{const r=await fetch(API_BASE+'/me/last-tournament',{method:'DELETE',headers:authHeaders});const d=await r.json();if(!r.ok)throw new Error(d.error||'Gagal menghapus');form.reset();render(null);show('Dokumentasi dihapus','success');window.dispatchEvent(new Event('3spada:profile-refresh'));}catch(error){show(error.message,'error');}finally{del.disabled=false;}});
}

function closeProfilePhotoCrop() {
  const modal = document.getElementById('profile-photo-crop-modal');
  if (_profilePhotoCropper) { _profilePhotoCropper.destroy(); _profilePhotoCropper = null; }
  if (_profilePhotoCropObjectUrl) { URL.revokeObjectURL(_profilePhotoCropObjectUrl); _profilePhotoCropObjectUrl = null; }
  if (modal) { modal.classList.remove('is-open'); modal.setAttribute('aria-hidden', 'true'); }
  document.body.classList.remove('profile-crop-modal-open');
}
function openProfilePhotoCrop(file, authHeaders) {
  if (!window.Cropper) { alert('Fitur crop belum termuat. Muat ulang halaman lalu coba lagi.'); return; }
  const modal = document.getElementById('profile-photo-crop-modal');
  const image = document.getElementById('profile-photo-crop-image');
  if (!modal || !image) return;
  if (_profilePhotoCropper) { _profilePhotoCropper.destroy(); _profilePhotoCropper = null; }
  if (_profilePhotoCropObjectUrl) URL.revokeObjectURL(_profilePhotoCropObjectUrl);
  _profilePhotoCropAuthHeaders = authHeaders;
  _profilePhotoCropOutputType = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
  _profilePhotoCropObjectUrl = URL.createObjectURL(file);
  modal.classList.add('is-open'); modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('profile-crop-modal-open');
  image.onload = () => {
    _profilePhotoCropper = new Cropper(image, {
      aspectRatio: 4 / 5, viewMode: 1, dragMode: 'move', autoCropArea: 0.92,
      responsive: true, background: false, guides: true, center: true,
      movable: true, zoomable: true, zoomOnWheel: true, cropBoxMovable: false,
      cropBoxResizable: false, toggleDragModeOnDblclick: false
    });
  };
  image.src = _profilePhotoCropObjectUrl;
  const message = document.getElementById('profile-photo-crop-msg');
  if (message) { message.textContent = ''; message.className = 'form-msg'; }
}
document.getElementById('profile-photo-crop-close')?.addEventListener('click', closeProfilePhotoCrop);
document.getElementById('profile-photo-crop-cancel')?.addEventListener('click', closeProfilePhotoCrop);
document.getElementById('profile-photo-crop-modal')?.addEventListener('click', e => {
  if (e.target.id === 'profile-photo-crop-modal') closeProfilePhotoCrop();
});
document.getElementById('profile-photo-zoom-in')?.addEventListener('click', () => _profilePhotoCropper?.zoom(0.1));
document.getElementById('profile-photo-zoom-out')?.addEventListener('click', () => _profilePhotoCropper?.zoom(-0.1));
document.getElementById('profile-photo-crop-reset')?.addEventListener('click', () => _profilePhotoCropper?.reset());
document.getElementById('profile-photo-crop-save')?.addEventListener('click', async () => {
  if (!_profilePhotoCropper || !_profilePhotoCropAuthHeaders) return;
  const button = document.getElementById('profile-photo-crop-save');
  const message = document.getElementById('profile-photo-crop-msg');
  button.disabled = true; button.textContent = 'Mengunggah...';
  try {
    const outputType = _profilePhotoCropOutputType;
    const canvas = _profilePhotoCropper.getCroppedCanvas({
      width: 800, height: 1000, imageSmoothingEnabled: true, imageSmoothingQuality: 'high'
    });
    const blob = await new Promise((resolve, reject) =>
      canvas.toBlob(value => value ? resolve(value) : reject(new Error('Gagal memproses hasil crop')),
        outputType, outputType === 'image/jpeg' ? 0.9 : undefined)
    );
    if (blob.size > MAX_PHOTO_SIZE) throw new Error('Hasil crop lebih dari 2 MB. Pilih foto lain atau sesuaikan crop.');
    const ext = blob.type === 'image/png' ? 'png' : 'jpg';
    const croppedFile = new File([blob], 'profile-crop.' + ext, { type: blob.type });
    const url = await uploadProfileMedia(croppedFile, '/me/profile-photo', _profilePhotoCropAuthHeaders);
    _currentPhotoUrl = url;
    const avatar = document.getElementById('identity-avatar');
    if (avatar) {
      const img = document.createElement('img'); img.src = url; img.alt = 'Foto profil';
      avatar.replaceChildren(img);
    }
    closeProfilePhotoCrop();
    window.dispatchEvent(new Event('3spada:profile-refresh'));
  } catch (error) {
    if (message) { message.textContent = error.message || 'Gagal mengunggah foto.'; message.className = 'form-msg error'; }
  } finally {
    button.disabled = false; button.textContent = 'Gunakan Foto';
  }
});


const PROFILE_LINK_PLATFORMS = [
  ['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['youtube', 'YouTube'],
  ['twitch', 'Twitch'], ['discord', 'Discord'], ['x', 'X'],
  ['facebook', 'Facebook'], ['linkedin', 'LinkedIn'], ['website', 'Website']
];
function collectProfileLinks() {
  return [...document.querySelectorAll('#profile-links-editor .profile-link-row')].map(row => ({
    platform: row.querySelector('select')?.value || '',
    url: row.querySelector('input')?.value.trim() || ''
  })).filter(item => item.url);
}
function renderProfileLinks(links) {
  const container = document.getElementById('identity-links');
  if (!container) return;
  container.replaceChildren();
  for (const item of (Array.isArray(links) ? links : [])) {
    if (!item || !PROFILE_LINK_PLATFORMS.some(([key]) => key === item.platform)) continue;
    try {
      const parsed = new URL(item.url);
      if (parsed.protocol !== 'https:') continue;
      const anchor = document.createElement('a');
      anchor.href = parsed.href; anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer nofollow';
      anchor.textContent = PROFILE_LINK_PLATFORMS.find(([key]) => key === item.platform)?.[1] || 'Link';
      anchor.className = 'profile-social-link'; container.append(anchor);
    } catch {}
  }
  container.hidden = container.childElementCount === 0;
}
function addProfileLinkRow(link = {}) {
  const editor = document.getElementById('profile-links-editor');
  if (!editor || editor.children.length >= 5) return;
  const row = document.createElement('div'); row.className = 'profile-link-row';
  const select = document.createElement('select'); select.setAttribute('aria-label', 'Platform tautan');
  for (const [value, label] of PROFILE_LINK_PLATFORMS) {
    const option = document.createElement('option'); option.value = value; option.textContent = label; select.append(option);
  }
  select.value = PROFILE_LINK_PLATFORMS.some(([key]) => key === link.platform) ? link.platform : 'instagram';
  const input = document.createElement('input'); input.type = 'url'; input.inputMode = 'url';
  input.maxLength = 500; input.placeholder = 'https://...'; input.setAttribute('aria-label', 'URL tautan');
  input.value = typeof link.url === 'string' ? link.url : '';
  const remove = document.createElement('button'); remove.type = 'button';
  remove.className = 'profile-link-remove'; remove.textContent = 'Hapus';
  remove.addEventListener('click', () => { row.remove(); updateProfileLinkControls(); });
  row.append(select, input, remove); editor.append(row); updateProfileLinkControls();
}
function updateProfileLinkControls() {
  const editor = document.getElementById('profile-links-editor');
  const add = document.getElementById('profile-link-add');
  if (add) add.disabled = !editor || editor.children.length >= 5;
}
function setProfileLinkEditor(links) {
  const editor = document.getElementById('profile-links-editor');
  if (!editor) return;
  editor.replaceChildren();
  (Array.isArray(links) ? links : []).slice(0, 5).forEach(link => addProfileLinkRow(link));
  updateProfileLinkControls();
}
document.getElementById('profile-link-add')?.addEventListener('click', () => addProfileLinkRow());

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
      age: usia ? Number(usia) : null,
      bio: document.getElementById('profile-bio')?.value.trim() || '',
      profile_links: collectProfileLinks()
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
    window.dispatchEvent(new Event('3spada:profile-refresh'));
    setTimeout(() => setProfileEditModal(false), 650);
    const identityName = document.getElementById('identity-name');
    if (identityName) identityName.textContent = body.full_name;
    const identityBio = document.getElementById('identity-bio');
    if (identityBio) identityBio.textContent = body.bio || 'Belum ada bio. Tambahkan sedikit cerita tentang dirimu.';
    renderProfileLinks(body.profile_links);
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
      const publicProfileLink = document.getElementById("profile-public-open");
      if (publicProfileLink && me.username) publicProfileLink.href = "../u/?username=" + encodeURIComponent(me.username);
      else if (publicProfileLink) publicProfileLink.hidden = true;
      if (me.username) {
        const statsRoot = document.getElementById('profile-social-stats');
        fetch(API_BASE + '/public/profile/' + encodeURIComponent(me.username), { headers: authHeaders })
          .then(async response => {
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Gagal memuat statistik profil');
            const profile = data.profile || data;
            const values = {
              'profile-visitors-count': profile.visitors_count ?? 0,
              'profile-followers-count': profile.followers_count ?? 0,
              'profile-following-count': profile.following_count ?? 0
            };
            for (const [id, value] of Object.entries(values)) {
              const node = document.getElementById(id);
              if (node) node.textContent = Number(value).toLocaleString('id-ID');
            }
            if (statsRoot) statsRoot.hidden = false;
          })
          .catch(() => {
            const statsRoot = document.getElementById('profile-social-stats');
            if (statsRoot) statsRoot.hidden = true;
          });
      }
      if (profileForm) {
        document.getElementById('profile-name').value = me.full_name || '';
        document.getElementById('profile-ign').value = me.ign || '';
        document.getElementById('profile-usia').value = me.age || '';
        setProfileLinkEditor(me.profile_links || []);
        renderProfileLinks(me.profile_links || []);
        const bioField = document.getElementById('profile-bio');
        if (bioField) bioField.value = me.bio || '';
        const bioCount = document.getElementById('profile-bio-count');
        if (bioCount) bioCount.textContent = String((me.bio || '').length);
        bioField?.addEventListener('input', () => { if (bioCount) bioCount.textContent = String(bioField.value.length); });
        if (_currentPhotoUrl) {
          const preview = document.getElementById('profile-photo-preview');
          if (preview) { preview.src = _currentPhotoUrl; preview.style.display = 'block'; }
        }
        const gameIdField = document.getElementById('profile-game-id');
        if (gameIdField) gameIdField.value = me.in_game_player_id || 'Belum diisi';
        _currentBannerUrl = me.banner_url || null;
        const photoInput = document.getElementById('profile-photo');
        const bannerInput = document.getElementById('profile-banner');
        photoInput?.addEventListener('change', function(){
          const file = this.files && this.files[0]; if (!file) return;
          if (file.size > MAX_PHOTO_SIZE || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
            alert('Gunakan JPG, PNG, atau WebP maksimal 2 MB.'); this.value = ''; return;
          }
          openProfilePhotoCrop(file, authHeaders);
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
            window.dispatchEvent(new Event('3spada:profile-refresh'));
          } catch (err) { alert(err.message || 'Gagal mengunggah banner profil.'); }
          this.value = '';
        });
        if (me.game_role) { const el=document.querySelector(`input[name="profile-role"][value="${me.game_role}"]`); if(el) el.checked=true; }
        if (me.rank) { const el=document.querySelector(`input[name="profile-rank"][value="${me.rank}"]`); if(el) el.checked=true; }
        profileForm.addEventListener('submit', e => handleProfileSubmit(e, authHeaders));
        initLastTournamentEditor(authHeaders);
      }
    } catch (err) {
      const msg = document.getElementById('account-page-msg');
      if (msg) showMsg(msg, err.message || 'Gagal memuat akun', 'error');
    }
  })();
}

document.querySelectorAll('#account-logout, #account-logout-link').forEach(el => el.addEventListener('click', () => { clearToken(); window.location.href = '../login/'; }));

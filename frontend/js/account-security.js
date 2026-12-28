// Account security page: password changes only.
const passwordForm = document.getElementById('password-form');
async function handlePasswordSubmit(e, authHeaders) {
  e.preventDefault();
  const msg = document.getElementById('password-form-msg');
  const body = {
    current_password: document.getElementById('pw-current').value,
    new_password: document.getElementById('pw-new').value
  };
  try {
    const res = await fetch(API_BASE + '/me/password', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal mengganti password');
    showMsg(msg, 'Password berhasil diganti. Silakan login kembali...', 'success');
    document.getElementById('password-form').reset();
    clearToken();
    setTimeout(() => { window.location.href = '../login/'; }, 1200);
  } catch (err) {
    showMsg(msg, err.message, 'error');
  }
}
if (passwordForm) {
  (async () => {
    const token = getToken();
    if (!token) { window.location.href = '../login/'; return; }
    const authHeaders = { Authorization: 'Bearer ' + token };
    try {
      const res = await fetch(API_BASE + '/me', { headers: authHeaders });
      if (res.status === 401) { clearToken(); window.location.href = '../login/'; return; }
      const me = await res.json();
      if (!res.ok) throw new Error(me.error || 'Gagal memuat akun');
      passwordForm.addEventListener('submit', e => handlePasswordSubmit(e, authHeaders));
    } catch (err) {
      const msg = document.getElementById('account-page-msg');
      if (msg) showMsg(msg, err.message || 'Gagal memuat akun', 'error');
    }
  })();
}
document.querySelectorAll('#account-logout, #account-logout-link').forEach(el => el.addEventListener('click', () => { clearToken(); window.location.href = '../login/'; }));

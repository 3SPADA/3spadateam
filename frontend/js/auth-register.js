// ---------- REGISTER ----------
const registerForm = document.getElementById('register-form');
if (registerForm) {
  redirectIfAlreadyLoggedIn();

  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = document.getElementById('register-msg');
    const roleRadio = document.querySelector('input[name="reg-role"]:checked');
    const rankRadio = document.querySelector('input[name="reg-rank"]:checked');
    const usia = document.getElementById('reg-usia').value;
    const body = {
      full_name: document.getElementById('reg-name').value.trim(),
      username: document.getElementById('reg-username').value.trim(),
      password: document.getElementById('reg-password').value,
      ign: document.getElementById('reg-ign').value.trim(),
      in_game_player_id: document.getElementById('reg-game-id').value.trim(),
      game_role: roleRadio ? roleRadio.value : '',
      rank: rankRadio ? rankRadio.value : '',
      age: usia ? Number(usia) : null
      // Status (Player/Staff/Komunitas) sengaja TIDAK dikirim dari sini —
      // semua akun baru otomatis jadi 'community', naik status cuma lewat admin.
    };
    try {
      const res = await fetch(API_BASE + '/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Registrasi gagal');
      showMsg(msg, 'Berhasil daftar! Mengalihkan ke login...', 'success');
      setTimeout(() => { window.location.href = '../login/'; }, 1200);
    } catch (err) {
      showMsg(msg, err.message, 'error');
    }
  });
}
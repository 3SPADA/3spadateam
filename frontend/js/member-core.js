// Shared member session bootstrap. Page-specific features are loaded by their own pages.
const dashRoot = document.getElementById('dashboard-root');

if (dashRoot) {
  (async () => {
    const token = getToken();
    if (!token) {
      window.location.href = '../login/';
      return;
    }

    const authHeaders = { 'Authorization': 'Bearer ' + token };
    const $ = id => document.getElementById(id);

    try {
      const meRes = await fetch(API_BASE + '/me', { headers: authHeaders });
      if (meRes.status === 401) {
        clearToken();
        window.location.href = '../login/';
        return;
      }
      if (!meRes.ok) throw new Error('Gagal memuat profil akun');

      const me = await meRes.json();
      if (me.role === 'journalist') { window.location.replace('../journalist/'); return; }
      if ($('dash-name')) $('dash-name').textContent = me.full_name || me.username || 'Player';
      if ($('welcome-name')) $('welcome-name').textContent = me.full_name || me.username;

      const avatar = document.querySelector('.welcome-avatar');
      if (avatar) {
        if (me.photo_url) {
          const img = document.createElement('img');
          img.src = me.photo_url;
          img.alt = 'Foto profil';
          avatar.replaceChildren(img);
        } else {
          avatar.textContent = (me.full_name || me.username || '3S').trim().split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase();
        }
      }

      const welcome = $('dashboard-welcome');
      if (welcome && me.banner_url) {
        const bannerUrl = String(me.banner_url).replace(/["\\]/g, '');
        welcome.style.backgroundImage = 'linear-gradient(110deg,rgba(12,12,18,.78),rgba(12,12,18,.42)),url("' + bannerUrl + '")';
        welcome.style.backgroundSize = 'cover';
        welcome.style.backgroundPosition = 'center';
        welcome.style.backgroundRepeat = 'no-repeat';
      }

      if ($('dash-role')) $('dash-role').textContent = (me.game_role || '-') + ' · ' + String(me.role || 'player').toUpperCase();
      const isStaff = me.role === 'staff' || me.role === 'admin';
      const isManager = me.role === 'admin' || (me.role === 'staff' && me.staff_level === 'manager');
      if (isStaff) {
        ['link-staff-stats', 'side-stats', 'card-stats'].forEach(id => {
          const el = $(id);
          if (el) el.style.display = id.startsWith('card-') ? 'flex' : 'inline-flex';
        });
      }
      if (isManager) {
        ['side-announcements', 'card-announcements', 'side-reports', 'card-reports', 'link-reports', 'link-announcements'].forEach(id => {
          const el = $(id);
          if (el) el.style.display = id.startsWith('card-') || id.startsWith('side-') ? 'flex' : 'inline-flex';
        });
      }
      if (me.role === 'admin') {
        if ($('link-admin-panel')) $('link-admin-panel').style.display = 'inline-flex';
        if ($('side-admin')) $('side-admin').style.display = 'flex';
      }

      if ($('announcements-list') && typeof loadAnnouncements === 'function') await loadAnnouncements(authHeaders);
      if ($('rep-overall') && typeof loadPerformanceReport === 'function') await loadPerformanceReport(authHeaders);
      if ($('role-dashboard') && typeof loadRoleDashboard === 'function') await loadRoleDashboard(me, authHeaders);
      if (typeof window.initMemberShowcase === 'function') await window.initMemberShowcase(authHeaders, me);
      if (typeof window.initMemberTraining === 'function') await window.initMemberTraining(authHeaders, me);
      if (typeof window.initMemberAttendancePage === 'function') await window.initMemberAttendancePage(authHeaders);
      if (typeof window.initMemberPerformancePage === 'function') await window.initMemberPerformancePage(authHeaders);
    } catch (err) {
      console.error('Gagal memuat halaman member:', err);
    }
  })();

  document.getElementById('sidebar-logout')?.addEventListener('click', () => {
    clearToken();
    window.location.href = '../login/';
  });
  document.getElementById('btn-logout')?.addEventListener('click', () => {
    clearToken();
    window.location.href = '../login/';
  });
}

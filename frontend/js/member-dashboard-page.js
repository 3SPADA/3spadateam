// Dashboard-only data loaders. Loaded only by the member dashboard page.
window.initMemberDashboardPage = async function(authHeaders) {
  if (document.getElementById('announcements-list') && typeof loadAnnouncements === 'function') {
    await loadAnnouncements(authHeaders);
  }
  if (document.getElementById('rep-overall') && typeof loadPerformanceReport === 'function') {
    await loadPerformanceReport(authHeaders);
  }
  const roleDashboard = document.getElementById('role-dashboard');
  if (roleDashboard && typeof loadRoleDashboard === 'function') {
    const meRes = await fetch(API_BASE + '/me', { headers: authHeaders });
    if (!meRes.ok) throw new Error('Gagal memuat data dashboard role');
    const me = await meRes.json();
    await loadRoleDashboard(me, authHeaders);
  }
};

// Dashboard-only data loaders. Loaded only by the member dashboard page.
window.initMemberDashboardPage = async function(me, authHeaders) {
  if (document.getElementById('announcements-list') && typeof loadAnnouncements === 'function') {
    await loadAnnouncements(authHeaders);
  }
  if (document.getElementById('rep-overall') && typeof loadPerformanceReport === 'function') {
    await loadPerformanceReport(authHeaders);
  }
  if (document.getElementById('role-dashboard') && typeof loadRoleDashboard === 'function') {
    await loadRoleDashboard(me, authHeaders);
  }
};

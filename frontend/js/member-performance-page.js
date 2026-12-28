// Performance-only page bootstrap. Chart rendering is provided by member-performance.js.
window.initMemberPerformancePage = async function(authHeaders) {
  const $ = id => document.getElementById(id);
  if (!$('stats-body') && !$('rating-chart')) return;

  const statsLimit = 20;
  let statsOffset = 0;

  const loadStatsPage = async offset => {
    const tbody = $('stats-body');
    const status = $('stats-page-status');
    const previous = $('stats-prev');
    const next = $('stats-next');
    if (tbody) tbody.innerHTML = '<tr><td colspan="7">Memuat statistik...</td></tr>';

    try {
      const statsRes = await fetch(API_BASE + '/stats/me?limit=' + statsLimit + '&offset=' + offset, { headers: authHeaders });
      const payload = await statsRes.json();
      if (!statsRes.ok) throw new Error(payload.error || 'Gagal memuat statistik');
      const rows = Array.isArray(payload.rows) ? payload.rows : [];
      statsOffset = payload.offset || 0;

      if (tbody) {
        tbody.innerHTML = '';
        if (!rows.length && payload.total === 0) {
          tbody.innerHTML = '<tr><td colspan="7" style="color:var(--muted)">Belum ada data statistik.</td></tr>';
        } else if (!rows.length) {
          tbody.innerHTML = '<tr><td colspan="7">Tidak ada data pada halaman ini.</td></tr>';
        } else {
          rows.forEach(s => {
            const tr = document.createElement('tr');
            tr.innerHTML = `<td>${escapeHtml(s.match_date)}</td><td>${escapeHtml(s.opponent)}</td><td>${s.result === 'menang' ? 'Menang' : 'Kalah'}</td><td>${s.goals}</td><td>${s.assists}</td><td>${s.passes}</td><td>${Number(s.rating).toFixed(1)}</td>`;
            tbody.appendChild(tr);
          });
        }
      }

      if (status) status.textContent = payload.total
        ? 'Menampilkan ' + (statsOffset + 1) + '–' + (statsOffset + rows.length) + ' dari ' + payload.total + ' pertandingan'
        : 'Belum ada riwayat pertandingan';
      if (previous) previous.disabled = statsOffset <= 0;
      if (next) next.disabled = !payload.has_more;
      if (typeof renderRatingChart === 'function') await renderRatingChart(rows);
    } catch (error) {
      if (tbody) tbody.innerHTML = '<tr><td colspan="7">Gagal memuat statistik.</td></tr>';
      if (status) status.textContent = 'Riwayat statistik gagal dimuat.';
      if (previous) previous.disabled = true;
      if (next) next.disabled = true;
      console.error('Gagal memuat riwayat statistik:', error);
    }
  };

  $('stats-prev')?.addEventListener('click', () => loadStatsPage(Math.max(0, statsOffset - statsLimit)));
  $('stats-next')?.addEventListener('click', () => loadStatsPage(statsOffset + statsLimit));
  await loadStatsPage(0);
};

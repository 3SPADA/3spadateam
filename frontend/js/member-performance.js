let ratingChartInstance = null;

async function renderRatingChart(stats) {
  const canvas = document.getElementById('rating-chart');
  if (!canvas) return;
  const parent = canvas.parentElement;
  const emptyNote = parent?.querySelector('.rating-chart-empty');
  if (emptyNote) emptyNote.remove();
  if (ratingChartInstance) {
    ratingChartInstance.destroy();
    ratingChartInstance = null;
  }

  if (!stats.length) {
    canvas.style.display = 'none';
    const note = document.createElement('p');
    note.className = 'rating-chart-empty';
    note.style.cssText = 'color:var(--muted); font-size:14px;';
    note.textContent = 'Belum ada data statistik untuk ditampilkan.';
    parent?.appendChild(note);
    return;
  }

  try {
    if (typeof window.load3spadaChart === 'function') await window.load3spadaChart();
  } catch (error) {
    canvas.style.display = 'none';
    console.warn('Grafik rating tidak dapat dimuat:', error);
    return;
  }
  if (typeof Chart === 'undefined') return;

  canvas.style.display = '';
  // stats datang urutan terbaru dulu (DESC) — dibalik biar grafik jalan dari kiri (lama) ke kanan (baru)
  const chronological = [...stats].reverse();
  const labels = chronological.map(s => s.match_date + ' vs ' + s.opponent);
  const ratings = chronological.map(s => Number(s.rating));

  ratingChartInstance = new Chart(canvas.getContext('2d'), {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Rating',
        data: ratings,
        borderColor: '#ff2e4d',
        backgroundColor: 'rgba(255,46,77,0.15)',
        tension: 0.25,
        fill: true,
        pointBackgroundColor: '#ff2e4d',
        pointRadius: 4
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: {
        y: { min: 0, max: 10, ticks: { color: '#9a9aa4' }, grid: { color: '#2a2a31' } },
        x: { ticks: { color: '#9a9aa4' }, grid: { display: false } }
      }
    }
  });
}

async function loadPerformanceReport(authHeaders) {
  const overallEl = document.getElementById('rep-overall');
  if (!overallEl) return;
  try {
    const res = await fetch(API_BASE + '/reports/me', { headers: authHeaders });
    const r = await res.json();
    if (!res.ok) throw new Error(r.error || 'Gagal memuat laporan');

    document.getElementById('rep-overall').textContent = r.overall_score !== null ? r.overall_score : '-';
    document.getElementById('rep-avg-rating').textContent = r.total_matches > 0 ? r.avg_rating : '-';
    document.getElementById('rep-matches').textContent = r.total_matches;
    document.getElementById('rep-attendance').textContent = r.attendance_rate !== null ? r.attendance_rate + '%' : '-';
    document.getElementById('rep-wl').textContent = r.wins + '-' + r.losses;
    document.getElementById('rep-goals').textContent = r.total_goals;
    document.getElementById('rep-assists').textContent = r.total_assists;
    document.getElementById('rep-passes').textContent = r.total_passes;
  } catch (err) {
    console.error('Gagal memuat laporan performa:', err);
  }
}

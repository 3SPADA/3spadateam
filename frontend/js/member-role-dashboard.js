async function loadRoleDashboard(me, authHeaders) {
  const panel = document.getElementById('role-dashboard');
  if (!panel) return;
  const isAdmin = me.role === 'admin';
  const isManager = me.role === 'staff' && me.staff_level === 'manager';
  const isStaff = me.role === 'staff' && !isManager;
  const isPlayer = me.role === 'player';
  if (!isAdmin && !isManager && !isStaff) return;

  panel.style.display = 'block';
  const title = document.getElementById('role-dashboard-title');
  const kicker = document.getElementById('role-dashboard-kicker');
  const kpis = document.getElementById('role-kpi-grid');
  const charts = document.getElementById('role-chart-grid');
  const note = document.getElementById('staff-dashboard-note');
  const setKpis = items => { kpis.innerHTML = items.map(([value,label]) => `<div class="stat"><div class="num">${value}</div><div class="lbl">${label}</div></div>`).join(''); };
  const makeChart = (id, type, labels, datasets, max) => {
    const canvas = document.getElementById(id);
    if (!canvas || typeof Chart === 'undefined' || !labels.length) return false;
    new Chart(canvas.getContext('2d'), {
      type, data: { labels, datasets: datasets.map((d,i) => ({ ...d, borderColor:d.borderColor || (i ? '#85858f' : '#ff2e4d'), backgroundColor:d.backgroundColor || (i ? 'rgba(133,133,143,.45)' : 'rgba(255,46,77,.55)'), borderWidth:2, borderRadius:type === 'bar' ? 5 : 0, tension:.3, fill:type === 'line' })) },
      options: { responsive:true, maintainAspectRatio:true, plugins:{ legend:{ labels:{ color:'#c8c8d0' } } }, scales:{ x:{ ticks:{color:'#9a9aa4'}, grid:{display:false} }, y:{ beginAtZero:true, ticks:{color:'#9a9aa4'}, grid:{color:'#2a2a31'}, ...(max ? {max} : {}) } } }
    });
    return true;
  };

  if (isStaff) {
    kicker.textContent = 'OPERASIONAL STAFF';
    title.textContent = 'Pusat Tugas Staff';
    charts.style.display = 'none';
    setKpis([['Input Statistik','Tugas utama'],['Manager/Admin','Akses laporan tim'],['Admin','Penghapusan data']]);
    note.style.display = 'block';
    note.textContent = 'Fokus kerja: input statistik pertandingan secara akurat dan tepat waktu. Staff biasa tidak memiliki akses ke laporan seluruh tim atau pengeditan/penghapusan data. Gunakan menu Input Statistik untuk mencatat pertandingan.';
    return;
  }

  if (isManager || isAdmin) {
    if (typeof window.load3spadaChart === 'function') {
      try { await window.load3spadaChart(); }
      catch (chartError) { console.warn('Chart.js tidak tersedia:', chartError); }
    }
    kicker.textContent = isAdmin ? 'ORGANIZATION OVERVIEW' : 'TEAM MANAGEMENT';
    title.textContent = isAdmin ? 'Ringkasan Organisasi' : 'Monitoring Performa Tim';
    try {
      const summaryRes = await fetch(API_BASE + '/reports/summary', { headers:authHeaders });
      const summary = await summaryRes.json();
      if (!summaryRes.ok) throw new Error(summary.error || 'Ringkasan tim gagal dimuat');
      const avgRating = summary.average_player_rating == null ? '-' : Number(summary.average_player_rating).toFixed(1);
      const wins = Number(summary.wins || 0);
      const losses = Number(summary.losses || 0);
      setKpis([
        [String(summary.player_count || 0),'Pemain & anggota'],
        [String(summary.total_matches || 0),'Catatan pertandingan'],
        [avgRating,'Rata-rata rating'],
        [String(wins+' - '+losses),'Menang - Kalah'],
        [String(summary.total_goals || 0),'Total goal']
      ]);
      const sorted = Array.isArray(summary.top_players) ? summary.top_players : [];
      const names = sorted.map(r=>r.ign || r.full_name);
      const ratingOk = makeChart('role-chart-one','bar',names,[{label:'Rata-rata Rating',data:sorted.map(r=>Number(r.avg_rating||0))}],10);
      if (!ratingOk) document.getElementById('role-chart-one').style.display='none';
      document.getElementById('role-chart-one-title').textContent='Rata-rata Rating Pemain (Top 8)';
      const resultLabels=['Menang','Kalah'];
      const resultOk = makeChart('role-chart-two','doughnut',resultLabels,[{label:'Hasil',data:[wins,losses],backgroundColor:['#ff2e4d','#85858f'],borderColor:['#ff2e4d','#85858f']}]);
      if (!resultOk) document.getElementById('role-chart-two').style.display='none';
      document.getElementById('role-chart-two-title').textContent='Komposisi Hasil Pertandingan';
      if (!Number(summary.player_count || 0)) note.textContent='Belum ada data pemain. Grafik akan terisi setelah data performa tersedia.';
    } catch (err) {
      console.error('Dashboard role gagal dimuat:',err);
      setKpis([['Data belum tersedia','Periksa koneksi API']]);
      note.style.display='block';
      note.textContent='Ringkasan tim belum dapat dimuat. Silakan muat ulang halaman atau hubungi Admin jika masalah berlanjut.';
    }
  }
}

// ---------- DASHBOARD / MEMBER PAGES ----------
const dashRoot = document.getElementById('dashboard-root');
if (dashRoot) {
  (async () => {
    const token = getToken();
    if (!token) { window.location.href = '../login/'; return; }
    const authHeaders = { 'Authorization': 'Bearer ' + token };
    const $ = id => document.getElementById(id);
    let attendanceRowsCache = [];
    try {
      const meRes = await fetch(API_BASE + '/me', { headers: authHeaders });
      if (meRes.status === 401) { clearToken(); window.location.href = '../login/'; return; }
      const me = await meRes.json();
      if ($('dash-name')) $('dash-name').textContent = me.full_name || me.username || 'Player';
      if ($('welcome-name')) $('welcome-name').textContent = me.full_name || me.username;
      const avatar = document.querySelector('.welcome-avatar');
      if (avatar) {
        if (me.photo_url) { const img=document.createElement('img'); img.src=me.photo_url; img.alt='Foto profil'; avatar.replaceChildren(img); }
        else avatar.textContent=(me.full_name||me.username||'3S').trim().split(/\s+/).map(x=>x[0]).slice(0,2).join('').toUpperCase();
      }
      const welcome = $('dashboard-welcome');
      if (welcome && me.banner_url) { const bannerUrl = String(me.banner_url).replace(/["\\\\]/g, ''); welcome.style.backgroundImage = 'linear-gradient(110deg,rgba(12,12,18,.78),rgba(12,12,18,.42)),url("' + bannerUrl + '")'; welcome.style.backgroundSize = 'cover'; welcome.style.backgroundPosition = 'center'; welcome.style.backgroundRepeat = 'no-repeat'; }
      if ($('dash-role')) $('dash-role').textContent=(me.game_role||'-')+' · '+String(me.role||'player').toUpperCase();
      const isStaff = me.role === 'staff' || me.role === 'admin';
      const isManager = me.role === 'admin' || (me.role === 'staff' && me.staff_level === 'manager');
      if (isStaff) ['link-staff-stats','side-stats','card-stats'].forEach(id=>{const el=$(id);if(el)el.style.display=id.startsWith('card-')?'flex':'inline-flex';});
      if (isManager) ['side-announcements','card-announcements','side-reports','card-reports','link-reports','link-announcements'].forEach(id=>{const el=$(id);if(el)el.style.display=id.startsWith('card-')||id.startsWith('side-')?'flex':'inline-flex';});
      if (me.role === 'admin') { if ($('link-admin-panel')) $('link-admin-panel').style.display='inline-flex'; if ($('side-admin')) $('side-admin').style.display='flex'; }

      if ($('announcements-list') && typeof loadAnnouncements === 'function') await loadAnnouncements(authHeaders);
      if ($('attendance-date')) $('attendance-date').textContent = attendanceTodayDate();
      if ($('btn-hadir') && window.SamuraiStrike) {
        await window.SamuraiStrike.hubungkan({
          muat: async () => {
            attendanceRowsCache = await fetchAttendanceRows(authHeaders);
            const todayRow = attendanceStatusToday(attendanceRowsCache);
            return { strike: attendanceStreak(attendanceRowsCache), sudahAbsen: !!todayRow, statusHariIni: todayRow?.status || '' };
          },
          absen: async () => {
            const date = attendanceTodayDate();
            const res = await fetch(API_BASE + '/attendance', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', ...authHeaders },
              body: JSON.stringify({ session_date: date, status: 'hadir' })
            });
            const data = await res.json();
            if (!res.ok) {
              if (res.status === 409 && data.existing_status) {
                const currentRows = await fetchAttendanceRows(authHeaders).catch(() => null);
                if (currentRows) {
                  attendanceRowsCache = currentRows;
                  const currentStatus = attendanceStatusToday(currentRows)?.status || data.existing_status;
                  updateAttendanceStrike(currentRows, false);
                  renderAttendanceCalendar(currentRows);
                  setAttendanceActionState(currentStatus);
                  if (window.SamuraiStrike) window.SamuraiStrike.atur({
                    strike: attendanceStreak(currentRows), sudahAbsen: true, statusHariIni: currentStatus
                  });
                } else setAttendanceActionState(data.existing_status);
              }
              const error = new Error(data.error || 'Gagal absen');
              error.status = res.status;
              throw error;
            }
            showMsg($('attendance-msg'), 'Absen tercatat: HADIR', 'success');
            setAttendanceActionState('hadir');
            // Optimistic update: mulai animasi setelah POST sukses tanpa menunggu GET riwayat kedua.
            attendanceRowsCache = [
              { session_date: date, status: 'hadir' },
              ...attendanceRowsCache.filter(row => String(row.session_date).slice(0,10) !== date)
            ];
            const strike = attendanceStreak(attendanceRowsCache);
            updateAttendanceStrike(attendanceRowsCache, false);
            renderAttendanceCalendar(attendanceRowsCache);
            loadAttendanceHistory(authHeaders, false); // sinkronisasi server berjalan di belakang layar
            return { strike };
          }
        });
      } else if ($('btn-hadir')) {
        $('btn-hadir').addEventListener('click',()=>submitAttendance('hadir',attendanceTodayDate(),authHeaders));
      }
      if ($('btn-izin')) $('btn-izin').addEventListener('click',()=>submitAttendance('izin',attendanceTodayDate(),authHeaders));
      if ($('attendance-calendar')) {
        if (window.SamuraiStrike) {
          updateAttendanceStrike(attendanceRowsCache, false);
          renderAttendanceCalendar(attendanceRowsCache);
        } else {
          await loadAttendanceHistory(authHeaders, true);
        }
      }
      if ($('rep-overall') && typeof loadPerformanceReport === 'function') await loadPerformanceReport(authHeaders);
      if ($('role-dashboard') && typeof loadRoleDashboard === 'function') await loadRoleDashboard(me,authHeaders);
      if ($('stats-body') || $('rating-chart')) {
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
            if (typeof renderRatingChart === 'function') renderRatingChart(rows);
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
      }
    } catch(err) { console.error('Gagal memuat halaman member:',err); }
  })();
  document.getElementById('sidebar-logout')?.addEventListener('click',()=>{clearToken();window.location.href='../login/';});
  document.getElementById('btn-logout')?.addEventListener('click',()=>{clearToken();window.location.href='../login/';});
}


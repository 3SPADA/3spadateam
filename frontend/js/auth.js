// API_BASE sekarang didefinisikan di js/config.js (dimuat sebelum file ini)

function saveToken(token){ localStorage.setItem('3spada_token', token); }
function getToken(){ return localStorage.getItem('3spada_token'); }
function clearToken(){ localStorage.removeItem('3spada_token'); }

// Dipanggil di halaman login/register: kalau di tab/browser ini ternyata
// sudah ada sesi login yang masih aktif, langsung lempar ke dashboard
// tanpa perlu isi form lagi. Kalau token ternyata sudah kedaluwarsa/tidak
// valid, dibersihkan diam-diam dan form login tetap tampil seperti biasa.
async function redirectIfAlreadyLoggedIn() {
  const token = getToken();
  if (!token) return;
  try {
    const res = await fetch(API_BASE + '/me', { headers: { 'Authorization': 'Bearer ' + token } });
    if (res.ok) {
      window.location.href = '../dashboard/';
    } else {
      clearToken();
    }
  } catch (err) {
    // Gagal cek (misalnya lagi offline) — biarkan saja, tampilkan form seperti biasa
  }
}

function showMsg(el, text, type){
  el.textContent = text;
  el.className = 'form-msg ' + (type || '');
}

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

// ---------- LOGIN ----------
const loginForm = document.getElementById('login-form');
if (loginForm) {
  redirectIfAlreadyLoggedIn();

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = document.getElementById('login-msg');
    const body = {
      username: document.getElementById('login-username').value.trim(),
      password: document.getElementById('login-password').value
    };
    try {
      const res = await fetch(API_BASE + '/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login gagal');
      saveToken(data.token);
      showMsg(msg, 'Berhasil masuk! Mengalihkan...', 'success');
      setTimeout(() => { window.location.href = '../dashboard/'; }, 800);
    } catch (err) {
      showMsg(msg, err.message, 'error');
    }
  });
}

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
        else avatar.textContent=(me.full_name||me.username||'3S').trim().split(/\\s+/).map(x=>x[0]).slice(0,2).join('').toUpperCase();
      }
      const welcome = $('dashboard-welcome');
      if (welcome && me.banner_url) { const bannerUrl = String(me.banner_url).replace(/["\\\\]/g, ''); welcome.style.backgroundImage = 'linear-gradient(110deg,rgba(12,12,18,.78),rgba(12,12,18,.42)),url("' + bannerUrl + '")'; welcome.style.backgroundSize = 'cover'; welcome.style.backgroundPosition = 'center'; welcome.style.backgroundRepeat = 'no-repeat'; }
      if ($('dash-role')) $('dash-role').textContent=(me.game_role||'-')+' · '+String(me.role||'player').toUpperCase();
      _currentRole = me.role;
      const isStaff = me.role === 'staff' || me.role === 'admin';
      const isManager = me.role === 'admin' || (me.role === 'staff' && me.staff_level === 'manager');
      if (isStaff) ['link-staff-stats','side-stats','card-stats'].forEach(id=>{const el=$(id);if(el)el.style.display=id.startsWith('card-')?'flex':'inline-flex';});
      if (isManager) ['side-announcements','card-announcements','side-reports','card-reports','link-reports','link-announcements'].forEach(id=>{const el=$(id);if(el)el.style.display=id.startsWith('card-')||id.startsWith('side-')?'flex':'inline-flex';});
      if (me.role === 'admin') { if ($('link-admin-panel')) $('link-admin-panel').style.display='inline-flex'; if ($('side-admin')) $('side-admin').style.display='flex'; }

      if ($('announcements-list')) await loadAnnouncements(authHeaders);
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
      if ($('rep-overall')) await loadPerformanceReport(authHeaders);
      if ($('role-dashboard')) await loadRoleDashboard(me,authHeaders);
      if ($('stats-body') || $('rating-chart')) {
        const statsRes=await fetch(API_BASE+'/stats/me',{headers:authHeaders});
        const stats=await statsRes.json();
        const tbody=$('stats-body');
        if (tbody) {
          tbody.innerHTML='';
          if (!statsRes.ok) tbody.innerHTML='<tr><td colspan="7">Gagal memuat statistik.</td></tr>';
          else if (!stats.length) tbody.innerHTML='<tr><td colspan="7" style="color:var(--muted)">Belum ada data statistik.</td></tr>';
          else stats.forEach(s=>{const tr=document.createElement('tr');tr.innerHTML=`<td>${escapeHtml(s.match_date)}</td><td>${escapeHtml(s.opponent)}</td><td>${s.result==='menang'?'Menang':'Kalah'}</td><td>${s.goals}</td><td>${s.assists}</td><td>${s.passes}</td><td>${Number(s.rating).toFixed(1)}</td>`;tbody.appendChild(tr);});
        }
        if (typeof renderRatingChart==='function') renderRatingChart(stats);
      }
    } catch(err) { console.error('Gagal memuat halaman member:',err); }
  })();
  document.getElementById('sidebar-logout')?.addEventListener('click',()=>{clearToken();window.location.href='../login/';});
  document.getElementById('btn-logout')?.addEventListener('click',()=>{clearToken();window.location.href='../login/';});
}

async function submitAttendance(status, date, authHeaders) {
  const msg = document.getElementById('attendance-msg');
  setAttendanceActionState('', status);
  try {
    const res = await fetch(API_BASE + '/attendance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ session_date: date, status })
    });
    const data = await res.json();
    if (!res.ok) {
      const error = new Error(data.error || 'Gagal absen');
      error.status = res.status;
      throw error;
    }
    const rows = await fetchAttendanceRows(authHeaders);
    updateAttendanceStrike(rows, false);
    renderAttendanceCalendar(rows);
    showMsg(msg, 'Absen tercatat: ' + status.toUpperCase(), 'success');
    setAttendanceActionState(status);
    if (window.SamuraiStrike) window.SamuraiStrike.atur({
      strike: attendanceStreak(rows), sudahAbsen: true, statusHariIni: status
    });
  } catch (err) {
    const rows = await fetchAttendanceRows(authHeaders).catch(() => null);
    if (rows) {
      updateAttendanceStrike(rows, false);
      renderAttendanceCalendar(rows);
      const currentStatus = attendanceStatusToday(rows)?.status || '';
      setAttendanceActionState(currentStatus);
      if (currentStatus && window.SamuraiStrike) window.SamuraiStrike.atur({
        strike: attendanceStreak(rows), sudahAbsen: true, statusHariIni: currentStatus
      });
    } else {
      setAttendanceActionState('');
    }
    showMsg(msg, err.message, 'error');
  }
}

function attendanceStreak(rows) {
  const sorted=[...(Array.isArray(rows)?rows:[])].sort((a,b)=>String(b.session_date).localeCompare(String(a.session_date)));
  let streak=0;
  for(const row of sorted){
    if(row.status==='izin') continue;
    if(row.status==='hadir'){streak++;continue;}
    if(row.status==='alpha') break;
  }
  return streak;
}
function attendanceTodayDate() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Pontianak', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.filter(part => part.type !== 'literal').map(part => [part.type, part.value]));
  return values.year + '-' + values.month + '-' + values.day;
}
function attendanceStatusToday(rows) {
  const today = attendanceTodayDate();
  return (Array.isArray(rows) ? rows : []).find(row => String(row.session_date).slice(0,10) === today) || null;
}
function attendanceRecordedToday(rows) {
  return !!attendanceStatusToday(rows);
}
function setAttendanceActionState(status = '', pending = '') {
  const hadir = document.getElementById('btn-hadir');
  const izin = document.getElementById('btn-izin');
  if (!hadir || !izin) return;
  const defaultHadir = '<span>01</span> SAYA HADIR';
  const defaultIzin = '<span>02</span> IZIN LATIHAN';
  if (pending) {
    hadir.disabled = true;
    izin.disabled = true;
    hadir.innerHTML = pending === 'hadir' ? '<span>01</span> MENYIMPAN...' : defaultHadir;
    izin.innerHTML = pending === 'izin' ? '<span>02</span> MENYIMPAN...' : defaultIzin;
    return;
  }
  const locked = status === 'hadir' || status === 'izin' || status === 'libur';
  hadir.disabled = locked;
  izin.disabled = locked;
  hadir.innerHTML = status === 'hadir' ? '<span>01</span> HADIR TERCATAT'
    : status === 'izin' ? '<span>01</span> SUDAH IZIN'
    : status === 'libur' ? '<span>01</span> LIBUR NASIONAL' : defaultHadir;
  izin.innerHTML = status === 'izin' ? '<span>02</span> IZIN TERCATAT'
    : status === 'hadir' ? '<span>02</span> SUDAH TERCATAT'
    : status === 'libur' ? '<span>02</span> TIDAK ADA LATIHAN' : defaultIzin;
}
async function fetchAttendanceRows(authHeaders) {
  const res=await fetch(API_BASE+'/attendance/me',{headers:authHeaders});
  const rows=await res.json();
  if(!res.ok) throw new Error(rows.error||'Gagal memuat riwayat absen');
  return Array.isArray(rows)?rows:[];
}
function updateAttendanceStrike(rows, syncEngine=true) {
  const countEl=document.getElementById('strike-count');
  if(!countEl)return;
  const streak=attendanceStreak(rows);
  const tiers=[
    {min:0,max:5,name:'JALUR PEMULA',rank:'ROOKIE',next:'RONIN'},
    {min:5,max:10,name:'RONIN DISCIPLINE',rank:'RONIN',next:'SAMURAI'},
    {min:10,max:20,name:'SAMURAI ELITE',rank:'SAMURAI',next:'COMMANDER'},
    {min:20,max:30,name:'COMMANDER LEGACY',rank:'COMMANDER',next:'SHOGUN'},
    {min:30,max:Infinity,name:'SHOGUN ASCENDANT',rank:'SHOGUN',next:'PUNCAK TERCAPAI'}
  ];
  const tierIndex=tiers.findIndex(t=>streak>=t.min&&streak<t.max);
  const tier=tiers[tierIndex]||tiers[0];
  const stage=document.getElementById('samurai-stage');
  const walker=document.getElementById('samurai-walker');
  const overallProgress=Math.min(100,(streak/30)*100);
  const tierProgress=tier.max===Infinity?100:Math.max(0,Math.min(100,((streak-tier.min)/(tier.max-tier.min))*100));
  countEl.textContent=streak;
  const title=document.getElementById('strike-title'),caption=document.getElementById('strike-caption');
  const rank=document.getElementById('samurai-rank'),progressLabel=document.getElementById('strike-progress-label');
  const nextLabel=document.getElementById('strike-next-label'),fill=document.getElementById('strike-fill');
  if(title)title.textContent=tier.name;
  if(caption)caption.textContent=streak===0?'Mulai dengan satu kehadiran. Setiap langkah membentuk seorang warrior.':streak>=30?'Kamu telah mencapai puncak disiplin. Pertahankan legendamu.':`Pertahankan streak untuk membuka tingkat ${tier.next}.`;
  if(rank)rank.textContent=tier.rank;
  if(stage)stage.className='samurai-stage stage-'+tierIndex;
  if(walker)walker.style.setProperty('--journey-left',(8+(overallProgress*.84))+'%');
  if(progressLabel)progressLabel.textContent=`${streak} / 30 STRIKE`;
  if(nextLabel)nextLabel.textContent=streak>=30?'MAX RANK':`MENUJU ${tier.next} · ${Math.round(tierProgress)}%`;
  if(fill)fill.style.width=overallProgress+'%';
  if(syncEngine&&window.SamuraiStrike&&!window.SamuraiStrike.sibuk()){
    const todayRow = attendanceStatusToday(rows);
    window.SamuraiStrike.atur({strike:streak,sudahAbsen:!!todayRow,statusHariIni:todayRow?.status || ''});
  }
}
let _threeSpadaCalendarCursor = null;

function renderAttendanceCalendar(rows) {
  const calendar = document.getElementById('attendance-calendar');
  if (!calendar) return;

  const now = new Date();
  if (!_threeSpadaCalendarCursor) {
    _threeSpadaCalendarCursor = new Date(now.getFullYear(), now.getMonth(), 1);
  }
  const year = _threeSpadaCalendarCursor.getFullYear();
  const month = _threeSpadaCalendarCursor.getMonth();
  const firstOffset = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayKey = attendanceTodayDate();
  const byDate = new Map();

  (Array.isArray(rows) ? rows : []).forEach(row => {
    const date = String(row.session_date || '').slice(0,10);
    const status = ['hadir','izin','alpha','libur'].includes(row.status) ? row.status : '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && status) {
      byDate.set(date, { status, note: String(row.note || '') });
    }
  });

  const holidayShortName = (name) => {
    const value = String(name || '').toLowerCase();
    if (value.includes('tahun baru masehi')) return 'TAHUN BARU';
    if (value.includes('isra mikraj')) return 'ISRA MIKRAJ';
    if (value.includes('imlek')) return 'IMLEK';
    if (value.includes('nyepi')) return 'NYEPI';
    if (value.includes('idulfitri')) return 'IDUL FITRI';
    if (value.includes('wafat yesus')) return 'WAFAT YESUS';
    if (value.includes('paskah') || value.includes('kebangkitan yesus')) return 'PASKAH';
    if (value.includes('hari buruh')) return 'HARI BURUH';
    if (value.includes('kenaikan yesus')) return 'KENAIKAN YESUS';
    if (value.includes('iduladha')) return 'IDUL ADHA';
    if (value.includes('waisak')) return 'WAISAK';
    if (value.includes('pancasila')) return 'PANCASILA';
    if (value.includes('muharam')) return '1 MUHARAM';
    if (value.includes('kemerdekaan')) return 'KEMERDEKAAN RI';
    if (value.includes('maulid nabi')) return 'MAULID NABI';
    if (value.includes('natal')) return 'NATAL';
    return String(name || 'LIBUR NASIONAL').toLocaleUpperCase('id-ID');
  };

  const counts = {hadir:0, izin:0, alpha:0, libur:0};
  const monthKey = year + '-' + String(month+1).padStart(2,'0') + '-';
  for (const [date,entry] of byDate.entries()) {
    if (date.startsWith(monthKey)) counts[entry.status]++;
  }
  const monthTitle = new Date(year,month,1).toLocaleDateString('id-ID',{month:'long',year:'numeric'});
  const leading = Array.from({length:firstOffset},()=>'<div class="attendance-calendar-day is-empty" aria-hidden="true"></div>');
  const dayCells = [];
  const labels = {hadir:'HADIR',izin:'IZIN',alpha:'ALPHA'};
  for (let day=1; day<=daysInMonth; day++) {
    const dateKey = monthKey + String(day).padStart(2,'0');
    const entry = byDate.get(dateKey);
    const status = entry?.status || '';
    const todayClass = dateKey === todayKey ? ' is-today' : '';
    const statusClass = status ? ' status-' + status : '';
    const holidayName = status === 'libur' ? (entry.note || 'Hari libur nasional') : '';
    const mark = status === 'libur' ? holidayShortName(holidayName) : (status ? labels[status] : '&nbsp;');
    const aria = status === 'libur'
      ? day + ' ' + holidayName
      : (status ? day + ' ' + labels[status].toLowerCase() : String(day));
    const title = status === 'libur' ? ` title="${escapeHtml(holidayName)}"` : '';
    dayCells.push(`<div class="attendance-calendar-day${statusClass}${todayClass}" aria-label="${escapeHtml(aria)}"${title}><span class="attendance-day-number">${day}</span><span class="attendance-day-mark">${escapeHtml(mark)}</span></div>`);
  }
  const futureMonth = year > now.getFullYear() || (year === now.getFullYear() && month >= now.getMonth());
  const emptyNote = (Array.isArray(rows) && rows.length === 0)
    ? '<p class="attendance-calendar-empty">Belum ada riwayat. Catatan kehadiranmu akan muncul di kalender ini.</p>'
    : '';
  calendar.innerHTML = `
    <div class="attendance-calendar-toolbar">
      <div>
        <span class="attendance-kicker">MONTHLY TRAINING LOG</span>
        <h3>${monthTitle}</h3>
        <p class="attendance-calendar-summary">${counts.hadir} hadir · ${counts.izin} izin · ${counts.alpha} alpha · ${counts.libur} libur</p>
      </div>
      <div class="attendance-calendar-nav" aria-label="Navigasi bulan">
        <button type="button" data-calendar-step="-1" aria-label="Bulan sebelumnya">‹</button>
        <button type="button" data-calendar-step="1" aria-label="Bulan berikutnya" ${futureMonth ? 'disabled' : ''}>›</button>
      </div>
    </div>
    <div class="attendance-calendar-weekdays" aria-hidden="true"><span>SEN</span><span>SEL</span><span>RAB</span><span>KAM</span><span>JUM</span><span>SAB</span><span>MIN</span></div>
    <div class="attendance-calendar-grid">${leading.join('')}${dayCells.join('')}</div>
    <div class="attendance-calendar-legend"><span><i class="legend-hadir"></i>Hadir</span><span><i class="legend-izin"></i>Izin</span><span><i class="legend-alpha"></i>Alpha</span><span><i class="legend-libur"></i>Libur nasional</span></div>
    ${emptyNote}`;

  calendar.querySelectorAll('[data-calendar-step]').forEach(button => {
    button.addEventListener('click', () => {
      const step = Number(button.getAttribute('data-calendar-step'));
      _threeSpadaCalendarCursor = new Date(year,month+step,1);
      renderAttendanceCalendar(rows);
    });
  });
}

async function loadAttendanceHistory(authHeaders, syncEngine=true) {
  const calendar = document.getElementById('attendance-calendar');
  if (!calendar) return null;
  try {
    const rows = await fetchAttendanceRows(authHeaders);
    updateAttendanceStrike(rows, syncEngine);
    setAttendanceActionState(attendanceStatusToday(rows)?.status || '');
    renderAttendanceCalendar(rows);
    return rows;
  } catch (err) {
    calendar.innerHTML = '<div class="attendance-calendar-empty">Gagal memuat riwayat kehadiran.</div>';
    return null;
  }
}

let _currentRole = '';
let _currentPhotoUrl = null;
let _currentPhotoFile = null;
let _currentBannerFile = null;
let _profilePhotoCropper = null;
let _profilePhotoCropObjectUrl = null;
let _profilePhotoCropAuthHeaders = null;
let _profilePhotoCropOutputType = 'image/jpeg';

// Batas ukuran file mentah sebelum dikonversi ke base64 (base64 bikin ukurannya
// bengkak ~33%, jadi 1MB file asli jadi ~1.35MB pas dikirim ke server).
const MAX_PHOTO_SIZE = 2 * 1024 * 1024;

function handlePhotoFileChange(input) {
  const file = input.files[0], msg = document.getElementById('profile-photo-msg');
  if (!file) return;
  if (!['image/jpeg','image/png','image/webp'].includes(file.type)) { showMsg(msg, 'Pilih file JPG, PNG, atau WebP.', 'error'); input.value = ''; return; }
  if (file.size > MAX_PHOTO_SIZE) { showMsg(msg, 'Ukuran gambar maksimal 2 MB.', 'error'); input.value = ''; return; }
  _currentPhotoFile = file;
  const preview = document.getElementById('profile-photo-preview');
  if (preview) { preview.src = URL.createObjectURL(file); preview.style.display = 'block'; }
  showMsg(msg, 'Foto siap diunggah saat kamu menyimpan profil.', 'success');
}
function handleBannerFileChange(input) {
  const file = input.files[0], msg = document.getElementById('profile-banner-msg');
  if (!file) return;
  if (!['image/jpeg','image/png','image/webp'].includes(file.type)) { showMsg(msg, 'Pilih file JPG, PNG, atau WebP.', 'error'); input.value = ''; return; }
  if (file.size > MAX_PHOTO_SIZE) { showMsg(msg, 'Ukuran gambar maksimal 2 MB.', 'error'); input.value = ''; return; }
  _currentBannerFile = file;
  const preview = document.getElementById('profile-banner-preview');
  if (preview) { preview.src = URL.createObjectURL(file); preview.style.display = 'block'; }
  showMsg(msg, 'Banner siap diunggah saat kamu menyimpan profil.', 'success');
}
async function uploadProfileMedia(file, endpoint, authHeaders) {
  const form = new FormData(); form.append('file', file, file.name);
  const res = await fetch(API_BASE + endpoint, { method: 'POST', headers: authHeaders, body: form });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Gagal mengunggah gambar');
  return data.url;
}

function closeProfilePhotoCrop() {
  const modal = document.getElementById('profile-photo-crop-modal');
  if (_profilePhotoCropper) { _profilePhotoCropper.destroy(); _profilePhotoCropper = null; }
  if (_profilePhotoCropObjectUrl) { URL.revokeObjectURL(_profilePhotoCropObjectUrl); _profilePhotoCropObjectUrl = null; }
  if (modal) { modal.classList.remove('is-open'); modal.setAttribute('aria-hidden','true'); }
  document.body.classList.remove('profile-modal-open');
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
  modal.classList.add('is-open'); modal.setAttribute('aria-hidden','false');
  document.body.classList.add('profile-modal-open');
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
document.getElementById('profile-photo-crop-modal')?.addEventListener('click', e => { if (e.target.id === 'profile-photo-crop-modal') closeProfilePhotoCrop(); });
document.getElementById('profile-photo-zoom-in')?.addEventListener('click', () => _profilePhotoCropper?.zoom(0.1));
document.getElementById('profile-photo-zoom-out')?.addEventListener('click', () => _profilePhotoCropper?.zoom(-0.1));
document.getElementById('profile-photo-crop-reset')?.addEventListener('click', () => _profilePhotoCropper?.reset());
document.getElementById('profile-photo-crop-save')?.addEventListener('click', async () => {
  if (!_profilePhotoCropper || !_profilePhotoCropAuthHeaders) return;
  const button = document.getElementById('profile-photo-crop-save');
  const message = document.getElementById('profile-photo-crop-msg');
  button.disabled = true; button.textContent = 'Mengunggah...';
  try {
    const sourceType = _profilePhotoCropOutputType;
    const canvas = _profilePhotoCropper.getCroppedCanvas({ width: 800, height: 1000, imageSmoothingEnabled: true, imageSmoothingQuality: 'high' });
    const blob = await new Promise((resolve,reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('Gagal memproses hasil crop')), sourceType === 'image/png' ? 'image/png' : 'image/jpeg', 0.9));
    if (blob.size > MAX_PHOTO_SIZE) throw new Error('Hasil crop lebih dari 2 MB. Kurangi detail atau pilih foto lain.');
    const ext = blob.type === 'image/png' ? 'png' : 'jpg';
    const croppedFile = new File([blob], 'profile-crop.' + ext, { type: blob.type });
    const url = await uploadProfileMedia(croppedFile, '/me/profile-photo', _profilePhotoCropAuthHeaders);
    _currentPhotoUrl = url;
    const avatar = document.getElementById('identity-avatar');
    if (avatar) { const img=document.createElement('img'); img.src=url; img.alt='Foto profil'; avatar.replaceChildren(img); }
    if (message) { message.textContent = 'Foto profil berhasil diperbarui.'; message.className = 'form-msg success'; }
    closeProfilePhotoCrop();
  } catch (error) {
    if (message) { message.textContent = error.message || 'Gagal mengunggah foto.'; message.className = 'form-msg error'; }
  } finally {
    button.disabled = false; button.textContent = 'Gunakan Foto';
  }
});

async function handleProfileSubmit(e, authHeaders) {
  e.preventDefault();
  const msg = document.getElementById('profile-form-msg');
  const roleRadio = document.querySelector('input[name="profile-role"]:checked');
  const rankRadio = document.querySelector('input[name="profile-rank"]:checked');
  const usia = document.getElementById('profile-usia').value;
  const saveButton = profileForm.querySelector('button[type="submit"]');
  if (saveButton) { saveButton.disabled = true; saveButton.textContent = 'Menyimpan...'; }
  try {
    if (_currentPhotoFile) {
      _currentPhotoUrl = await uploadProfileMedia(_currentPhotoFile, '/me/profile-photo', authHeaders);
      _currentPhotoFile = null;
      const avatar = document.getElementById('identity-avatar');
      if (avatar) avatar.innerHTML = '<img src="' + _currentPhotoUrl + '" alt="Foto profil">';
    }
    if (_currentBannerFile) {
      const bannerUrl = await uploadProfileMedia(_currentBannerFile, '/me/profile-banner', authHeaders);
      _currentBannerUrl = bannerUrl;
      _currentBannerFile = null;
      const bannerPreview = document.getElementById('profile-banner-preview');
      if (bannerPreview) { bannerPreview.src = bannerUrl; bannerPreview.style.display = 'block'; }
    }
    const body = {
      full_name: document.getElementById('profile-name').value.trim(),
      ign: document.getElementById('profile-ign').value.trim(),
      game_role: roleRadio ? roleRadio.value : '',
      rank: rankRadio ? rankRadio.value : '',
      age: usia ? Number(usia) : null,
      bio: document.getElementById('profile-bio')?.value.trim() || ''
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
    setTimeout(() => setProfileEditModal(false), 650);
    const identityName = document.getElementById('identity-name');
    if (identityName) identityName.textContent = body.full_name;
    const identityBio = document.getElementById('identity-bio');
    if (identityBio) identityBio.textContent = body.bio || 'Belum ada bio. Tambahkan sedikit cerita tentang dirimu.';
    const identityIgn = document.getElementById('identity-username');
    if (identityIgn) identityIgn.textContent = '@' + (body.ign || '—');
    const dashName = document.getElementById('dash-name');
    if (dashName) dashName.textContent = body.full_name;
    const dashRole = document.getElementById('dash-role');
    if (dashRole) dashRole.textContent = (body.game_role || '-') + ' · ' + _currentRole.toUpperCase();
  } catch (err) { showMsg(msg, err.message, 'error'); }
  finally { if (saveButton) { saveButton.disabled = false; saveButton.textContent = 'Simpan Profil'; } }
}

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

function renderRatingChart(stats) {
  const canvas = document.getElementById('rating-chart');
  if (!canvas || typeof Chart === 'undefined') return;

  if (stats.length === 0) {
    canvas.style.display = 'none';
    const note = document.createElement('p');
    note.style.cssText = 'color:var(--muted); font-size:14px;';
    note.textContent = 'Belum ada data statistik untuk ditampilkan.';
    canvas.parentElement.appendChild(note);
    return;
  }

  // stats datang urutan terbaru dulu (DESC) — dibalik biar grafik jalan dari kiri (lama) ke kanan (baru)
  const chronological = [...stats].reverse();
  const labels = chronological.map(s => s.match_date + ' vs ' + s.opponent);
  const ratings = chronological.map(s => Number(s.rating));

  new Chart(canvas.getContext('2d'), {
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

async function loadAnnouncements(authHeaders) {
  const list = document.getElementById('announcements-list');
  if (!list) return;
  try {
    const res = await fetch(API_BASE + '/announcements', { headers: authHeaders });
    const rows = await res.json();
    if (!res.ok) throw new Error(rows.error || 'Gagal memuat pengumuman');

    if (rows.length === 0) {
      list.innerHTML = '<p style="color:var(--muted); font-size:14px; margin:0;">Belum ada pengumuman.</p>';
      return;
    }

    list.innerHTML = rows.map(a => `
      <div class="announcement-item${a.pinned ? ' pinned' : ''}">
        <div class="announcement-head">
          <div class="announcement-title">${escapeHtml(a.title)}</div>
          ${a.pinned ? '<span class="pin-badge">Disematkan</span>' : ''}
        </div>
        <p class="announcement-msg">${escapeHtml(a.message)}</p>
        <div class="announcement-meta">${escapeHtml(a.created_by_name || 'Staff')} &middot; ${escapeHtml(a.created_at)}</div>
      </div>
    `).join('');
  } catch (err) {
    list.innerHTML = '<p style="color:var(--loss); font-size:14px; margin:0;">Gagal memuat pengumuman.</p>';
  }
}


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
    kicker.textContent = isAdmin ? 'ORGANIZATION OVERVIEW' : 'TEAM MANAGEMENT';
    title.textContent = isAdmin ? 'Ringkasan Organisasi' : 'Monitoring Performa Tim';
    try {
      const [reportsRes, statsRes] = await Promise.all([
        fetch(API_BASE + '/reports/all', { headers:authHeaders }),
        fetch(API_BASE + '/stats/all', { headers:authHeaders })
      ]);
      const reports = await reportsRes.json();
      const stats = await statsRes.json();
      if (!reportsRes.ok) throw new Error(reports.error || 'Laporan tim gagal dimuat');
      if (!statsRes.ok) throw new Error(stats.error || 'Statistik tim gagal dimuat');
      const active = reports.filter(r => Number(r.total_matches) > 0);
      const avgRating = active.length ? (active.reduce((s,r)=>s+Number(r.avg_rating||0),0)/active.length).toFixed(1) : '-';
      const wins = reports.reduce((s,r)=>s+Number(r.wins||0),0);
      const losses = reports.reduce((s,r)=>s+Number(r.losses||0),0);
      const goals = reports.reduce((s,r)=>s+Number(r.total_goals||0),0);
      setKpis([[String(reports.length),'Pemain & anggota'],[String(stats.length),'Catatan pertandingan'],[avgRating,'Rata-rata rating'],[String(wins+' - '+losses),'Menang - Kalah'],[String(goals),'Total goal']]);
      const sorted = [...reports].filter(r=>Number(r.total_matches)>0).sort((a,b)=>Number(b.avg_rating)-Number(a.avg_rating)).slice(0,8);
      const names = sorted.map(r=>r.ign || r.full_name);
      const ratingOk = makeChart('role-chart-one','bar',names,[{label:'Rata-rata Rating',data:sorted.map(r=>Number(r.avg_rating||0))}],10);
      if (!ratingOk) document.getElementById('role-chart-one').style.display='none';
      document.getElementById('role-chart-one-title').textContent='Rata-rata Rating Pemain (Top 8)';
      const resultLabels=['Menang','Kalah'];
      const resultOk = makeChart('role-chart-two','doughnut',resultLabels,[{label:'Hasil',data:[wins,losses],backgroundColor:['#ff2e4d','#85858f'],borderColor:['#ff2e4d','#85858f']}]);
      if (!resultOk) document.getElementById('role-chart-two').style.display='none';
      document.getElementById('role-chart-two-title').textContent='Komposisi Hasil Pertandingan';
      if (!reports.length) note.textContent='Belum ada data pemain. Grafik akan terisi setelah data performa tersedia.';
    } catch (err) {
      console.error('Dashboard role gagal dimuat:',err);
      setKpis([['Data belum tersedia','Periksa koneksi API']]);
      note.style.display='block';
      note.textContent='Ringkasan tim belum dapat dimuat. Silakan muat ulang halaman atau hubungi Admin jika masalah berlanjut.';
    }
  }
}


// ---------- ACCOUNT PAGES: PROFILE & SECURITY ----------
const profileForm = document.getElementById('profile-form');
const passwordForm = document.getElementById('password-form');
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
if (profileForm || passwordForm) {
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
      if (profileForm) {
        document.getElementById('profile-name').value = me.full_name || '';
        document.getElementById('profile-ign').value = me.ign || '';
        document.getElementById('profile-usia').value = me.age || '';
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
          if (file.size > MAX_PHOTO_SIZE || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { alert('Gunakan JPG, PNG, atau WebP maksimal 2 MB.'); this.value=''; return; }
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
          } catch (err) { alert(err.message || 'Gagal mengunggah banner profil.'); }
          this.value = '';
        });
        if (me.game_role) { const el=document.querySelector(`input[name="profile-role"][value="${me.game_role}"]`); if(el) el.checked=true; }
        if (me.rank) { const el=document.querySelector(`input[name="profile-rank"][value="${me.rank}"]`); if(el) el.checked=true; }
        profileForm.addEventListener('submit', e => handleProfileSubmit(e, authHeaders));
      }
      if (passwordForm) passwordForm.addEventListener('submit', e => handlePasswordSubmit(e, authHeaders));
    } catch (err) {
      const msg = document.getElementById('account-page-msg');
      if (msg) showMsg(msg, err.message || 'Gagal memuat akun', 'error');
    }
  })();
}
document.getElementById('account-logout')?.addEventListener('click', () => { clearToken(); window.location.href = '../login/'; });

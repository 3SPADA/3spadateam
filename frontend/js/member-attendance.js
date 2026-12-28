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
  const tier=tiers.find(t=>streak>=t.min&&streak<t.max)||tiers[0];
  const overallProgress=Math.min(100,(streak/30)*100);
  const tierProgress=tier.max===Infinity?100:Math.max(0,Math.min(100,((streak-tier.min)/(tier.max-tier.min))*100));
  countEl.textContent=streak;
  const title=document.getElementById('strike-title'),caption=document.getElementById('strike-caption');
  const rank=document.getElementById('samurai-rank'),progressLabel=document.getElementById('strike-progress-label');
  const nextLabel=document.getElementById('strike-next-label'),fill=document.getElementById('strike-fill');
  if(title)title.textContent=tier.name;
  if(caption)caption.textContent=streak===0?'Mulai dengan satu kehadiran. Setiap langkah membentuk seorang warrior.':streak>=30?'Kamu telah mencapai puncak disiplin. Pertahankan legendamu.':`Pertahankan streak untuk membuka tingkat ${tier.next}.`;
  if(rank)rank.textContent=tier.rank;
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
    const mark = status === 'libur' ? holidayShortName(holidayName) : (status ? labels[status] : '\u00A0');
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

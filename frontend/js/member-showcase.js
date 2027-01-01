// Member Showcase: reads existing, authenticated APIs only. No member-editable official stats.
window.initMemberShowcase = async function(authHeaders, me) {
  const $ = id => document.getElementById(id);
  const setText = (id, value) => { const el=$(id); if(el) el.textContent=value; };
  const safeDate = value => {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? String(value) : new Intl.DateTimeFormat('id-ID',{dateStyle:'medium'}).format(date);
  };
  const api = async path => {
    const response=await fetch(API_BASE+path,{headers:authHeaders});
    const data=await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(data.error||'Gagal memuat data');
    return data;
  };
  const performanceTarget=$('showcase-performance');
  const rowsTarget=$('showcase-match-rows');
  const trainingTarget=$('showcase-training-list');
  try {
    const report=await api('/reports/me');
    const values=[
      [report.overall_score===null?'—':Number(report.overall_score).toFixed(1),'Skor dari catatan pertandingan dan absensi'],
      [report.total_matches?Number(report.avg_rating).toFixed(1):'—','Rata-rata rating resmi'],
      [String(report.total_matches||0),'Pertandingan tercatat'],
      [report.attendance_rate===null?'—':Number(report.attendance_rate).toFixed(1)+'%',String(report.attendance_hadir||0)+' dari '+String(report.attendance_total_sesi||0)+' sesi']
    ];
    performanceTarget.replaceChildren();
    values.forEach(([value,note],i)=>{
      const card=document.createElement('div');card.className='showcase-kpi';
      const labels=['SKOR KESELURUHAN','RATA-RATA RATING','PERTANDINGAN','KEHADIRAN'];
      const small=document.createElement('small');small.textContent=labels[i];
      const strong=document.createElement('strong');strong.textContent=value;
      const span=document.createElement('span');span.textContent=note;
      card.append(small,strong,span);performanceTarget.append(card);
    });
  } catch(error) {
    performanceTarget.textContent='Statistik belum dapat dimuat. Silakan coba kembali melalui halaman Performa Saya.';
  }
  try {
    const stats=await api('/stats/me?limit=5&offset=0');
    const rows=Array.isArray(stats.rows)?stats.rows:[];
    rowsTarget.replaceChildren();
    if(!rows.length){
      const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=4;td.textContent='Belum ada riwayat pertandingan resmi.';tr.append(td);rowsTarget.append(tr);
    } else rows.forEach(item=>{
      const tr=document.createElement('tr');
      [safeDate(item.match_date),item.opponent||'—',item.result==='menang'?'Menang':item.result==='kalah'?'Kalah':item.result||'—',Number(item.rating||0).toFixed(1)].forEach(value=>{const td=document.createElement('td');td.textContent=value;tr.append(td);});
      rowsTarget.append(tr);
    });
  } catch(error) {
    rowsTarget.replaceChildren();const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=4;td.textContent='Riwayat pertandingan belum dapat dimuat.';tr.append(td);rowsTarget.append(tr);
  }
  const canSchedules=me.role==='player'||me.role==='community'||me.role==='admin'||(me.role==='staff'&&me.staff_level==='manager');
  if(!canSchedules){trainingTarget.textContent='Fitur jadwal latihan tidak tersedia untuk role akun ini.';return;}
  try {
    const schedules=await api('/training/schedules');
    trainingTarget.replaceChildren();
    if(!Array.isArray(schedules)||!schedules.length){trainingTarget.textContent='Belum ada jadwal latihan. Kamu dapat membuat jadwal dari Dashboard.';return;}
    schedules.slice(0,5).forEach(item=>{
      const card=document.createElement('article');card.className='showcase-training-item';
      const title=document.createElement('strong');title.textContent=item.title||'Latihan';
      const date=document.createElement('span');
      const when=new Date(item.scheduled_at_utc);
      date.textContent=(Number.isNaN(when.getTime())?'Jadwal':new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:item.timezone||'Asia/Jakarta'}).format(when))+' · '+String(item.duration_minutes||0)+' menit';
      const status=document.createElement('small');status.textContent='Status: '+String(item.status||'scheduled');
      card.append(title,date,status);trainingTarget.append(card);
    });
  } catch(error) {
    trainingTarget.textContent='Jadwal latihan belum dapat dimuat. Kelola jadwal melalui Dashboard.';
  }
};

(function(){
 const root=document.getElementById('profile-arena'); if(!root)return;
 const $=id=>document.getElementById(id), token=localStorage.getItem('3spada_token');
 const headers={Authorization:'Bearer '+token};
 const fmt=v=>Number(v||0).toFixed(1);
 const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function empty(id,msg){$(id).innerHTML='<div class="arena-empty">'+safe(msg)+'</div>';}
 function recommendations(me,top,stats,report){
  const items=[];
  if(!stats.length){empty('arena-improvements','Belum ada statistik pertandingan. Rencana peningkatan akan muncul setelah coach mencatat pertandingan.');return;}
  if(report.attendance_rate!==null && report.attendance_rate<85)items.push(['Tingkatkan kehadiran latihan','Kehadiran '+fmt(report.attendance_rate)+'%. Target pribadi: minimal 85%.']);
  const own={goals:Number(report.total_goals||0),assists:Number(report.total_assists||0),passes:Number(report.total_passes||0),defense:stats.reduce((n,s)=>n+Number(s.defense||0),0)};
  if(top){
   const keys=me.game_role==='GK'||me.game_role==='CB'?['defense','passes','assists','goals']:['goals','assists','passes','defense'];
   const labels={goals:'Kontribusi gol',assists:'Kontribusi assist',passes:'Distribusi passing',defense:'Aksi defense'};
   for(const k of keys){const target=Number(top['total_'+k]||0);if(target>own[k])items.push([labels[k],'Top Arrancar mencatat '+target+'; kamu '+own[k]+'. Tingkatkan kontribusi ini secara bertahap.']);}
   if(Number(top.avg_rating)>Number(report.avg_rating))items.push(['Naikkan rating rata-rata','Rating kamu '+fmt(report.avg_rating)+'; benchmark Top Arrancar '+fmt(top.avg_rating)+'. Jaga konsistensi di setiap pertandingan.']);
  }
  if(!items.length)items.push(['Pertahankan performa','Belum ada gap pada indikator utama yang bisa dihitung. Jaga konsistensi rating dan kehadiran.']);
  $('arena-improvements').innerHTML=items.slice(0,4).map(x=>'<div class="arena-gap-item"><strong>'+safe(x[0])+'</strong><span>'+safe(x[1])+'</span></div>').join('');
 }
 function renderHistory(stats){
  const target=$('arena-match-history');if(!target)return;
  if(!stats.length){target.innerHTML='<div class="arena-empty">Belum ada riwayat pertandingan. Data akan muncul setelah coach/staff memasukkan statistik kamu.</div>';return;}
  target.innerHTML='<table class="arena-table"><thead><tr><th>Tanggal / Lawan</th><th>Hasil</th><th>Rating</th></tr></thead><tbody>'+stats.slice(0,8).map(s=>'<tr><td>'+safe(s.match_date)+'<br><span style="color:#999">'+safe(s.opponent||'—')+'</span></td><td>'+safe(s.result||'—')+'</td><td>'+fmt(s.rating)+'</td></tr>').join('')+'</tbody></table>';
 }
 const menuBtn=$('profile-menu-btn'), menu=$('profile-menu');
 if(menuBtn&&menu){menuBtn.addEventListener('click',()=>{const open=menu.classList.toggle('open');menuBtn.setAttribute('aria-expanded',String(open));});document.addEventListener('click',e=>{if(!e.target.closest('.profile-identity-actions')){menu.classList.remove('open');menuBtn.setAttribute('aria-expanded','false');}});}
 async function load(){
  if(!token){empty('arena-leaderboard','Login diperlukan untuk melihat statistik.');empty('arena-improvements','Login diperlukan untuk melihat rekomendasi.');return;}
  try{
   const [meR,statsR,repR]=await Promise.all(['/me','/stats/me','/reports/me'].map(p=>fetch(API_BASE+p,{headers})));
   const [me,stats,report]=await Promise.all([meR.json(),statsR.json(),repR.json()]);
   const topR=await fetch(API_BASE+'/leaderboard/top?role='+encodeURIComponent(me.game_role||''),{headers});
   const topData=topR.ok?await topR.json():[];
   const identityName=$('identity-name'), identityAvatar=$('identity-avatar');
   if(identityName) identityName.textContent=me.full_name||me.username||'Pemain 3SPADA';
   const identityBio=$('identity-bio'); if(identityBio) identityBio.textContent=me.bio||'Belum ada bio. Tambahkan sedikit cerita tentang dirimu.';
   if($('identity-username')) $('identity-username').textContent='@'+(me.username||'—');
   if($('identity-game-id')) $('identity-game-id').textContent='ID GAME #'+(me.in_game_player_id||'BELUM DIISI');
   if($('identity-division')) $('identity-division').textContent='DIVISI '+(me.division_name||'BELUM DITETAPKAN');
   if($('identity-position')) $('identity-position').textContent='POSISI '+(me.game_role||'BELUM DIATUR');
   if($('identity-rank')) $('identity-rank').textContent='RANK '+(me.rank||'UNRANKED');
   if(identityAvatar){if(me.photo_url){identityAvatar.innerHTML='<img src="'+safe(me.photo_url)+'" alt="Foto profil">';}else identityAvatar.textContent=(me.full_name||me.username||'3S').trim().slice(0,2).toUpperCase();}
   const identityCard=$('profile-identity'); if(identityCard && me.banner_url) identityCard.style.backgroundImage='url("'+String(me.banner_url).replace(/["\\]/g,'')+'")';
   if($('identity-username')) $('identity-username').textContent='@'+(me.ign||me.username||'—');
   if($('identity-rank')) $('identity-rank').textContent='RANK '+(me.rank||'UNRANKED');
   if($('identity-division')) $('identity-division').textContent='DIVISI '+(me.division_name||'BELUM DITETAPKAN');

   if(!meR.ok||!statsR.ok||!repR.ok)throw new Error('Data performa belum dapat dimuat.');
   $('arena-overall').textContent=report.overall_score==null?'—':fmt(report.overall_score);
   $('arena-rating').textContent=report.total_matches?fmt(report.avg_rating):'—';
   $('arena-matches').textContent=report.total_matches||0;$('arena-wins').textContent=report.wins||0;
   $('arena-attendance').textContent=report.attendance_rate==null?'—':fmt(report.attendance_rate)+'%';
   const chronological=[...stats].reverse();
   if(chronological.length){
    const values=chronological.map(s=>Number(s.rating||0)), first=values[0],last=values[values.length-1],delta=last-first;
    $('profile-trend-note').textContent=values.length<2?'Baru ada satu catatan pertandingan. Grafik akan berkembang seiring data baru.':(delta>0?'Naik ':delta<0?'Turun ':'Stabil ')+Math.abs(delta).toFixed(1)+' poin dari pertandingan pertama ke terbaru.';
    if(typeof window.load3spadaChart==='function'){try{await window.load3spadaChart();}catch(chartError){console.warn('Chart.js tidak tersedia:',chartError);}}
    if(window.Chart){new Chart($('profile-rating-chart').getContext('2d'),{type:'line',data:{labels:chronological.map(s=>s.match_date),datasets:[{data:values,borderColor:'#ff3155',backgroundColor:'rgba(255,49,85,.14)',fill:true,tension:.32,pointRadius:3}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{y:{min:0,max:10,ticks:{color:'#999'},grid:{color:'#303039'}},x:{ticks:{color:'#999',maxTicksLimit:6},grid:{display:false}}}}});}
    else $('profile-rating-chart').style.display='none';
   }else{$('profile-rating-chart').style.display='none';$('profile-trend-note').textContent='Belum ada data pertandingan untuk membentuk grafik.';}
   renderHistory(stats);
   // Monthly summary and attendance use only records returned by existing APIs.
   const attendanceBox=$('profile-schedule-content');
   try{
    const attendanceR=await fetch(API_BASE+'/attendance/me',{headers});
    const attendance=attendanceR.ok?await attendanceR.json():[];
    const now=new Date(), monthKey=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
    const monthStats=stats.filter(s=>String(s.match_date||'').slice(0,7)===monthKey);
    const monthAttendance=attendance.filter(a=>String(a.session_date||'').slice(0,7)===monthKey);
    const attended=monthAttendance.filter(a=>a.status==='hadir').length;
    const attendanceRate=monthAttendance.length?Math.round(attended/monthAttendance.length*100):null;
    const avg=monthStats.length?monthStats.reduce((n,s)=>n+Number(s.rating||0),0)/monthStats.length:null;
    const goals=monthStats.reduce((n,s)=>n+Number(s.goals||0),0);
    const assists=monthStats.reduce((n,s)=>n+Number(s.assists||0),0);
    $('profile-monthly-stats').innerHTML=(!monthStats.length&&!monthAttendance.length)?'<div class="profile-extra-empty">Belum cukup data untuk ringkasan bulan ini.</div>':'<div class="profile-extra-stats"><div class="profile-extra-stat"><small>Match</small><strong>'+monthStats.length+'</strong></div><div class="profile-extra-stat"><small>Avg Rating</small><strong>'+(avg===null?'—':fmt(avg))+'</strong></div><div class="profile-extra-stat"><small>Gol</small><strong>'+goals+'</strong></div><div class="profile-extra-stat"><small>Assist</small><strong>'+assists+'</strong></div><div class="profile-extra-stat"><small>Hadir</small><strong>'+attended+'</strong></div><div class="profile-extra-stat"><small>Kehadiran</small><strong>'+(attendanceRate===null?'—':attendanceRate+'%')+'</strong></div></div><p>Ringkasan '+safe(now.toLocaleDateString('id-ID',{month:'long',year:'numeric'}))+'.</p>';
    if(attendanceBox){
     if(!attendance.length) attendanceBox.innerHTML='Belum ada riwayat absensi. Jadwal latihan personal belum tersedia.';
     else attendanceBox.innerHTML='<p>Riwayat absensi terbaru</p><table class="profile-extra-table"><thead><tr><th>Tanggal</th><th>Status</th></tr></thead><tbody>'+attendance.slice(0,5).map(a=>'<tr><td>'+safe(a.session_date)+'</td><td>'+safe((a.status||'—').toUpperCase())+'</td></tr>').join('')+'</tbody></table><p>Jadwal latihan personal belum tersedia pada API saat ini.</p>';
    }
   }catch(attendanceError){
    if(attendanceBox) attendanceBox.textContent='Riwayat absensi belum dapat dimuat. Jadwal latihan personal belum tersedia.';
    $('profile-monthly-stats').textContent='Statistik bulanan belum dapat dimuat.';
   }
   const leaders=Array.isArray(topData)?topData:(topData.players||[]);
   const sameRole=leaders.filter(x=>x.game_role===me.game_role);
   const benchmark=sameRole[0]||null;
   if(benchmark){
    $('arena-leaderboard').innerHTML='<div class="arena-tag">Role '+safe(me.game_role||'—')+'</div><table class="arena-table"><thead><tr><th>Player</th><th>Rating</th><th>Match</th></tr></thead><tbody>'+sameRole.slice(0,3).map((x,i)=>'<tr><td>'+(i+1)+'. '+safe(x.ign||x.full_name)+'</td><td>'+fmt(x.avg_rating)+'</td><td>'+Number(x.total_matches||0)+'</td></tr>').join('')+'</tbody></table><p class="arena-note">Top 3 Arrancar berdasarkan rating rata-rata pada role yang sama.</p>';
   }else empty('arena-leaderboard','Belum ada data Top Arrancar untuk role '+(me.game_role||'kamu')+'.');
   recommendations(me,benchmark,stats,report);
  }catch(e){console.error('Profile performance:',e);empty('arena-leaderboard',e.message);empty('arena-improvements','Rekomendasi belum tersedia karena data gagal dimuat.');}
 }
 load();
})();
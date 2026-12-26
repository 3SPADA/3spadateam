(function(){
 const root=document.getElementById('profile-arena'); if(!root)return;
 const $=id=>document.getElementById(id), token=localStorage.getItem('3spada_token');
 const headers={Authorization:'Bearer '+token};
 const fmt=v=>Number(v||0).toFixed(1);
 const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function empty(id,msg){$(id).innerHTML='<div class="arena-empty">'+safe(msg)+'</div>';}
 function recommendations(me,top,stats,report){
  const items=[];
  if(!stats.length){empty('arena-improvements','Belum ada statistik pertandingan. Rekomendasi akan muncul setelah admin memasukkan hasil pertandingan.');return;}
  if(report.attendance_rate!==null && report.attendance_rate<85)items.push(['Tingkatkan kehadiran latihan','Kehadiran kamu '+fmt(report.attendance_rate)+'%. Targetkan minimal 85% agar progres lebih konsisten.']);
  const own={goals:report.total_goals||0,assists:report.total_assists||0,passes:report.total_passes||0,defense:stats.reduce((n,s)=>n+Number(s.defense||0),0)};
  if(top){
   const keys=me.game_role==='GK'||me.game_role==='CB'?['defense','passes','assists','goals']:['goals','assists','passes','defense'];
   const labels={goals:'Kontribusi gol',assists:'Kontribusi assist',passes:'Distribusi passing',defense:'Aksi defense'};
   for(const k of keys){const target=Number(top['total_'+k]||0); if(target>own[k])items.push([labels[k],'Selisih '+(target-own[k])+' dari Top Arrancar pada total data yang tercatat.']);}
   if(Number(top.avg_rating)>Number(report.avg_rating))items.push(['Kejar konsistensi rating','Rating kamu '+fmt(report.avg_rating)+', sedangkan benchmark '+fmt(top.avg_rating)+'. Fokus pada kontribusi sesuai role '+(me.game_role||'kamu')+'.']);
  }
  if(!items.length)items.push(['Pertahankan performa','Belum terlihat gap besar dari data pembanding. Jaga konsistensi rating dan kehadiran latihan.']);
  $('arena-improvements').innerHTML=items.slice(0,4).map(x=>'<div class="arena-gap-item"><strong>'+safe(x[0])+'</strong><span>'+safe(x[1])+'</span></div>').join('');
 }
 const menuBtn=$('profile-menu-btn'), menu=$('profile-menu');
 if(menuBtn&&menu){menuBtn.addEventListener('click',()=>{const open=menu.classList.toggle('open');menuBtn.setAttribute('aria-expanded',String(open));});document.addEventListener('click',e=>{if(!e.target.closest('.profile-identity-actions')){menu.classList.remove('open');menuBtn.setAttribute('aria-expanded','false');}});}
 async function load(){
  if(!token){empty('arena-leaderboard','Login diperlukan untuk melihat statistik.');empty('arena-improvements','Login diperlukan untuk melihat rekomendasi.');return;}
  try{
   const [meR,statsR,repR,topR]=await Promise.all(['/me','/stats/me','/reports/me','/leaderboard/top'].map(p=>fetch(API_BASE+p,{headers})));
   const [me,stats,report,topData]=await Promise.all([meR.json(),statsR.json(),repR.json(),topR.json()]);
   const identityName=$('identity-name'), identityAvatar=$('identity-avatar');
   if(identityName) identityName.textContent=me.full_name||me.username||'Pemain 3SPADA';
   if($('identity-username')) $('identity-username').textContent='@'+(me.username||'—');
   if($('identity-game-id')) $('identity-game-id').textContent='ID GAME #'+String(me.id).padStart(5,'0');
   if($('identity-division')) $('identity-division').textContent='DIVISI '+(me.division_name||'BELUM DITETAPKAN');
   if($('identity-rank')) $('identity-rank').textContent='RANK '+(me.rank||'UNRANKED');
   if(identityAvatar){if(me.photo_url){identityAvatar.innerHTML='<img src="'+safe(me.photo_url)+'" alt="Foto profil">';}else identityAvatar.textContent=(me.full_name||me.username||'3S').trim().slice(0,2).toUpperCase();}

   if(!meR.ok||!statsR.ok||!repR.ok||!topR.ok)throw new Error('Data performa belum dapat dimuat.');
   $('arena-overall').textContent=report.overall_score==null?'—':fmt(report.overall_score);
   $('arena-rating').textContent=report.total_matches?fmt(report.avg_rating):'—';
   $('arena-matches').textContent=report.total_matches||0;$('arena-wins').textContent=report.wins||0;
   $('arena-attendance').textContent=report.attendance_rate==null?'—':fmt(report.attendance_rate)+'%';
   const chronological=[...stats].reverse();
   if(chronological.length){
    const values=chronological.map(s=>Number(s.rating||0)), first=values[0],last=values[values.length-1],delta=last-first;
    $('profile-trend-note').textContent=values.length<2?'Baru ada satu catatan pertandingan. Grafik akan berkembang seiring data baru.':(delta>0?'Naik ':delta<0?'Turun ':'Stabil ')+Math.abs(delta).toFixed(1)+' poin dari pertandingan pertama ke terbaru.';
    if(window.Chart){new Chart($('profile-rating-chart').getContext('2d'),{type:'line',data:{labels:chronological.map(s=>s.match_date),datasets:[{data:values,borderColor:'#ff3155',backgroundColor:'rgba(255,49,85,.14)',fill:true,tension:.32,pointRadius:3}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{y:{min:0,max:10,ticks:{color:'#999'},grid:{color:'#303039'}},x:{ticks:{color:'#999',maxTicksLimit:6},grid:{display:false}}}}});}
    else $('profile-rating-chart').style.display='none';
   }else{$('profile-rating-chart').style.display='none';$('profile-trend-note').textContent='Belum ada data pertandingan untuk membentuk grafik.';}
   const leaders=Array.isArray(topData)?topData:(topData.players||[]);
   const sameRole=leaders.filter(x=>x.game_role===me.game_role);
   const benchmark=sameRole[0]||null;
   if(benchmark){
    $('arena-leaderboard').innerHTML='<div class="arena-tag">Role '+safe(me.game_role||'—')+'</div><table class="arena-table"><thead><tr><th>Player</th><th>Rating</th><th>Match</th></tr></thead><tbody>'+sameRole.slice(0,5).map((x,i)=>'<tr><td>'+(i+1)+'. '+safe(x.ign||x.full_name)+'</td><td>'+fmt(x.avg_rating)+'</td><td>'+Number(x.total_matches||0)+'</td></tr>').join('')+'</tbody></table><p class="arena-note">Benchmark dibandingkan dengan pemain pada role yang sama.</p>';
   }else empty('arena-leaderboard','Belum ada data Top Arrancar untuk role '+(me.game_role||'kamu')+'.');
   recommendations(me,benchmark,stats,report);
  }catch(e){console.error('Profile performance:',e);empty('arena-leaderboard',e.message);empty('arena-improvements','Rekomendasi belum tersedia karena data gagal dimuat.');}
 }
 load();
})();
(() => {
 const root=document.getElementById('public-profile'); if(!root)return;
 const params=new URLSearchParams(location.search);
 let username=(params.get('username')||'').replace(/^@/,'').trim();
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const safeUrl=v=>{try{const u=new URL(v,location.origin);return u.protocol==='https:'?u.href:''}catch{return ''}};
 const token=()=>typeof getToken==='function'?getToken():'';
 const apiBase=typeof API_BASE!=='undefined'?API_BASE:'https://api.3spada.my.id/api';
 const headers=()=>token()?{Authorization:'Bearer '+token(),'Content-Type':'application/json'}:{'Content-Type':'application/json'};
 let profileApi='',currentProfile=null,activeTab='showcase';
 const empty=t=>'<div class="pp-empty">'+esc(t)+'</div>';
 const share=async()=>{const url=location.origin+'/u/?username='+encodeURIComponent(currentProfile?.username||username);try{if(navigator.share){await navigator.share({title:'Profil 3SPADA',url});return;}await navigator.clipboard.writeText(url);alert('Link profil berhasil disalin.');}catch(e){if(e?.name!=='AbortError')window.prompt('Salin link profil:',url);}};
 const tilesFor=p=>{
  const tiles=[],last=p.last_tournament;
  if(last)tiles.push({tab:'tournaments',kind:'LAST TOURNAMENT',title:last.name||'Dokumentasi Turnamen',meta:[last.organizer,last.game_title,last.team_name,last.result,last.date].filter(Boolean).join(' · '),image:last.image_url});
  const teamHistory=(Array.isArray(p.team_history)?p.team_history:[]).slice().sort((a,b)=>{
   const ac=Boolean(a.is_current),bc=Boolean(b.is_current);
   if(ac!==bc)return ac?-1:1;
   return String(b.date||'').localeCompare(String(a.date||''));
  });
  teamHistory.forEach(t=>tiles.push({tab:'teams',kind:t.is_current?'CURRENT TEAM':'PREVIOUS TEAM',title:t.team_name||'Tim',meta:[t.from_team&&t.to_team?t.from_team+' → '+t.to_team:'',t.date,t.note].filter(Boolean).join(' · '),current:Boolean(t.is_current)}));
  (Array.isArray(p.competition_history)?p.competition_history:[]).forEach(c=>tiles.push({tab:'tournaments',kind:c.event_type||'COMPETITION',title:c.name||'Kompetisi',meta:[c.team_name,c.result,c.date,c.description].filter(Boolean).join(' · ')}));
  (Array.isArray(p.achievements)?p.achievements:[]).forEach(a=>tiles.push({tab:'achievements',kind:'ACHIEVEMENT',title:a.title||'Achievement',meta:[a.date,a.description].filter(Boolean).join(' · ')}));
  return tiles;
 };
 const render=p=>{
  currentProfile=p;
  const owner=Boolean(p.is_owner); root.dataset.profileOwner=owner?"true":"false";
  const photo=safeUrl(p.photo_url),banner=safeUrl(p.banner_url);
  const name=p.full_name||p.ign||p.username||username;
  const links=(Array.isArray(p.profile_links)?p.profile_links:[]).map(x=>{const href=safeUrl(x.url);return href?'<a class="profile-social-link" href="'+esc(href)+'" target="_blank" rel="noopener noreferrer nofollow">'+esc(x.platform||'Link')+'</a>':''}).join('');
  const avatar=photo?'<img src="'+esc(photo)+'" alt="Foto profil">':esc((name.trim()[0]||'3').toUpperCase());
  const actions=owner?'<a class="profile-edit-cta" href="../profile/">Edit Profil</a><button class="profile-public-share" type="button" data-share>Bagikan Profil</button>':'<button class="profile-follow-cta" type="button" id="pp-follow">'+(p.is_following?'Following':'Follow')+'</button><button class="profile-public-share" type="button" data-share>Bagikan Profil</button>';
  root.innerHTML=
   '<section class="profile-identity pp-profile-identity" id="profile-identity" aria-label="Identitas pemain"'+(banner?' style="background-image:url(\''+esc(banner)+'\')"':'')+'>'+
    '<div class="profile-avatar-wrap"><div class="profile-avatar" id="identity-avatar">'+avatar+'</div></div>'+
    '<div class="profile-identity-main"><div class="profile-identity-kicker">3SPADA '+(p.role==='journalist'?'JOURNALIST':p.role==='player'?'PLAYER':'COMMUNITY')+' PROFILE</div><div class="profile-identity-name" id="identity-name">'+esc(name)+'</div>'+
    '<div class="profile-social-stats" aria-label="Statistik profil">'+(owner?'<span data-social-list="recent-visitors" role="button" tabindex="0" aria-label="Lihat pengunjung terbaru">':'<span>')+'<strong>'+esc(Number(p.visitors_count||0).toLocaleString('id-ID'))+'</strong> Visitors</span><span data-social-list="followers" role="button" tabindex="0" aria-label="Lihat followers"><strong>'+esc(Number(p.followers_count||0).toLocaleString('id-ID'))+'</strong> Followers</span><span data-social-list="following" role="button" tabindex="0" aria-label="Lihat following"><strong>'+esc(Number(p.following_count||0).toLocaleString('id-ID'))+'</strong> Following</span></div>'+
    '<div class="profile-identity-bio">'+esc(p.bio||'')+'</div><div class="profile-identity-links"'+(links?'':' hidden')+'>'+links+'</div>'+
    '<div class="profile-identity-meta"><div class="profile-identity-meta-account"><span>@'+esc(p.username||username)+'</span></div>'+
    '<div class="profile-identity-meta-competitive"><span data-label="POSISI">'+esc(p.game_role||'BELUM DIATUR')+'</span><span data-label="DIVISI">'+esc(p.division_name||'BELUM ADA DIVISI')+'</span><span data-label="RANK">'+esc(p.rank||'UNRANKED')+'</span></div></div></div>'+
    '<div class="profile-identity-actions">'+actions+'</div></section>'+
   '<section class="pp-profile-content">'+
    '<nav class="pp-tabs" aria-label="Konten profil"><button type="button" data-tab="showcase" class="active">SHOWCASE</button><button type="button" data-tab="teams">TEAM HISTORY</button><button type="button" data-tab="tournaments">TOURNAMENT</button><button type="button" data-tab="achievements">ACHIEVEMENT</button></nav>'+
    '<section class="pp-showcase-panel" id="pp-showcase-panel" hidden><nav class="pp-showcase-tabs" aria-label="Bagian Showcase"><button type="button" data-showcase-tab="performance" class="active">PERFORMANCE</button><button type="button" data-showcase-tab="training">TRAINING CENTER</button><button type="button" data-showcase-tab="meta">META &amp; STRATEGY</button></nav><div id="pp-showcase-content" class="pp-showcase-content"></div></section>'+
    '<section class="pp-grid" id="pp-grid"></section></section>';
  const grid=document.getElementById('pp-grid'),tiles=tilesFor(p);
  const showcasePanel=document.getElementById('pp-showcase-panel');
  const showcaseContent=document.getElementById('pp-showcase-content');
  let activeShowcaseTab='performance';
  const showcaseCopy={
   performance:['Performance Statistics','Statistik pertandingan resmi belum ditampilkan di profil publik. Angka performa hanya boleh muncul setelah tersedia endpoint publik dengan data yang memang diizinkan untuk dibagikan.'],
   training:['Training Center','Jadwal, target, dan catatan latihan adalah data personal. Bagian ini belum menampilkan data latihan ke pengunjung profil; anggota dapat mengelolanya melalui menu latihan di akun.'],
   meta:['Meta & Strategy Intelligence','Rekomendasi meta belum terhubung ke sumber analisis yang tervalidasi. Bagian ini akan menampilkan rekomendasi setelah tersedia data game, role, patch, dan sumber pembaruan yang jelas.']
  };
  const updateShowcase=()=>{
   const item=showcaseCopy[activeShowcaseTab]||showcaseCopy.performance;
   showcaseContent.innerHTML='<article class="pp-showcase-empty"><small>SHOWCASE / '+esc(activeShowcaseTab.toUpperCase())+'</small><h3>'+esc(item[0])+'</h3><p>'+esc(item[1])+'</p></article>';
   showcasePanel.querySelectorAll('[data-showcase-tab]').forEach(b=>b.classList.toggle('active',b.dataset.showcaseTab===activeShowcaseTab));
  };
  const update=()=>{
   const isShowcase=activeTab==='showcase';
   showcasePanel.hidden=!isShowcase;
   grid.hidden=isShowcase;
   if(!isShowcase){
    const selected=tiles.filter(t=>t.tab===activeTab);
    grid.innerHTML=selected.length?(activeTab==='teams'?'<div class="pp-team-timeline">'+selected.map((t,i)=>'<article class="pp-team-entry'+(t.current?' is-current':'')+'"><span class="pp-team-marker" aria-hidden="true"></span><div class="pp-team-card"><div class="pp-team-card-top"><small>'+(t.current?'CURRENT TEAM':'PREVIOUS TEAM')+'</small><span class="pp-team-index">'+(t.current?'ACTIVE':'HISTORY '+String(i).padStart(2,'0'))+'</span></div><h3>'+esc(t.title)+'</h3>'+(t.meta?'<p>'+esc(t.meta)+'</p>':'')+'</div></article>').join('')+'</div>':selected.map(t=>'<article class="pp-tile">'+(safeUrl(t.image)?'<img class="pp-tile-image" src="'+esc(safeUrl(t.image))+'" alt="" loading="lazy">':'')+'<div class="pp-tile-copy"><small>'+esc(t.kind)+'</small><strong>'+esc(t.title)+'</strong><span>'+esc(t.meta||'')+'</span></div></article>').join('')):empty(activeTab==='teams'?'Belum ada riwayat tim.':activeTab==='tournaments'?'Belum ada dokumentasi turnamen.':'Belum ada achievement.');
   }
   root.querySelectorAll('.pp-tabs [data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===activeTab));
  };
  root.querySelectorAll('.pp-tabs [data-tab]').forEach(b=>b.addEventListener('click',()=>{activeTab=b.dataset.tab;update();}));
  showcasePanel.querySelectorAll('[data-showcase-tab]').forEach(b=>b.addEventListener('click',()=>{activeShowcaseTab=b.dataset.showcaseTab;updateShowcase();}));
  updateShowcase();
  root.querySelectorAll('[data-share]').forEach(b=>b.addEventListener('click',share));
  const follow=document.getElementById('pp-follow');
  follow?.addEventListener('click',async()=>{if(!token()){location.href='../login/';return;}follow.disabled=true;try{const method=p.is_following?'DELETE':'POST';const r=await fetch(profileApi+'/follow',{method,headers:headers()});const d=await r.json();if(!r.ok)throw new Error(d.error||'Gagal memperbarui Follow');p.is_following=Boolean(d.following);p.followers_count=d.followers_count;follow.textContent=p.is_following?'Following':'Follow';const count=root.querySelector('.profile-social-stats span:nth-child(2) strong');if(count)count.textContent=Number(p.followers_count||0).toLocaleString('id-ID');}catch(e){alert(e.message||'Gagal memperbarui Follow');}finally{follow.disabled=false;}});
  update();
 };
 const visit=async()=>{try{await fetch(profileApi+'/visit',{method:'POST',headers:headers()});}catch{}};
 const load=async()=>{try{if(!username)throw new Error('Username profil tidak ditemukan di tautan.');profileApi=apiBase+'/public/profile/'+encodeURIComponent(username);const r=await fetch(profileApi,{headers:headers()});const d=await r.json();if(!r.ok)throw new Error(d.error||'Profil tidak ditemukan');const p=d.profile||d;render(p);if(!p.is_owner)visit();}catch(e){root.innerHTML='<div class="pp-error"><h2>Profil belum tersedia</h2><p>'+esc(e.message)+'</p><a class="profile-public-share" href="../">Kembali</a></div>';}};load();
})();
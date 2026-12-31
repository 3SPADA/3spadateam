(() => {
 const root=document.getElementById('public-profile');
 const params=new URLSearchParams(location.search);
 const username=(params.get('username')||location.pathname.split('/').filter(Boolean).pop()||'').replace(/^@/,'').trim();
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const url=v=>{try{const u=new URL(v,location.origin);return ['https:'].includes(u.protocol)?u.href:''}catch{return ''}};
 const empty=t=>'<div class="pp-empty">'+esc(t)+'</div>';
 const token=()=>{try{return localStorage.getItem('token')||localStorage.getItem('3spada_token')||''}catch{return ''}};
 const api=(window.API_BASE||'https://api.3spada.my.id')+'/public/profile/'+encodeURIComponent(username);
 const render=p=>{
  const links=Array.isArray(p.profile_links)?p.profile_links:[];
  const social=links.map(x=>{const href=url(x.url);return href?'<a href="'+esc(href)+'" target="_blank" rel="noopener noreferrer nofollow">'+esc(x.platform||'Link')+'</a>':''}).join('');
  const teams=Array.isArray(p.team_history)?p.team_history:[];
  const comps=Array.isArray(p.competition_history)?p.competition_history:[];
  const achievements=Array.isArray(p.achievements)?p.achievements:[];
  const last=p.last_tournament;
  const photo=url(p.photo_url),banner=url(p.banner_url),teamRows=teams.map(x=>'<div class="pp-record"><div><strong>'+esc(x.team_name||x.name||'Tim')+'</strong><small>'+esc(x.position||'')+' · '+esc(x.period||'')+'</small></div></div>').join('');
  const compRows=comps.map(x=>'<div class="pp-record"><div><strong>'+esc(x.name||x.competition_name||'Kompetisi')+'</strong><small>'+esc(x.team_name||'')+' · '+esc(x.result||'')+' · '+esc(x.date||'')+'</small></div></div>').join('');
  const achRows=achievements.map(x=>'<div class="pp-record"><div><strong>'+esc(x.title||x.name||'Achievement')+'</strong><small>'+esc(x.description||x.date||'')+'</small></div></div>').join('');
  root.innerHTML='<section class="pp-hero" '+(banner?'style="background-image:url('+JSON.stringify(banner)+')"':'')+'><div class="pp-hero-content"><img class="pp-avatar" src="'+esc(photo||'../assets/default-avatar.png')+'" alt="Foto profil" onerror="this.style.display=\'none\'"><div class="pp-person"><div class="pp-kicker">3SPADA PLAYER PROFILE</div><h1 class="pp-name">'+esc(p.ign||p.full_name||username)+'</h1><div class="pp-handle">@'+esc(p.username||username)+'</div><div class="pp-meta">'+esc(p.member_status||'3SPADA Member')+' · '+esc(p.role||'Player')+'</div></div><div class="pp-actions"><button class="pp-btn" id="pp-follow">Follow</button></div></div></section>'+
  '<section class="pp-stats"><div class="pp-stat"><strong>'+esc(p.visitors_count??'—')+'</strong><span>Visitors</span></div><div class="pp-stat"><strong>'+esc(p.followers_count??'—')+'</strong><span>Followers</span></div><div class="pp-stat"><strong>'+esc(p.following_count??'—')+'</strong><span>Following</span></div></section>'+
  '<nav class="pp-tabs"><a class="pp-tab active" href="#about">About</a><a class="pp-tab" href="#teams">Teams</a><a class="pp-tab" href="#competitions">Tournaments</a><a class="pp-tab" href="#achievements">Achievements</a></nav>'+
  '<section class="pp-grid"><article class="pp-card" id="about"><h2>About Me</h2><p>'+esc(p.bio||'Belum ada bio.')+'</p><div class="pp-social">'+(social||'')+'</div></article><article class="pp-card"><h2>Last Tournament</h2>'+(last?'<div class="pp-record">'+(url(last.image_url)?'<img src="'+esc(url(last.image_url))+'" alt="Dokumentasi turnamen">':'')+'<div><strong>'+esc(last.name||'Turnamen terakhir')+'</strong><small>'+esc(last.team_name||'')+' · '+esc(last.result||'')+' · '+esc(last.date||'')+'</small></div></div>':empty('Belum ada dokumentasi turnamen.'))+'</article>'+
  '<article class="pp-card" id="teams"><h2>Riwayat Tim</h2>'+(teamRows||empty('Riwayat tim belum tersedia.'))+'</article><article class="pp-card" id="competitions"><h2>Riwayat Kompetisi</h2>'+(compRows||empty('Riwayat kompetisi belum tersedia.'))+'</article><article class="pp-card wide" id="achievements"><h2>Prestasi & Achievement</h2>'+(achRows||empty('Belum ada prestasi yang ditampilkan.'))+'</article></section>';
  const follow=document.getElementById('pp-follow');
  follow?.addEventListener('click',()=>{if(!token()){location.href='../login/';return;}root.dispatchEvent(new CustomEvent('3spada:follow-request',{detail:{username}}));follow.textContent='Fitur Follow segera tersedia';follow.disabled=true;});
 };
 if(!username){root.innerHTML='<div class="pp-error"><h2>Profil tidak ditemukan</h2><p>Username profil tidak valid.</p></div>';return;}
 fetch(api,{headers:token()?{Authorization:'Bearer '+token()}:{} }).then(async r=>{const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Profil publik belum tersedia.');render(d.profile||d);}).catch(e=>{root.innerHTML='<div class="pp-error"><h2>Public Profile belum tersedia</h2><p>'+esc(e.message)+'</p><p class="pp-muted">Tampilan sudah disiapkan. API profil publik, Follow, dan statistik akan dihubungkan pada tahap backend.</p><a class="pp-btn secondary" href="../profile/">Kembali ke Profil Saya</a></div>';});
})();
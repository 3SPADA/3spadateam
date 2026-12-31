(() => {
 const root=document.getElementById('public-profile'); if(!root)return;
 const ownerMode=root.dataset.ownerMode==='true';
 const params=new URLSearchParams(location.search);
 let username=(params.get('username')||location.pathname.split('/').filter(Boolean).pop()||'').replace(/^@/,'').trim();
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const safeUrl=v=>{try{const u=new URL(v,location.origin);return u.protocol==='https:'?u.href:''}catch{return ''}};
 const empty=t=>'<div class="pp-empty">'+esc(t)+'</div>';
 const token=()=>{try{return localStorage.getItem('3spada_token')||''}catch{return ''}};
 const apiBase=(typeof API_BASE!=='undefined'?API_BASE:'https://api.3spada.my.id/api');
 let profileApi='';
 const headers=()=>token()?{Authorization:'Bearer '+token(),'Content-Type':'application/json'}:{'Content-Type':'application/json'};
 const visit=async()=>{try{let key=localStorage.getItem('3spada_profile_visitor_key');if(!key){key=crypto.randomUUID().replace(/-/g,'')+crypto.randomUUID().replace(/-/g,'');localStorage.setItem('3spada_profile_visitor_key',key);}await fetch(profileApi+'/visit',{method:'POST',headers:headers(),body:JSON.stringify({visit_key:key})});}catch{}};
 const ownerAction=(selector)=>document.querySelector(selector)?.click();
 const render=p=>{
  const links=Array.isArray(p.profile_links)?p.profile_links:[];
  const social=links.map(x=>{const href=safeUrl(x.url);return href?'<a href="'+esc(href)+'" target="_blank" rel="noopener noreferrer nofollow">'+esc(x.platform||'Link')+'</a>':''}).join('');
  const teams=Array.isArray(p.team_history)?p.team_history:[];
  const comps=Array.isArray(p.competition_history)?p.competition_history:[];
  const achievements=Array.isArray(p.achievements)?p.achievements:[];
  const last=p.last_tournament,photo=safeUrl(p.photo_url),banner=safeUrl(p.banner_url);
  const teamRows=teams.map(x=>'<div class="pp-record"><div><strong>'+esc(x.team_name||x.name||'Tim')+(x.is_current?' · Aktif':'')+'</strong><small>'+esc(x.from_team&&x.to_team?x.from_team+' → '+x.to_team:(x.note||''))+' · '+esc(x.date||'')+'</small></div></div>').join('');
  const compRows=comps.map(x=>'<div class="pp-record"><div><strong>'+esc(x.name||x.competition_name||'Kompetisi')+'</strong><small>'+esc(x.team_name||'')+' · '+esc(x.result||'')+' · '+esc(x.date||'')+'</small></div></div>').join('');
  const achRows=achievements.map(x=>'<div class="pp-record"><div><strong>'+esc(x.title||x.name||'Achievement')+'</strong><small>'+esc(x.description||x.date||'')+'</small></div></div>').join('');
  const ownerControls=ownerMode?'<div class="pp-owner-media"><button type="button" data-owner-edit="banner">Ubah Banner</button><button type="button" data-owner-edit="photo">Ubah Foto</button></div>':'';
  const ownerEdit=ownerMode?'<div class="pp-owner-actions"><button type="button" data-owner-edit="profile">Edit Profil</button><button type="button" data-owner-edit="tournament" class="secondary">Kelola Last Tournament</button></div>':'';
  root.innerHTML='<section class="pp-hero" '+(banner?'style="background-image:url(&quot;'+esc(banner)+'&quot;)"':'')+'>'+ownerControls+'<div class="pp-hero-content">'+(photo?'<img class="pp-avatar" src="'+esc(photo)+'" alt="Foto profil">':'<div class="pp-avatar" aria-hidden="true"></div>')+'<div class="pp-person"><div class="pp-kicker">3SPADA PLAYER PROFILE</div><h1 class="pp-name">'+esc(p.ign||p.full_name||username)+'</h1><div class="pp-handle">@'+esc(p.username||username)+'</div><div class="pp-meta">'+esc(p.division_name||'3SPADA Member')+' · '+esc(p.role||'Player')+'</div></div><div class="pp-actions"><button class="pp-btn" id="pp-follow">'+(p.is_following?'Following':'Follow')+'</button></div></div></section>'+ownerEdit+
  '<section class="pp-stats"><button class="pp-stat" data-list="visitors"><strong>'+esc(p.visitors_count??0)+'</strong><span>Visitors</span></button><button class="pp-stat" data-list="followers"><strong>'+esc(p.followers_count??0)+'</strong><span>Followers</span></button><button class="pp-stat" data-list="following"><strong>'+esc(p.following_count??0)+'</strong><span>Following</span></button></section><div id="pp-list" class="pp-follow-list" hidden></div>'+
  '<nav class="pp-tabs"><a class="pp-tab active" href="#about">About</a><a class="pp-tab" href="#teams">Teams</a><a class="pp-tab" href="#competitions">Tournaments</a><a class="pp-tab" href="#achievements">Achievements</a></nav>'+
  '<section class="pp-grid"><article class="pp-card" id="about"><h2>About Me</h2><p>'+esc(p.bio||'Belum ada bio.')+'</p><div class="pp-social">'+social+'</div></article><article class="pp-card" id="last-tournament-public"><h2>Last Tournament</h2>'+(last?'<div class="pp-record">'+(safeUrl(last.image_url)?'<img src="'+esc(safeUrl(last.image_url))+'" alt="Dokumentasi turnamen">':'')+'<div><strong>'+esc(last.name||'Turnamen terakhir')+'</strong><small>'+esc(last.game_title||'')+' · '+esc(last.team_name||'')+' · '+esc(last.result||'')+' · '+esc(last.date||'')+'</small>'+(last.organizer?'<small>'+esc(last.organizer)+'</small>':'')+(last.caption?'<p class="pp-muted">'+esc(last.caption)+'</p>':'')+'</div></div>':empty('Belum ada dokumentasi turnamen.'))+'</article>'+
  '<article class="pp-card" id="teams"><h2>Riwayat Tim</h2>'+(teamRows||empty('Riwayat tim resmi belum tersedia.'))+'</article><article class="pp-card" id="competitions"><h2>Riwayat Kompetisi</h2>'+(compRows||empty('Riwayat kompetisi resmi belum tersedia.'))+'</article><article class="pp-card wide" id="achievements"><h2>Prestasi & Achievement</h2>'+(achRows||empty('Belum ada prestasi yang ditampilkan.'))+'</article></section>';
  const follow=document.getElementById('pp-follow'); if(p.is_owner||ownerMode)follow.style.display='none';
  follow?.addEventListener('click',async()=>{if(!token()){location.href='../login/';return;}follow.disabled=true;try{const method=p.is_following?'DELETE':'POST';const r=await fetch(profileApi+'/follow',{method,headers:headers()});const d=await r.json();if(!r.ok)throw new Error(d.error||'Gagal memperbarui Follow');p.is_following=!!d.following;p.followers_count=d.followers_count;follow.textContent=p.is_following?'Following':'Follow';root.querySelector('[data-list="followers"] strong').textContent=p.followers_count;}catch(e){follow.textContent=e.message;}finally{follow.disabled=false;}});
  root.querySelectorAll('[data-owner-edit]').forEach(btn=>btn.addEventListener('click',()=>{const action=btn.dataset.ownerEdit;if(action==='profile')ownerAction('#profile-edit-open');if(action==='photo')ownerAction('#profile-photo-edit');if(action==='banner')ownerAction('#profile-banner-edit');if(action==='tournament'){const d=document.querySelector('.pp-owner-management');if(d){d.open=true;d.scrollIntoView({behavior:'smooth',block:'start'});}}}));
  root.querySelectorAll('[data-list]').forEach(btn=>btn.addEventListener('click',async()=>{const kind=btn.dataset.list,list=document.getElementById('pp-list');if(kind==='visitors'){list.hidden=false;list.innerHTML=empty('Statistik pengunjung ditampilkan sebagai jumlah unik; daftar identitas pengunjung tidak dipublikasikan.');return;}list.hidden=false;list.innerHTML='<div class="pp-empty">Memuat...</div>';try{const r=await fetch(profileApi+'/'+kind,{headers:headers()});const d=await r.json();if(!r.ok)throw new Error(d.error||'Gagal memuat daftar');list.innerHTML=d.users.length?d.users.map(u=>'<div class="pp-follow-user">'+(safeUrl(u.photo_url)?'<img src="'+esc(safeUrl(u.photo_url))+'" alt="">':'')+'<span><strong>'+esc(u.ign||u.full_name)+'</strong><br>@'+esc(u.username)+'</span></div>').join(''):empty('Belum ada akun.');}catch(e){list.innerHTML=empty(e.message);}}));
 };
 const load=async()=>{
  try{
   if(ownerMode){const t=token();if(!t){location.href='../login/';return;}const mr=await fetch(apiBase+'/me',{headers:{Authorization:'Bearer '+t}});const me=await mr.json();if(!mr.ok)throw new Error(me.error||'Gagal memuat akun');username=me.username||'';}
   if(!username)throw new Error('Username profil tidak valid.');
   profileApi=apiBase+'/public/profile/'+encodeURIComponent(username);
   const r=await fetch(profileApi,{headers:headers()});const d=await r.json();if(!r.ok)throw new Error(d.error||'Profil publik belum tersedia.');render(d.profile||d);if(!ownerMode)visit();
  }catch(e){root.innerHTML='<div class="pp-error"><h2>Profil belum tersedia</h2><p>'+esc(e.message)+'</p>'+(ownerMode?'<a class="pp-btn secondary" href="../login/">Masuk kembali</a>':'<a class="pp-btn secondary" href="../profile/">Kembali ke Profil Saya</a>')+'</div>';}
 };
 window.addEventListener('3spada:profile-refresh',load);
 load();
})();
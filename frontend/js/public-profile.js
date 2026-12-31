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
 let profileApi='',currentProfile=null,currentTab='showcase';
 const headers=()=>token()?{Authorization:'Bearer '+token(),'Content-Type':'application/json'}:{'Content-Type':'application/json'};
 const ownerAction=selector=>document.querySelector(selector)?.click();
 const share=async()=>{
  const url=location.origin+'/u/?username='+encodeURIComponent(currentProfile?.username||username);
  try{if(navigator.share){await navigator.share({title:'Profil 3SPADA',url});return;}
   if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(url);alert('Link profil berhasil disalin.');return;}
   window.prompt('Salin link profil ini:',url);
  }catch(error){if(error?.name!=='AbortError')window.prompt('Salin link profil ini:',url);}
 };
 const makeTiles=p=>{
  const teams=Array.isArray(p.team_history)?p.team_history:[];
  const comps=Array.isArray(p.competition_history)?p.competition_history:[];
  const achievements=Array.isArray(p.achievements)?p.achievements:[];
  const last=p.last_tournament;
  const tiles=[];
  if(last)tiles.push({tab:'tournaments',kind:'DOKUMENTASI TURNAMEN',title:last.name||'Last Tournament',meta:[last.game_title,last.team_name,last.result,last.date||last.event_date].filter(Boolean).join(' · '),icon:'▣'});
  teams.forEach(t=>tiles.push({tab:'teams',kind:'RIWAYAT TIM',title:t.team_name||t.name||'Tim',meta:[t.is_current?'Tim saat ini':'Riwayat tim',t.from_team&&t.to_team?t.from_team+' – '+t.to_team:t.date].filter(Boolean).join(' · '),icon:'◇'}));
  comps.forEach(c=>tiles.push({tab:'tournaments',kind:c.event_type||'KOMPETISI',title:c.name||c.competition_name||'Kompetisi',meta:[c.team_name,c.result,c.date||c.event_date].filter(Boolean).join(' · '),icon:'▣'}));
  achievements.forEach(a=>tiles.push({tab:'achievements',kind:'ACHIEVEMENT',title:a.title||a.name||'Achievement',meta:[a.description,a.date||a.achievement_date].filter(Boolean).join(' · '),icon:'✦'}));
  return tiles;
 };
 const render=p=>{
  currentProfile=p;
  const links=(Array.isArray(p.profile_links)?p.profile_links:[]).map(x=>{const href=safeUrl(x.url);return href?'<a href="'+esc(href)+'" target="_blank" rel="noopener noreferrer nofollow">'+esc(x.platform||'Link')+'</a>':''}).join('');
  const photo=safeUrl(p.photo_url),tiles=makeTiles(p);
  const role=(p.role||'Member').replace(/^./,x=>x.toUpperCase());
  const name=p.full_name||p.ign||p.username||username;
  const avatar=photo?'<img class="pp-avatar" src="'+esc(photo)+'" alt="Foto profil">':'<div class="pp-avatar-placeholder" aria-hidden="true">'+esc((name.trim()[0]||'3').toUpperCase())+'</div>';
  const editAvatar=ownerMode?'<button class="pp-avatar-edit" type="button" data-owner-edit="photo" aria-label="Ubah foto profil" title="Ubah foto profil">+</button>':'';
  const followLabel=p.is_following?'Following':'Follow';
  const topActions=ownerMode?'<button class="pp-action primary" type="button" data-owner-edit="profile">Edit Profil</button><button class="pp-action" type="button" data-owner-edit="tournament">Kelola Showcase</button><button class="pp-action" type="button" data-share>Bagikan Profil</button>':'<button class="pp-action primary" type="button" id="pp-follow">'+followLabel+'</button><button class="pp-action" type="button" data-share>Bagikan Profil</button>';
  root.innerHTML=
   '<div class="pp-profile-topbar"><div class="pp-profile-handle">'+esc(p.username||username)+'</div><div class="pp-profile-top-actions">'+topActions+'</div></div>'+
   '<section class="pp-profile-head"><div class="pp-avatar-wrap">'+avatar+editAvatar+'</div><div class="pp-profile-summary">'+
    '<ul class="pp-profile-stats"><li><strong>'+esc(p.visitors_count??0)+'</strong><span>Visitors</span></li><li><strong>'+esc(p.followers_count??0)+'</strong><span>Followers</span></li><li><strong>'+esc(p.following_count??0)+'</strong><span>Following</span></li></ul>'+
    '<h1 class="pp-profile-name">'+esc(name)+'</h1><p class="pp-profile-meta">'+(p.ign&&p.ign!==name?'IGN: '+esc(p.ign)+' · ':'')+esc(p.division_name||'3SPADA Member')+' · '+esc(role)+'</p><p class="pp-profile-bio">'+esc(p.bio||'Belum ada bio.')+'</p><div class="pp-social">'+links+'</div></div></section>'+
   '<section class="pp-highlights" aria-label="Sorotan profil">'+
    '<button class="pp-highlight" data-tab="teams"><span class="pp-highlight-ring">◇</span><span class="pp-highlight-label">Team</span></button>'+
    '<button class="pp-highlight" data-tab="tournaments"><span class="pp-highlight-ring">▣</span><span class="pp-highlight-label">Tournament</span></button>'+
    '<button class="pp-highlight" data-tab="achievements"><span class="pp-highlight-ring">✦</span><span class="pp-highlight-label">Achievement</span></button>'+
    '<button class="pp-highlight" data-tab="showcase"><span class="pp-highlight-ring">＋</span><span class="pp-highlight-label">Showcase</span></button>'+
   '</section>'+
   '<nav class="pp-content-tabs" aria-label="Konten profil">'+
    '<button class="pp-content-tab active" data-tab="showcase">▦ <span class="pp-tab-label">Showcase</span></button>'+
    '<button class="pp-content-tab" data-tab="teams">◇ <span class="pp-tab-label">Team</span></button>'+
    '<button class="pp-content-tab" data-tab="tournaments">▣ <span class="pp-tab-label">Tournament</span></button>'+
    '<button class="pp-content-tab" data-tab="achievements">✦ <span class="pp-tab-label">Achievement</span></button>'+
   '</nav><div id="pp-list-panel" class="pp-list-panel" hidden></div><section class="pp-content-grid" id="pp-content-grid"></section>';
  const grid=document.getElementById('pp-content-grid');
  const updateGrid=()=>{
   currentTab=currentTab||'showcase';
   const filtered=currentTab==='showcase'?tiles:tiles.filter(t=>t.tab===currentTab);
   grid.innerHTML=filtered.length?filtered.map(t=>'<article class="pp-content-tile"><span class="pp-tile-icon">'+esc(t.icon)+'</span><span class="pp-tile-kind">'+esc(t.kind)+'</span><strong class="pp-tile-title">'+esc(t.title)+'</strong><span class="pp-tile-meta">'+esc(t.meta||'')+'</span></article>').join(''):empty(currentTab==='teams'?'Belum ada riwayat tim untuk ditampilkan.':currentTab==='tournaments'?'Belum ada dokumentasi turnamen atau kompetisi.':currentTab==='achievements'?'Belum ada achievement untuk ditampilkan.':'Belum ada dokumentasi showcase. Tambahkan dokumentasi turnamen untuk mulai mengisi profil.');
   root.querySelectorAll('[data-tab]').forEach(el=>el.classList.toggle('active',el.classList.contains('pp-content-tab')&&el.dataset.tab===currentTab));
  };
  root.querySelectorAll('[data-tab]').forEach(el=>el.addEventListener('click',()=>{currentTab=el.dataset.tab;updateGrid();}));
  updateGrid();
  root.querySelectorAll('[data-share]').forEach(el=>el.addEventListener('click',share));
  root.querySelectorAll('[data-owner-edit]').forEach(el=>el.addEventListener('click',()=>{if(el.dataset.ownerEdit==='profile')ownerAction('#profile-edit-open');if(el.dataset.ownerEdit==='photo')ownerAction('#profile-photo-edit');if(el.dataset.ownerEdit==='tournament'){const panel=document.querySelector('.pp-owner-management');if(panel){panel.open=true;panel.scrollIntoView({behavior:'smooth',block:'start'});}}}));
  const follow=document.getElementById('pp-follow');
  follow?.addEventListener('click',async()=>{
   if(!token()){location.href='../login/';return;}
   follow.disabled=true;
   try{const method=p.is_following?'DELETE':'POST';const r=await fetch(profileApi+'/follow',{method,headers:headers()});const d=await r.json();if(!r.ok)throw new Error(d.error||'Gagal memperbarui Follow');p.is_following=!!d.following;p.followers_count=d.followers_count;follow.textContent=p.is_following?'Following':'Follow';const count=root.querySelector('.pp-profile-stats li:nth-child(2) strong');if(count)count.textContent=p.followers_count;}
   catch(e){follow.textContent='Coba lagi';follow.title=e.message;}
   finally{follow.disabled=false;}
  });
  root.querySelectorAll('.pp-profile-stats li').forEach((li,index)=>{if(index===1||index===2){li.style.cursor='pointer';li.title=index===1?'Lihat followers':'Lihat following';li.addEventListener('click',async()=>{const kind=index===1?'followers':'following',panel=document.getElementById('pp-list-panel');panel.hidden=false;panel.innerHTML=empty('Memuat daftar...');try{const r=await fetch(profileApi+'/'+kind,{headers:headers()});const d=await r.json();if(!r.ok)throw new Error(d.error||'Gagal memuat daftar');panel.innerHTML=d.users?.length?'<div class="pp-follow-list">'+d.users.map(u=>'<div class="pp-follow-user">'+(safeUrl(u.photo_url)?'<img src="'+esc(safeUrl(u.photo_url))+'" alt="">':'<span class="pp-avatar-placeholder" style="width:38px;height:38px;font-size:14px">3</span>')+'<span><strong>'+esc(u.ign||u.full_name||u.username)+'</strong><br>@'+esc(u.username)+'</span></div>').join('')+'</div>':empty('Belum ada akun.');}catch(e){panel.innerHTML=empty(e.message);}});}});
 };
 const visit=async()=>{try{let key=localStorage.getItem('3spada_profile_visitor_key');if(!key){key=crypto.randomUUID().replace(/-/g,'')+crypto.randomUUID().replace(/-/g,'');localStorage.setItem('3spada_profile_visitor_key',key);}await fetch(profileApi+'/visit',{method:'POST',headers:headers(),body:JSON.stringify({visit_key:key})});}catch{}};
 const load=async()=>{
  try{
   if(ownerMode){const t=token();if(!t){location.href='../login/';return;}const mr=await fetch(apiBase+'/me',{headers:{Authorization:'Bearer '+t}});const me=await mr.json();if(!mr.ok)throw new Error(me.error||'Gagal memuat akun');username=me.username||'';}
   if(!username)throw new Error('Username profil tidak valid.');
   profileApi=apiBase+'/public/profile/'+encodeURIComponent(username);
   const r=await fetch(profileApi,{headers:headers()});const d=await r.json();if(!r.ok)throw new Error(d.error||'Profil publik belum tersedia.');
   render(d.profile||d);
   if(!ownerMode)visit();
  }catch(e){root.innerHTML='<div class="pp-error"><h2>Profil belum tersedia</h2><p>'+esc(e.message)+'</p>'+(ownerMode?'<a class="pp-action" href="../login/">Masuk kembali</a>':'<a class="pp-action" href="../profile/">Kembali ke Profil Saya</a>')+'</div>';}
 };
 window.addEventListener('3spada:profile-refresh',load);
 load();
})();
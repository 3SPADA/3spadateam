/* 3SPADA Team Cards — DOM text is always assigned through textContent */
(function(){
  function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n;}
  function field(label,value){
    const box=el('div','tc25-field'),cap=el('em','',label),val=el('strong','',value||'Belum diisi');
    if(!value)val.className='tc25-empty';
    box.append(cap,val);return box;
  }
  function faceBack(p){
    const face=el('div','tc25-face tc25-back'),inner=el('div','tc25-inner');
    const corner=el('b','tc25-corner');corner.append(el('span','', 'A'),el('i','','♠'));
    const brand=el('div','tc25-back-brand');brand.append(el('b','','♠'));
    const brandText=el('span','','3SPADA');brandText.append(el('small','','PLAYER PROFILE'));brand.append(brandText);
    const info=el('div','tc25-info');
    info.append(field('Nama lengkap',p.full_name),field('Username / IGN',p.ign ? '@'+p.ign : ''),field('Umur',p.age ? p.age+' tahun' : ''),field('Negara asal',p.country_name || p.country_code || ''));
    const social=el('div','tc25-social-links');
    let links=[];try{links=Array.isArray(p.profile_links)?p.profile_links:JSON.parse(p.profile_links||'[]')}catch{}
    const labels={instagram:'Instagram',tiktok:'TikTok',youtube:'YouTube',twitch:'Twitch',discord:'Discord',x:'X',facebook:'Facebook',linkedin:'LinkedIn',website:'Website'};
    links.slice(0,5).forEach(item=>{
      if(!item||!labels[item.platform])return;
      try{
        const target=new URL(item.url);
        if(target.protocol!=='https:')return;
        const a=el('a','tc25-social-link',labels[item.platform]);
        a.href=target.href;a.target='_blank';a.rel='noopener noreferrer nofollow';
        a.addEventListener('click',event=>event.stopPropagation());
        social.append(a);
      }catch{}
    });
    if(social.childElementCount)info.append(social);
    inner.append(corner,brand,info,el('div','tc25-card-hint','3SPADA ESPORTS'));
    face.append(inner);return face;
  }
  function faceFront(p){
    const face=el('div','tc25-face tc25-front'),inner=el('div','tc25-inner');
    const corner=el('b','tc25-corner');corner.append(el('span','','A'),el('i','','♠'));
    const brand=el('div','tc25-brand','3SPADA');brand.append(el('small','','ESPORTS'));
    const country=el('div','tc25-country');
    if(p.country_code && /^[a-z]{2}$/i.test(p.country_code)){
      const flag=el('img');flag.src='https://flagcdn.com/w40/'+p.country_code.toLowerCase()+'.png';flag.alt='';flag.loading='lazy';flag.decoding='async';
      country.append(flag);
    }
    country.append(document.createTextNode(p.country_name || (p.country_code||'Negara belum diisi')));
    const photoArea=el('div','tc25-photo-area');
    let pop=null;
    if(p.photo_url){
      pop=el('div','tc25-popout');
      const img=el('img','tc25-popout-image');
      img.src=p.photo_url;img.alt='';img.loading='lazy';img.decoding='async';img.draggable=false;
      pop.append(img);
    }else{
      const initials=(p.full_name||'3SPADA').trim().split(/\s+/).slice(0,2).map(s=>s[0]||'').join('').toUpperCase();
      photoArea.append(el('div','tc25-avatar',initials));
    }
    const plate=el('div','tc25-plate',p.ign||p.full_name||'3SPADA Member');
    plate.append(el('small','',((p.game_role||(p.role==='staff'?'STAFF':'PLAYER'))+'').toUpperCase()));
    inner.append(corner,brand,country);
    if(pop) inner.append(pop);
    inner.append(photoArea,plate,el('div','tc25-card-hint','OPEN PLAYER PROFILE'));
    face.append(inner);return face;
  }
  window.TeamCards={
    create(p){
      const wrap=el('a','tc25-card-wrap');wrap.href=p.username?'../u/?username='+encodeURIComponent(p.username):'#';wrap.tabIndex=0;wrap.dataset.playerName=p.full_name||'pemain';wrap.setAttribute('aria-label','Buka profil '+(p.full_name||'pemain'));if(!p.username){wrap.removeAttribute('href');wrap.setAttribute('aria-disabled','true');}
      const card=el('div','tc25-card');card.append(faceFront(p),faceBack(p));
      wrap.append(card);
      return wrap;
    }
  };
})();
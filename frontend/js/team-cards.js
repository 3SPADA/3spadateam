/* 3SPADA Team Cards — DOM text is always assigned through textContent */
(function(){
  function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n;}
  function countryName(code){try{return new Intl.DisplayNames(["id"],{type:"region"}).of(String(code||"").toUpperCase())||code;}catch{return code||"";}}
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
    info.append(field('Nama lengkap',p.full_name),field('Username / IGN',p.ign ? '@'+p.ign : ''),field('Negara asal',p.country_name || countryName(p.country_code) || ''));
    inner.append(corner,brand,info,el('div','tc25-card-hint','3SPADA ESPORTS'));
    face.append(inner);return face;
  }
  function faceFront(p){
    const face=el('div','tc25-face tc25-front'),inner=el('div','tc25-inner');
    const corner=el('b','tc25-corner');corner.append(el('span','','A'),el('i','','♠'));
    const brand=el('div','tc25-brand','3SPADA');brand.append(el('small','','ESPORTS'));
    const country=el('div','tc25-country');
    if(p.country_code && /^[a-z]{2}$/i.test(p.country_code)){
      const flag=el('img');flag.src='https://flagcdn.com/w40/'+p.country_code.toLowerCase()+'.png';flag.alt='';
      country.append(flag);
    }
    country.append(document.createTextNode(p.country_name || (p.country_code ? countryName(p.country_code) : 'Negara belum diisi')));
    const photoArea=el('div','tc25-photo-area');
    if(!p.photo_url){
      const initials=(p.full_name||'3SPADA').trim().split(/\s+/).slice(0,2).map(s=>s[0]||'').join('').toUpperCase();
      photoArea.append(el('div','tc25-avatar',initials));
    }
    const plate=el('div','tc25-plate',p.ign||p.full_name||'3SPADA Member');
    plate.append(el('small','',((p.game_role||(p.role==='staff'?'STAFF':'PLAYER'))+'').toUpperCase()));
    inner.append(corner,brand,country,photoArea,plate,el('div','tc25-card-hint','CLICK TO REVEAL PROFILE'));
    face.append(inner);return face;
  }
  window.TeamCards={
    create(p){
      const wrap=el('div','tc25-card-wrap');wrap.tabIndex=0;wrap.dataset.playerName=p.full_name||'pemain';wrap.setAttribute('role','button');wrap.setAttribute('aria-label','Buka profil '+(p.full_name||'pemain'));wrap.setAttribute('aria-pressed','false');
      const card=el('div','tc25-card');card.append(faceFront(p),faceBack(p));
      if(p.photo_url){
        const pop=el('div','tc25-popout');
        const img=el('img','tc25-popout-image');
        img.src=p.photo_url;img.alt='';img.loading='lazy';img.draggable=false;
        pop.append(img);card.append(pop);
      }
      wrap.append(card);
      return wrap;
    }
  };
})();
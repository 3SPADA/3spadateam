/* 3SPADA Team Cards — DOM text is always assigned through textContent */
(function(){
  const NS='http://www.w3.org/2000/svg';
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
    country.append(document.createTextNode(p.country_name || (p.country_code||'Negara belum diisi')));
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
  function attachChain(box,card){
    const canvas=el('canvas','tc25-chain-canvas');canvas.setAttribute('aria-hidden','true');box.append(canvas);
    const ctx=canvas.getContext('2d');let w=0,h=0,dpr=1,raf=0,started=0,unlocked=false,flipped=false,busy=false,links=[],particles=[];
    const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function resize(){
      const r=box.getBoundingClientRect();w=r.width;h=r.height;dpr=Math.min(window.devicePixelRatio||1,2);
      canvas.width=Math.round(w*1.5*dpr);canvas.height=Math.round(h*1.3*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);buildLinks();
      ctx.clearRect(0,0,w*1.5,h*1.3);
      links.forEach(link=>metalLink(link,0));
      drawLock(0);
    }
    function buildLinks(){
      links=[];
      const points=[
        [[-.12,.26],[.08,.38],[.3,.49],[.5,.56],[.7,.49],[.92,.38],[1.12,.26]],
        [[-.12,.74],[.08,.62],[.3,.56],[.5,.56],[.7,.56],[.92,.62],[1.12,.74]]
      ];
      points.forEach((path,row)=>{
        const pts=path.map(([x,y])=>({x:w*.25+x*w,y:h*.15+y*h}));
        const length=pts.reduce((s,p,i)=>i?s+Math.hypot(p.x-pts[i-1].x,p.y-pts[i-1].y):0,0);
        const count=Math.max(14,Math.floor(length/12));
        for(let i=0;i<=count;i++){
          const t=i/count,seg=t*(pts.length-1),idx=Math.min(pts.length-2,Math.floor(seg)),f=seg-idx;
          const a=pts[idx],b=pts[idx+1],x=a.x+(b.x-a.x)*f,y=a.y+(b.y-a.y)*f;
          links.push({x,y,angle:Math.atan2(b.y-a.y,b.x-a.x),row,index:i,delay:Math.random()*130,vx:(row?1:-1)*(Math.random()*2+1),vy:-Math.random()*4-1,spin:(Math.random()-.5)*.2});
        }
      });
    }
    function metalLink(l,t){
      const len=12,thick=6;
      ctx.save();ctx.translate(l.x,l.y);ctx.rotate(l.angle+(l.row?Math.PI/2:0)+(l.spin||0));
      ctx.shadowColor='#000';ctx.shadowBlur=4;ctx.shadowOffsetY=2;
      const g=ctx.createLinearGradient(0,-thick,0,thick);
      g.addColorStop(0,'#fff');g.addColorStop(.2,'#aeb3bf');g.addColorStop(.48,'#454852');g.addColorStop(.7,'#e4e7ed');g.addColorStop(1,'#292b32');
      ctx.strokeStyle=g;ctx.lineWidth=4;ctx.beginPath();ctx.ellipse(0,0,len/2,thick/2,0,0,Math.PI*2);ctx.stroke();
      ctx.shadowBlur=0;ctx.strokeStyle='#ff6b80';ctx.globalAlpha=.38;ctx.lineWidth=.8;ctx.beginPath();ctx.ellipse(-.5,-.6,len/2-1,thick/2-1,0,Math.PI,Math.PI*2);ctx.stroke();
      ctx.restore();
    }
    function drawLock(t){
      const x=w*.75,y=h*.685,s=w*.095,lift=t>220?Math.min(1,(t-220)/180)*s*.62:0;
      const shake=t>0&&t<220?Math.sin(t/15)*2:0;
      ctx.save();ctx.translate(x+shake,y-lift);
      ctx.shadowColor='#000';ctx.shadowBlur=12;ctx.shadowOffsetY=6;
      ctx.lineWidth=Math.max(4,s*.22);ctx.lineCap='round';ctx.strokeStyle='#d6d9e1';
      ctx.beginPath();ctx.moveTo(-s*.48,-s*.05);ctx.lineTo(-s*.48,-s*.55);ctx.quadraticCurveTo(0,-s*1.15,s*.48,-s*.55);ctx.lineTo(s*.48,-s*.05);ctx.stroke();
      const grad=ctx.createLinearGradient(-s,-s,s,s);
      grad.addColorStop(0,'#fff');grad.addColorStop(.28,'#737782');grad.addColorStop(.52,'#e7e9ef');grad.addColorStop(1,'#30323a');
      ctx.fillStyle=grad;ctx.beginPath();ctx.roundRect(-s*.78,-s*.12,s*1.56,s*1.28,s*.18);ctx.fill();
      ctx.strokeStyle='#fff9';ctx.lineWidth=1;ctx.stroke();
      ctx.shadowBlur=0;ctx.fillStyle='#24252b';ctx.beginPath();ctx.arc(0,s*.42,s*.12,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#ff2e4d';ctx.font='bold '+(s*.58)+'px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('♠',0,s*.42);
      ctx.restore();
    }
    function emitSparks(){
      for(let i=0;i<34;i++){const a=Math.random()*Math.PI*2,s=2+Math.random()*5;particles.push({x:w*.75,y:h*.685,vx:Math.cos(a)*s,vy:Math.sin(a)*s-2,life:1,size:1+Math.random()*2.5});}
    }
    function frame(now){
      const t=now-started;ctx.clearRect(0,0,w*1.5,h*1.3);
      if(!unlocked||t<650){
        links.forEach(l=>{
          if(unlocked&&t>360+l.delay){l.x+=l.vx;l.y+=l.vy;l.vy+=.32;l.angle+=l.spin*4;}
          metalLink(l,t);
        });
        drawLock(unlocked?t:0);
      }
      ctx.globalCompositeOperation='lighter';
      particles=particles.filter(p=>p.life>.03);
      particles.forEach(p=>{
        p.x+=p.vx;p.y+=p.vy;p.vy+=.12;p.vx*=.985;p.life-=.025;
        ctx.globalAlpha=p.life;ctx.strokeStyle='#ff365b';ctx.lineWidth=p.size;
        ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-p.vx*2,p.y-p.vy*2);ctx.stroke();
        ctx.fillStyle='#ffc0ca';ctx.beginPath();ctx.arc(p.x,p.y,p.size*.65,0,Math.PI*2);ctx.fill();
      });
      ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
      if(t<1500||particles.length){
        raf=requestAnimationFrame(frame);
      }else{
        raf=0;
        ctx.clearRect(0,0,w*1.5,h*1.3);
      }
    }
    function beginFlip(){
      if(busy)return;busy=true;
      if(!unlocked){
        box.classList.add('is-unlocking');started=performance.now();unlocked=true;
        if(!reduce){emitSparks();raf=requestAnimationFrame(frame);}
        else {ctx.clearRect(0,0,w*1.5,h*1.3);}
        setTimeout(()=>{
          box.classList.remove('is-unlocking');box.classList.add('is-flipping');
          setTimeout(()=>{flipped=!flipped;card.classList.toggle('is-flipped',flipped);box.setAttribute('aria-pressed',String(flipped));box.setAttribute('aria-label',flipped?'Tutup profil':'Buka profil');box.classList.remove('is-flipping');busy=false;},160);
        },720);
      }else{
        box.classList.add('is-flipping');
        setTimeout(()=>{flipped=!flipped;card.classList.toggle('is-flipped',flipped);box.classList.remove('is-flipping');busy=false;},160);
      }
    }
    box.addEventListener('click',beginFlip);
    box.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();beginFlip();}});
    const observer=new ResizeObserver(resize);observer.observe(box);resize();
    if(!reduce){raf=requestAnimationFrame(frame);}
    else {ctx.clearRect(0,0,canvas.width,canvas.height);}
    return {dispose(){cancelAnimationFrame(raf);observer.disconnect();}};
  }
  window.ChainFX={attach:attachChain};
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
      window.ChainFX.attach(wrap,card);
      wrap.addEventListener('pointermove',e=>{if(e.pointerType==='touch'||reduceMotion)return;const r=wrap.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;wrap.style.transform='rotateX('+((.5-y)*5)+'deg) rotateY('+((x-.5)*7)+'deg)';});
      wrap.addEventListener('pointerleave',()=>{wrap.style.transform='';});
      return wrap;
    }
  };
  const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
})();
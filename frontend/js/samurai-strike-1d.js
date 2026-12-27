function ruas(x1,y1,x2,y2,w1,wm,w2,col){ // ruas tubuh berotot: pangkal, perut otot, ujung
  const d=Math.hypot(x2-x1,y2-y1)||1,u=-(y2-y1)/d,v=(x2-x1)/d,mx=lerp(x1,x2,.38),my=lerp(y1,y2,.38),a=Math.atan2(v,u);
  c.fillStyle=col;c.beginPath();c.moveTo(x1+u*w1,y1+v*w1);c.quadraticCurveTo(mx+u*wm*1.25,my+v*wm*1.25,x2+u*w2,y2+v*w2);
  c.arc(x2,y2,w2,a,a-Math.PI,true);c.quadraticCurveTo(mx-u*wm*1.25,my-v*wm*1.25,x1-u*w1,y1-v*w1);c.arc(x1,y1,w1,a-Math.PI,a,true);c.fill();
}
function ksatria(q,o,t){
  const[hx,hy,ln,ax,ay,bx,by,cx,cy,dx,dy,sw,fa=0,fb=0,kp=0]=q,sx=hx+Math.sin(ln)*44,sy=hy-Math.cos(ln)*44;
  const kulit='#c58a6c',napas=Math.sin(t*2.4);
  const kaki=(X,Y,kain,f)=>{const[mx,my,px,py]=sendi(hx,hy,X,Y-4,39,39,-1),ex=lerp(mx,px,.72),ey=lerp(my,py,.72);
    ruas(hx,hy,mx,my,9,11.5,7.5,kain);ruas(mx,my,ex,ey,7.5,10,9,kain); // hakama melebar ke bawah
    ruas(ex,ey,px,py,4.5,4.5,3,'#2b2633');
    const u=Math.cos(f),v=Math.sin(f);ruas(px-u*2,py+2-v*2,px+u*13,py+2+v*13,3.4,3.6,1.8,'#d8cfc4');};
  const tangan=(X,Y,kain,kl)=>{const[ex,ey,px,py]=sendi(sx,sy+5,X,Y,27,27,1),mx=lerp(ex,px,.3),my=lerp(ey,py,.3);
    ruas(sx,sy+5,ex,ey,6.5,7.5,5,kain);ruas(ex,ey,mx,my,5,7,6.5,kain); // lengan kimono
    ruas(mx,my,px,py,3.6,4,2.5,kl);ruas(lerp(mx,px,.3),lerp(my,py,.3),lerp(mx,px,.85),lerp(my,py,.85),4.2,4.2,3,o.aksen);
    c.fillStyle=kl;c.beginPath();c.arc(px,py,3.6,0,7);c.fill();return[px,py];};
  kaki(ax,ay,o.gelap,fa);tangan(cx,cy,o.gelap,'#8d5f4c');
  if(!o.bayang)syalKain('duel',sx-3,sy,95+o.len*.4,17,o.aksen,'#2a0a16',t,o.angin);
  kaki(bx,by,o.badan,fb);
  c.save();c.translate(hx,hy);c.rotate(ln); // badan: bahu bidang, pinggang ramping
  const d=napas*.8;c.fillStyle=o.badan;c.beginPath();c.moveTo(-8,4);c.bezierCurveTo(-7,-12,-12-d,-27,-11,-40);
  c.quadraticCurveTo(-7,-48,1,-47);c.quadraticCurveTo(10,-44,11+d,-34);c.bezierCurveTo(12+d,-22,7,-14,8.5,4);c.quadraticCurveTo(0,9,-8,4);c.fill();
  c.strokeStyle='#e9e1d6';c.lineWidth=1.6;c.beginPath();c.moveTo(0,-46);c.quadraticCurveTo(9,-34,5,-12);c.stroke(); // kerah
  c.strokeStyle=o.nyala;c.globalAlpha*=.55;c.lineWidth=1.3;c.beginPath();c.moveTo(-8,2);c.bezierCurveTo(-7,-12,-12-d,-27,-11,-40);c.stroke();c.globalAlpha/=.55; // cahaya tepi
  ruas(-7,-5,8,-6,4,4.5,4,o.aksen);
  c.translate(1,-45);c.rotate(-ln*.55+kp); // leher & kepala profil
  ruas(0,1,1.5,-7,4,3.8,3.6,kulit);
  c.fillStyle=kulit;c.beginPath();c.moveTo(-5,-17);c.quadraticCurveTo(1,-24,8,-18);c.lineTo(9,-14);c.lineTo(11.5,-10.5);c.lineTo(9,-9.5);c.lineTo(8.5,-6);c.quadraticCurveTo(6,-3.5,1,-5);c.quadraticCurveTo(-7,-7,-5,-17);c.fill();
  c.fillStyle='#0c0910';c.beginPath();c.moveTo(9,-17);c.quadraticCurveTo(5,-27,-4,-24);c.quadraticCurveTo(-11,-20,-8,-8);c.lineTo(-3,-7);c.quadraticCurveTo(-1,-13,-2,-16);c.quadraticCurveTo(3,-19,9,-17);c.fill();
  ruas(-5,-22,-13,-27,3,3.2,2,'#0c0910');ruas(-12,-26,-17,-17,2.6,2.4,.6,'#0c0910');
  c.fillStyle='#120a0c';c.fillRect(4.6,-13.6,3.2,1.5);
  ruas(-7,-17,8.5,-17.5,1.7,1.7,1.5,o.aksen);
  c.save();c.translate(1,-13);c.scale(1.15,1.15);c.translate(-1,13);topeng5(info.tier,t);c.restore();
  c.restore();
  kain(hx-5,hy-4,30,4.5,o.aksen,t+1,o.angin);
  const[px,py]=tangan(dx,dy,o.badan,kulit);
  if(o.senjata==='kembar'){const h=sendi(sx,sy+5,cx,cy,27,27,1);c.save();c.translate(h[2],h[3]);c.rotate(sw-.9);gambarSenjata('kembar',o.len,o.aksen,o.nyala,t+.4);c.restore();}
  if(o.senjata){c.save();c.translate(px,py);c.rotate(sw);gambarSenjata(o.senjata,o.len,o.aksen,o.nyala,o.t||0);c.restore();}
}
function petarung(P,o,t){
  if(o.musuh)return stik(P,o);
  return ksatria(P,o,t);
  const [hx,hy,ln,ax,ay,bx,by,cx,cy,dx,dy,sw,fa=0,fb=0]=P;
  const sx=hx+Math.sin(ln)*44,sy=hy-Math.cos(ln)*44,kx=sx+Math.sin(ln)*19+3,ky=sy-Math.cos(ln)*19;
  const tangan=(X,Y,col)=>{const [ex,ey,px,py]=sendi(sx,sy+4,X,Y,27,27,1);
    otot(sx,sy+4,ex,ey,7.5,5,col);otot(ex,ey,px,py,5.5,3.5,col);c.fillStyle=o.aksen;
    if(!o.musuh)otot(lerp(ex,px,.45),lerp(ey,py,.45),lerp(ex,px,.9),lerp(ey,py,.9),4.8,4,o.aksen);return [px,py];};
  const kaki=(X,Y,col,f)=>{const [mx,my,px,py]=sendi(hx,hy,X,Y-4,39,39,-1);
    otot(hx,hy,mx,my,11,8,col);otot(mx,my,px,py,8.5,3.8,col);otot(px,py+1,px+14*Math.cos(f),py+1+14*Math.sin(f),4,2.4,col);};
  kaki(ax,ay,o.gelap,fa);tangan(cx,cy,o.gelap);
  if(!o.musuh&&!o.bayang)syalKain('duel',sx-3,sy-2,95+o.len*.4,21,o.aksen,'#2a0a16',t,o.angin);
  kaki(bx,by,o.badan,fb);
  otot(hx,hy,sx,sy,10,15,o.badan);
  otot(hx-5,hy-2,hx+8,hy-4,5,5,o.aksen);if(!o.musuh)kain(hx-4,hy-2,34,5,o.aksen,t+1,o.angin);
  c.fillStyle=o.badan;c.beginPath();c.arc(kx,ky,13,0,7);c.fill();
  if(o.musuh){ // siluet polos: satu warna pengenal + satu ciri
    if(o.ciri==='caping'){c.fillStyle=o.aksen;c.beginPath();c.moveTo(kx-24,ky-5);c.lineTo(kx+1,ky-23);c.lineTo(kx+26,ky-5);c.fill();}
    if(o.ciri==='rambut')otot(kx-6,ky-9,kx-24,ky+2,6,1,o.aksen);
    if(o.ciri==='tanduk')for(const d of[-1,1])otot(kx+d*7,ky-10,kx+d*15,ky-25,4,.8,o.aksen);
    if(!o.ciri)otot(kx-11,ky-5,kx+12,ky-5,2.5,2.5,o.aksen);
    otot(kx+3,ky,kx+11,ky-1,1.6,o.luka>.3?.3:1.6,'#fff');
    if(o.luka>0){const u=ease01(0,.07,o.luka),x1=lerp(hx,sx,.95)-9,y1=lerp(hy,sy,.95),x2=lerp(hx,sx,.2)+10,y2=lerp(hy,sy,.2);
      otot(x1,y1,lerp(x1,x2,u),lerp(y1,y2,u),.6,3.2,'#ff1f45');
      otot(lerp(x1,x2,.2),lerp(y1,y2,.2),lerp(x1,x2,.8*u),lerp(y1,y2,.8*u),.4,1.1,o.luka<.2?'#fff':'#ff9aa8');}
  }else{ // ikat rambut dan ikat kepala
    otot(kx-6,ky-10,kx-22,ky-16,6,1.5,o.badan);
    otot(kx-11,ky-4,kx+12,ky-4,2.4,2.4,o.aksen);kain(kx-11,ky-4,30,4,o.aksen,t+2,o.angin);
  }
  const [px,py]=tangan(dx,dy,o.badan);
  if(o.senjata==='kembar'){const lx=sx+(cx-hx)*.2,h=sendi(sx,sy+4,cx,cy,27,27,1);
    c.save();c.translate(h[2],h[3]);c.rotate(sw-.9);gambarSenjata('kembar',o.len,o.aksen,o.nyala,(o.t||0)+.4);c.restore();}
  if(o.senjata){c.save();c.translate(px,py);c.rotate(sw);if(o.musuh)bentukSenjata(o.senjata,o.len,o.aksen);else gambarSenjata(o.senjata,o.len,o.aksen,o.nyala,o.t||0);c.restore();}
}
function drawShuriken(x,y,rotation,alpha=1){
  c.save();
  c.translate(x,y);c.rotate(rotation);c.globalAlpha=alpha;
  c.shadowColor='#ff536b';c.shadowBlur=7;
  c.fillStyle='#b90f2e';c.strokeStyle='#ff8796';c.lineWidth=1;
  c.beginPath();
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4-Math.PI/2;
    const r=i%2===0?12:4;
    const px=Math.cos(a)*r,py=Math.sin(a)*r;
    if(i===0)c.moveTo(px,py);else c.lineTo(px,py);
  }
  c.closePath();c.fill();c.stroke();
  c.fillStyle='#ffe5e8';c.beginPath();c.arc(0,0,2,0,Math.PI*2);c.fill();
  c.restore();
}

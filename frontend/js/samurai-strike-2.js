const halus=q=>q*q*q*(q*(q*6-15)+10),campur=(a,b,q)=>a.map((v,j)=>lerp(v,b[j]??0,q));
const TUNDA=[0,0,.35,0,0,0,0,.7,.7,.75,.75,1]; // pinggul memimpin, badan, tangan, lalu senjata
function laju(k,i){ // kecepatan di keyframe: mengalir, berhenti hanya saat berbalik
  return n=>{if(i<1||i>k.length-2)return 0;const a=(k[i][n]-k[i-1][n])/(k[i][0]-k[i-1][0]),b=(k[i+1][n]-k[i][n])/(k[i+1][0]-k[i][0]);
    return a*b>0?2*a*b/(a+b):0;};
}
const LEMPAR={shuriken:1,kunai:1,ropedart:2,chainwhip:2}; // 1 dilempar, 2 dilecutkan
P.ambil=[-8,-66,-.22,-34,0,22,0,32,-98,-32,-116,-1.4];P.lepas=[12,-62,.42,-40,0,34,0,-28,-78,55,-104,1.57];
const KENA_J=[.95,1.35,2.8,3.15,4.6,5.35],TERBANG=.2;
const HERO_J=[[0,0,0,'siaga',1],[.5,0,0,'ambil',1],[.75,8,0,'lepas',1,0,1],[.92,0,0,'ambil',-1],[1.15,-8,0,'lepas',-1,0,1],[1.7,0,0,'siaga',-1],
[2.3,0,0,'ambil',1],[2.6,14,0,'lepas',1,0,1],[2.78,0,0,'ambil',-1],[2.95,-14,0,'lepas',-1,0,1],[3.6,0,0,'siaga',-1],
[4,20,0,'ancang',-1],[4.25,70,120,'ambil',-1,-3.14],[4.4,95,105,'lepas',-1,-6.28,1],[4.75,100,0,'iai',-1,-6.28],
[4.9,60,0,'ambil',1,-6.28],[5.15,75,0,'lepas',1,-6.28,1],[5.9,70,0,'lepas',1,-6.28],[6.5,30,0,'siaga',1,-6.28],[7.4,0,0,'siaga',1,-6.28]];
const MUSUH_J=MUSUH.map((m,i)=>({...m,kena:KENA_J[i]}));
let heroAktif=HERO,fxAktif=FX;
function nilai(k,t){
  let i=0;while(i<k.length-2&&t>=k[i+1][0])i++;
  const A=k[i],B=k[i+1],h=B[0]-A[0],q=clamp01((t-A[0])/h),hentak=v=>halus(Math.pow(v,.7));
  const m0=laju(k,i),m1=laju(k,i+1),q2=q*q,q3=q2*q;
  const jalur=n=>B[6]?lerp(A[n],B[n],hentak(q)):(2*q3-3*q2+1)*A[n]+(q3-2*q2+q)*h*m0(n)+(3*q2-2*q3)*B[n]+(q3-q2)*h*m1(n);
  const pose=P[A[3]].map((v,j)=>{const u=clamp01(q*1.22-.22*TUNDA[j]);return lerp(v,P[B[3]][j],B[6]?hentak(u):u*u*(3-2*u));});
  const x=jalur(1),lari=n=>n==='lari'||n==='langkah'?1:0,w=lerp(lari(A[3]),lari(B[3]),q);
  if(w>0){const f=x/30,a=Math.sin(f)*30;[a,-Math.max(0,Math.cos(f))*18,-a,-Math.max(0,-Math.cos(f))*18].forEach((v,n)=>pose[n+3]=lerp(pose[n+3],v,w));pose[1]-=Math.abs(Math.cos(f))*4*w;}
  return{x,y:Math.max(0,jalur(2)),pose,hadap:q<.5?A[4]:B[4],putar:A[0]===3.75?0:lerp(A[5]||0,B[5]||0,q*q*(3-2*q))};
}
function keadaanMusuh(m,t,tk=t){
  if(t<m.k[0][0])return null;
  if(t<m.kena)return{...nilai(m.k,t),al:clamp01((t-m.k[0][0])*5)};
  const s=nilai(m.k,m.kena),d=Math.max(0,tk-m.kena),arah=Math.sign(m.pental[0]),mundur=campur(s.pose,P.kena,1-Math.pow(1-clamp01(d/.12),3));
  const o={hadap:s.hadap,luka:d+.001,y:0,putar:0,al:1-ease01(2.6,3.2,d)};
  if(m.besar){ // raksasa: tersentak, berlutut, lalu roboh
    const a=halus(clamp01((d-.22)/.35)),b=Math.pow(clamp01((d-.65)/.4),2),p=campur(campur(mundur,P.berlutut,a),P.tumbang,b);
    p[1]-=Math.sin(clamp01((d-1.05)/.18)*Math.PI)*7;
    return{...o,pose:p,x:s.x+m.pental[0]*(.3*ease01(0,.3,d)+.7*b)};
  }
  const q=clamp01((d-.08)/.48),jatuh=ease01(.55,1,q),pantul=clamp01((d-.56)/.22);
  const p=campur(campur(mundur,P.terbang,ease01(0,.4,q)),P.tumbang,jatuh);
  return{...o,pose:p,x:s.x+m.pental[0]*(1-Math.pow(1-q,2))+arah*14*ease01(.56,.95,d),
    y:Math.sin(q*Math.PI)*m.pental[1]+Math.sin(pantul*Math.PI)*9,putar:Math.sin(halus(q)*Math.PI)*m.pental[2]*.2*arah};
}
function darah(m,base,d,al){ // percikan tinta merah yang jatuh dan membekas
  if(d<=0||al<=0)return;const x0=base+nilai(m.k,m.kena).x,arah=Math.sign(m.pental[0]),g=900;
  c.save();c.globalAlpha=al;
  if(d<.3){const h=95*(m.besar||1);for(let i=0;i<7;i++)kabut(x0+arah*(i*9+d*160),G-h+(i%3)*7-d*30,7+d*60,5+d*40,'#e0102e',(1-d/.3)*.7);}
  c.fillStyle='#d3122f';
  for(let i=0;i<40;i++){
    const vx=arah*(30+(i*53)%170),vy=60+(i*71)%220,h=70+(i*13)%34,tj=(vy+Math.sqrt(vy*vy+2*g*h))/g,u=Math.min(d,tj),r=1.3+(i%4)*.6;
    const x=x0+vx*u,y=G-h-vy*u+g*u*u/2;
    c.beginPath();
    if(d<tj)c.ellipse(x,y,r*2,r*.8,Math.atan2(g*u-vy,vx),0,7);else c.ellipse(x,G+(i%3)*2,r*(1.6+ease01(tj,tj+.2,d)*1.6),r*.6,0,0,7);
    c.fill();}
  c.restore();
}
const PANJANG={tombak:100,sabit:48,gada:78};
function bentukSenjata(j,len,aksen){
  const g=(a,b,x,y,w,col)=>otot(a,b,x,y,w,w,col);
  if(j==='katana'){c.fillStyle='#f6f2f8';c.beginPath();c.moveTo(-2.6,-7);c.quadraticCurveTo(-1,-len*.6,7,-len);
    c.quadraticCurveTo(5,-len*.5,3,-7);c.fill();g(0,10,0,-5,2.6,'#1a1014');g(-7,-7,8,-7,1.8,aksen);}
  if(j==='tombak'){g(0,36,0,-len+14,2.4,'#3b2418');c.fillStyle='#e9e4ee';c.beginPath();c.moveTo(0,-len-8);
    c.lineTo(7,-len+12);c.lineTo(0,-len+18);c.lineTo(-7,-len+12);c.fill();kain(0,-len+18,18,4,aksen,0,.4);}
  if(j==='sabit'){g(0,12,0,-len,2.8,'#3b2418');c.fillStyle='#e9e4ee';c.beginPath();c.moveTo(0,-len-4);
    c.quadraticCurveTo(30,-len-10,36,-len+22);c.quadraticCurveTo(22,-len+2,0,-len+8);c.fill();}
  if(j==='gada'){g(0,12,0,-len*.5,3.4,'#3b2418');otot(0,-len*.45,0,-len,6,13,'#25161b');
    for(let i=0;i<4;i++)for(const s of[-1,1])g(s*(8+i),-len*.6-i*9,s*(15+i),-len*.63-i*9,1.8,'#cfc6cc');}
}
let pilihS=-1,pilihD=0,drama=1;
const AURA={ // warna drama awal, tengah, puncak, petir
 katana:['#8fe8ff','#1f5cff','#8a5cff','#aef4ff'],shuriken:['#8ff6ff','#18b8ff','#5a4cff','#e8ffff'],kunai:['#ff9a3c','#ff3b14','#8a2bd0','#ffe27a'],
 nunchaku:['#ffe8a0','#ffc21a','#ff8a10','#fff3b0'],kama:['#ff8a8a','#e3142f','#3a0008','#ff3048'],bo:['#b8f5c0','#1fc879','#8ff0a0','#fff09a'],
 ropedart:['#d8f4ff','#35b8ff','#4a6cff','#e8fbff'],sai:['#d9b0ff','#9b3cff','#c46bff','#f4e0ff'],chainwhip:['#c8ff9a','#57d81c','#0f7a50','#f0ffc0'],
 tessen:['#ffc0dc','#ff3f8f','#b0208f','#fff0f8']};
function poli(col,...p){c.fillStyle=col;c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.closePath();c.fill();}
function goresan(col,w,pts){c.strokeStyle=col;c.lineWidth=w;c.lineCap=c.lineJoin='round';c.beginPath();pts.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.stroke();}
function rantai(pts){for(let i=0;i<pts.length;i++){c.strokeStyle=i%2?'#c9c4d2':'#77727f';c.lineWidth=1.6;c.beginPath();c.ellipse(...pts[i],2,3.4,i%2?1.2:0,0,7);c.stroke();}}
function wujud(j,L,t,d){
  const g=(a,b,x,y,w,col)=>otot(a,b,x,y,w,w,col),baja='#d9d6e2',kayu='#8a5530',emas='#d0a040';
  if(j==='katana'){poli(baja,-2,-9,-1,-L*.55,7,-L,4.5,-L*.5,3,-9);g(0,11,0,-6,2.8,'#1c2033');for(let y=-3;y<10;y+=4)g(-1.5,y,1.5,y+2,.7,emas);g(-6,-8,7,-8,2,emas);}
  else if(j==='shuriken'){c.save();c.translate(0,-22);c.rotate(t*(2+d));for(let i=0;i<4;i++){c.rotate(Math.PI/2);poli('#55505c',-5,-5,0,-23,5,-5);poli(baja,0,-23,5,-5,0,-6);}bulat(0,0,6,'#55505c');bulat(0,0,2.6,'#0c0910');c.restore();}
  else if(j==='kunai'){c.strokeStyle='#4a4552';c.lineWidth=2.5;c.beginPath();c.arc(0,13,4.5,0,7);c.stroke();g(0,9,0,-10,2.8,'#1a1418');poli('#3c3844',0,-L*.68,8,-24,3,-9,-3,-9,-8,-24);poli('#8a8694',0,-L*.68,0,-9,-3,-9,-8,-24);
    if(d>3)kain(0,8,24,4,'#d8b078',t,.7);}
  else if(j==='nunchaku'){const a=Math.sin(t*5)*.6+2.5,x=Math.sin(a)*34,y=-L*.5-18-Math.cos(a)*16;g(0,8,0,-L*.5,3.8,kayu);g(0,-L*.5+5,0,-L*.5,4,'#8d8896');
    rantai([1,2,3,4].map(i=>[x*i/9,-L*.5-i*4-Math.sin(i/5*3.14)*5]));g(x*.5,-L*.5-17,x,y-22,3.8,kayu);}
  else if(j==='kama'){g(0,12,0,-L*.78,3,kayu);g(0,-L*.66,0,-L*.82,4.5,'#4a4450');c.fillStyle=baja;c.beginPath();c.moveTo(0,-L*.8);c.quadraticCurveTo(26,-L*.92,36,-L*.45);c.quadraticCurveTo(22,-L*.68,0,-L*.68);c.fill();
    if(d>3)for(let i=0;i<4;i++)g(7+i*6,-L*.75+i*i*1.4,9+i*6,-L*.73+i*i*1.4,1,'#ff4a5a');}
  else if(j==='bo'){g(0,L*.55,0,-L,3.2,kayu);for(const y of[L*.55,L*.15,-L*.55,-L])g(0,y,0,y+6,3.8,emas);}
  else if(j==='ropedart'){const p=[...Array(15)].map((_,i)=>[Math.sin(i*.9-t*5)*11*Math.sin(i/14*3.14),-i/14*(L-16)]);goresan('#4d4856',3,p);goresan('#8b8496',1,p);
    kain(0,-L+17,26,6,'#c22038',t,.8);poli(baja,0,-L-12,8,-L+6,0,-L+17,-8,-L+6);poli('#8a8694',0,-L-12,0,-L+17,-8,-L+6);}
  else if(j==='sai'){poli(baja,-3,-10,0,-L*.85,3,-10);g(0,12,0,-6,3,'#2a2028');g(0,12,0,14,4,'#77727f');for(const m of[-1,1])goresan(baja,3,[[0,-9],[m*10,-11],[m*13,-19],[m*12,-28],[m*16,-32]]);}
  else if(j==='chainwhip'){g(0,12,0,-12,3.2,'#2a2028');rantai([...Array(17)].map((_,i)=>[Math.sin(i*.55-t*6)*(3+i*.9),-14-i*(L-10)/17]));
    const x=Math.sin(17*.55-t*6)*18;poli(baja,x,-L-20,x+6,-L-6,x,-L,x-6,-L-6);}
  else{c.save();c.translate(0,-6);const n=9,r=L*.62;for(let i=0;i<n;i++){const a=-1.25+i*2.5/n,b=a+2.5/n;
      poli(i%2?'#b01c34':'#8a1028',0,0,Math.sin(a)*r,-Math.cos(a)*r,Math.sin(b)*r,-Math.cos(b)*r);g(0,0,Math.sin(a)*r,-Math.cos(a)*r,.9,emas);}
    bulat(Math.sin(.3)*r*.6,-Math.cos(.3)*r*.6,7,'#f0d9a0');bulat(0,0,3,emas);c.restore();g(0,0,0,12,2,'#c22038');}
}
function auraSenjata(j,L,t,d,depan){
  const[w0,w1,w2,petir]=AURA[j],warna=d<5?w0:d<9?w1:w2,bulatan=j==='shuriken',pusat=bulatan?-22:j==='tessen'?-L*.4:-L*.55,
    titik=u=>bulatan?[Math.cos(u*6.28+t*3)*22,-22+Math.sin(u*6.28+t*3)*22]:[Math.sin(u*9)*3,-8-u*(L-8)],acakT=(a,b)=>{const v=Math.sin(a*91.7+b*47.3)*4375.5;return v-Math.floor(v)-.5;};
  c.save();
  if(!depan){c.globalCompositeOperation='lighter';
    if(d===1){for(let i=0;i<4;i++){const u=(t*.6+i/4)%1;kabut(6+u*10,pusat-u*26,5+u*9,7+u*9,'#b8b4c0',(1-u)*.3);}}
    else kabut(0,pusat,8+d*3,(bulatan?18:L*.5)+d*3,warna,.14+d*.05);
    if(d>=10){kabut(0,pusat,56,bulatan?56:L*.8,w2,.55);for(let i=0;i<10;i++){const a=i*.628+t,r=30+(t*60+i*13)%34;goresan(w1,1.6,[[Math.cos(a)*r,pusat+Math.sin(a)*r],[Math.cos(a)*(r+10),pusat+Math.sin(a)*(r+10)]]);}}
    if(j==='kama'&&d>=7)for(let i=0;i<6;i++){const u=(t*.9+i/6)%1,[x,y]=titik(i/6);kabut(x+u*14,y-u*24,6+d-u*5,10+d-u*6,'#0a0004',(1-u)*.85);}
  }else{c.globalCompositeOperation='lighter';
    if(d>=2&&(bulatan||j==='tessen'))for(let i=0;i<Math.min(3,d>>1);i++){c.strokeStyle=warna;c.globalAlpha=.55;c.lineWidth=1.5;c.beginPath();c.arc(0,pusat,24+i*6+d,t*(5+i)+i*2,t*(5+i)+i*2+4.2);c.stroke();}
    if(d>=3)for(let i=0;i<d*2;i++){const u=(t*.8+i*.137)%1,[x,y]=titik((i*.618)%1);c.globalAlpha=1-u;bulat(x+Math.sin(t*3+i)*6+u*8,y-u*22,1+(i%3)*.5,i%3?warna:petir);}
    if(d>=4)for(let k=0;k<2;k++){c.globalAlpha=Math.min(.85,.3+d*.07);goresan(k?petir:warna,k?1.2:3+(j==='bo'?2:0),[...Array(17)].map((_,i)=>{const[x,y]=titik(i/16);return[x+Math.sin(i*.8-t*8+k*2.4)*(6+d*.7),y];}));}
    if(d>=5){const n=4+d;for(let i=0;i<n;i++){const[x,y]=titik((i+.5)/n),u=(t*2.2+i*.37)%1,h=(8+d*2.6)*(1-u*.6),w=2+d*.45,m=x+w+Math.sin(t*9+i)*4;
        c.globalAlpha=(1-u)*.85;c.fillStyle=i%3?warna:w0;c.beginPath();c.moveTo(x-w,y);c.quadraticCurveTo(x-w,y-h*.5,m,y-h);c.quadraticCurveTo(x+w*1.6,y-h*.35,x+w,y);c.quadraticCurveTo(x,y+w,x-w,y);c.fill();}}
    if(d>=7){c.shadowColor=warna;c.shadowBlur=8;const f=Math.floor(t*14);for(let k=0;k<d-5;k++){const[x,y]=titik(Math.abs(acakT(f,k))*2);let px=x,py=y;const p=[[px,py]];
        for(let i=0;i<4;i++){px+=acakT(f+i,k+1)*(14+d*2);py+=acakT(f+i,k+9)*(14+d*2);p.push([px,py]);}c.globalAlpha=.9;goresan(petir,d>8?1.8:1.1,p);}}
  }
  c.restore();
}
function gambarSenjata(j,len,aksen,nyala,t){
  const d=drama;j=AURA[j]?j:'katana';
  auraSenjata(j,len,t,d,false);
  c.save();if(d>=3){c.shadowColor=AURA[j][d<9?1:2];c.shadowBlur=3+d*1.5;}wujud(j,len,t,d);c.restore();
  auraSenjata(j,len,t,d,true);
}
// senjata samurai berganti tiap strike
const ARSENAL=[['katana','Katana',4],['shuriken','Shuriken',-20],['kunai','Kunai',-8],['nunchaku','Nunchaku',0],['kama','Kama',0],['bo','Bo staff',6],['ropedart','Rope dart',20],['sai','Sai',-14],['chainwhip','Chain whip',24],['tessen','Gunsen / tessen',-12]];
let arah=1,putaran=1,warnaTebas='#e3153a';
function putarBalik(x,y,q,warna){ // lingkar tebasan saat berbalik
  const a=q*Math.PI*2.2;c.save();c.globalCompositeOperation='lighter';c.translate(x,y-62);c.scale(1,.3);
  c.globalAlpha=Math.sin(q*Math.PI);
  c.rotate(a);bulan(62,-2.6,.6,20,warna);bulan(58,-1.6,.6,8,'#ffffff');c.restore();
  c.save();c.globalCompositeOperation='lighter';
  for(const d of[-1,1])kabut(x+d*(14+q*40),y-3,16,6,'#b9a9b0',(1-q)*.5);c.restore();
}
function figur(s,x,o,t){
  c.save();c.globalAlpha=(s.al??1)*(o.redup??1);c.translate(x,G-s.y);c.scale(s.hadap*(o.skala||1),o.skala||1);
  c.translate(0,-70);c.rotate(s.putar*s.hadap);c.translate(0,70);
  petarung(s.pose,o,t);c.restore();
}
function ujung(s,x,len,sk){ // posisi ujung & tengah senjata di layar
  const q=s.pose,sx=q[0]+Math.sin(q[2])*44,sy=q[1]-Math.cos(q[2])*44+4,[,,hx,hy]=sendi(sx,sy,q[9],q[10],27,27,1),r=s.putar*s.hadap;
  return[1,.45].map(f=>{const X=hx+Math.sin(q[11])*len*f,Y=hy-Math.cos(q[11])*len*f+70;
    return[x+s.hadap*sk*(X*Math.cos(r)-Y*Math.sin(r)),G-s.y+sk*(X*Math.sin(r)+Y*Math.cos(r)-70)];});
}
function jejak(ambil,t,len,sk,warna){
  let a=null;
  for(let i=0;i<=10;i++){const r=ambil(t-i*.014);if(!r)break;const b=ujung(r[0],r[1],len,sk);
    if(a&&Math.hypot(a[0][0]-b[0][0],a[0][1]-b[0][1])>5){c.save();c.globalAlpha=.8*(1-i/11);c.fillStyle=i<4?'#fff':warna;
      c.beginPath();c.moveTo(...a[0]);c.lineTo(...b[0]);c.lineTo(...b[1]);c.lineTo(...a[1]);c.fill();c.restore();}
    a=b;}
}
function efek(t,base,r){
  for(const[at,j,dx,h,a,b]of fxAktif){
    if(at<r[0]||at>=r[1])continue;
    const d=t-at;if(d<0||d>.55)continue;
    const q=d/.55,out=1-Math.pow(1-q,3);c.save();c.translate(base+dx,G-h);c.lineCap='round';
    if(j==='tebas'){c.rotate(a);c.scale(1,.6);c.globalAlpha=clamp01(1-q*2.2);
      for(const[r,w,col]of[[1,.42,warnaTebas],[.97,.2,'#fff']])bulan(b*r*(1+out*.2),-2.4+out,1.1+out,b*w*(1-q),col);}
    if(j==='logam'||j==='tebas'){const n=j==='logam'?44:14;c.globalAlpha=1-q;
      if(j==='logam'){c.globalCompositeOperation='lighter';kabut(0,0,46*b,46*b,'#ff9a20',(1-q)*.8);
        for(let i=0;i<26;i++){const s=i*2.39+a,v=60+(i*53)%150,u=d*1.4,X=Math.cos(s)*v*u,Y=Math.sin(s)*v*u+260*u*u;
          c.strokeStyle=i%3?'#ffb13b':'#fff3c0';c.lineWidth=1.6;c.beginPath();c.moveTo(X,Y);c.lineTo(X-Math.cos(s)*9,Y-Math.sin(s)*9-u*9);c.stroke();}}
      for(let i=0;i<n;i++){const s=i*2.4+a,v=40+(i*37)%70,X=Math.cos(s)*v*out,Y=Math.sin(s)*v*out+q*q*60;
        c.strokeStyle=j==='logam'?(i%2?'#ffd66b':'#fff'):(i%3?'#ff4a68':'#fff');c.lineWidth=2;
        c.beginPath();c.moveTo(X,Y);c.lineTo(X-Math.cos(s)*14*(1-q),Y-Math.sin(s)*14*(1-q));c.stroke();}
      if(q<.25){c.globalAlpha=1;c.fillStyle='#fff';c.beginPath();const z=38*(1-q*4)*(j==='logam'?b:1);
        for(let i=0;i<8;i++){const s=i*.785+a,l=i%2?z*.14:z;c.lineTo(Math.cos(s)*l,Math.sin(s)*l);}c.fill();}}
    if(j==='retak'||j==='debu'){c.globalAlpha=(1-q)*.45;c.fillStyle='#cbb8ae';
      for(let i=-4;i<=4;i++){c.beginPath();c.arc(i*15*b*(.3+out),-out*(14+(i&1)*16),(4+out*8)*(1-q*.5),0,7);c.fill();}
      if(j==='retak'){c.globalAlpha=1-q;c.strokeStyle='#ffc2a8';c.lineWidth=2.5;c.beginPath();c.ellipse(0,0,out*120*b,out*18*b,0,0,7);c.stroke();
        for(let i=-3;i<=3;i++){c.fillStyle='#1b0d10';c.fillRect(i*24*out,-Math.sin(q*3.14)*(30+(i&1)*26),6,5);}}}
    if(j==='garis'&&d<.85){c.rotate(a);c.globalAlpha=1;const L=420*ease01(0,.08,d);
      c.fillStyle='#ff1f48';bilah(L,9*(1-q));c.fillStyle='#fff';bilah(L,3.5*(1-q));}
    c.restore();
  }
}
function bilah(L,w){c.beginPath();c.moveTo(-L,0);c.lineTo(0,-w);c.lineTo(L,0);c.lineTo(0,w);c.fill();}
function bulan(r,a0,a1,w,col){c.fillStyle=col;c.beginPath();
  for(let i=0;i<=18;i++){const a=lerp(a0,a1,i/18);c.lineTo(Math.cos(a)*r,Math.sin(a)*r);}
  for(let i=18;i>=0;i--){const a=lerp(a0,a1,i/18),q=r-Math.sin(Math.PI*i/18)*w;c.lineTo(Math.cos(a)*q,Math.sin(a)*q);}c.fill();}
const PEDANG=[66,72,78,84,92],NAMA=[[0,'Rookie'],[5,'Ronin'],[10,'Samurai'],[20,'Commander'],[30,'Shogun']];

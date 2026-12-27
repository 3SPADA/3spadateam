let ritual=9,putarBulan=0;
function tomoe(r){ // mitsudomoe: tiga koma berputar
  for(let i=0;i<3;i++){c.save();c.rotate(i*Math.PI*2/3);c.beginPath();
    c.arc(0,-r*.48,r*.25,Math.PI*.5,Math.PI*1.5,false);
    c.bezierCurveTo(r*.55,-r*.78,r*.92,-r*.34,r*.84,r*.24);
    c.bezierCurveTo(r*.62,-r*.18,r*.4,-r*.28,0,-r*.23);c.fill();c.restore();}
}
let info={tier:0,puncak:0};
let rupaBulan=null;
function buatBulan(){ // bola bulan: laut gelap, kawah bertepi terang, tepi meredup
  const S=384,k=document.createElement('canvas');k.width=k.height=S;const g=k.getContext('2d'),img=g.createImageData(S,S),d=img.data;
  const h=(x,y)=>{const v=Math.sin(x*127.1+y*311.7)*43758.5453;return v-Math.floor(v);};
  const n=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,a=u*u*(3-2*u),b=v*v*(3-2*v);return lerp(lerp(h(i,j),h(i+1,j),a),lerp(h(i,j+1),h(i+1,j+1),a),b);};
  const fbm=(x,y)=>n(x,y)*.5+n(x*2.1,y*2.1)*.25+n(x*4.3,y*4.3)*.15+n(x*9,y*9)*.1;
  const kawah=[...Array(34)].map((_,i)=>[h(i,1)*1.7-.85,h(i,2)*1.7-.85,.025+Math.pow(h(i,3),3)*.14]);
  for(let y=0,i=0;y<S;y++)for(let x=0;x<S;x++,i+=4){
    const X=(x-192)/190,Y=(y-192)/190,r=Math.hypot(X,Y);if(r>1.01)continue;
    const z=Math.sqrt(Math.max(0,1-r*r)),U=X/(.55+z*.45),V=Y/(.55+z*.45);
    let l=.92-ease01(.45,.62,fbm(U*2.1+7,V*2.1+3))*.34+(fbm(U*7,V*7)-.5)*.3;
    for(const[a,b,w]of kawah){const e=Math.hypot(U-a,V-b)/w;if(e<1.35){const arahT=((U-a)+(V-b))/(w*1.4);
      l+=e<1?-.09-arahT*.16*e:(1.35-e)*.5*(.3+arahT*.4);}}
    l*=(.5+.5*Math.pow(z,.45))*(1.04-.16*(X+Y));
    d[i]=Math.min(255,255*l);d[i+1]=Math.max(0,150*l*l-18);d[i+2]=Math.max(0,120*l*l-10);d[i+3]=255*clamp01((1-r)*95+.5);
  }
  g.putImageData(img,0,0);return k;
}
const TEMA=[ // warna langit, torii, pendar bulan, partikel
 ['#25406e','#6b2a2c','#8fa8ff','#cfd8ff'],['#7a1f4a','#a3232a','#ff4060','#ff9db4'],['#9a2a08','#c4321c','#ff6a20','#ffb13b'],
 ['#2a1470','#5a2a8c','#7a5cff','#9fd8ff'],['#8a6410','#d99a22','#ffd45a','#ffe9a0']];
function torii(x,y,tier){
  const[,warna,pendar]=TEMA[tier];kabut(x,y-110,190,130,pendar,.12+tier*.03);
  for(const d of[-1,1]){bentuk(warna,`M${x+d*118-9} ${y}L${x+d*106-7} ${y-172}h14L${x+d*118+9} ${y}Z`,'#14060a');bentuk('#17101a',`M${x+d*118-13} ${y}h26v-14h-26Z`);}
  bentuk(warna,`M${x-142} ${y-140}h284v13h-284ZM${x-7} ${y-170}h14v30h-14Z`,'#14060a');
  bentuk(warna,`M${x-168} ${y-190}Q${x} ${y-166} ${x+168} ${y-190}L${x+160} ${y-170}Q${x} ${y-152} ${x-160} ${y-170}Z`,'#14060a');
  bentuk('#17101a',`M${x-176} ${y-201}Q${x} ${y-176} ${x+176} ${y-201}L${x+168} ${y-190}Q${x} ${y-166} ${x-168} ${y-190}Z`);
}
function topeng5(tier,t){ // topeng profil, menghadap +x, koordinat kepala
  const isi=(col,d)=>{c.fillStyle=col;c.fill(new Path2D(d));},garis=(col,w,d)=>{c.strokeStyle=col;c.lineWidth=w;c.stroke(new Path2D(d));};
  if(tier>=2){const api=['','','#cfe6ff','#6a5cff','#8f7cff'][tier];c.save();c.globalCompositeOperation='lighter';
    for(let i=0;i<7;i++){const u=(t*(tier>2?1.3:.6)+i/7)%1;kabut(-4-u*20+Math.sin(t*5+i)*3,-10-u*(16+tier*3),7*(1-u)+2,10*(1-u)+3,api,(1-u)*.65);}c.restore();}
  if(tier>=2){const zirah=['#8c1f1c','#17161f','#2a2350'][tier-2];
    for(let i=0;i<3;i++){isi(zirah,`M${-3-i} ${-16+i*5}L${-13-i*2} ${-12+i*5}v5L${-3-i} ${-11+i*5}Z`);garis('#d6a945',.8,`M${-13-i*2} ${-7+i*5}L${-3-i} ${-11+i*5}`);}
    isi(zirah,'M-9 -16Q-8 -28 2 -28Q10 -27 11 -19Z');garis('#d6a945',1.3,'M-9 -16L12 -19');}
  const muka=['#7a5230','#a3241f','#b52a20','#23222e','#f1ead8'][tier];
  isi(muka,'M2 -20Q9 -21 11 -16L10 -14L14 -10L10 -9L12 -6Q10 -1 4 -2Q0 -6 0 -13Z');
  garis(tier>2?'#d6a945':'#2a1208',.7,'M3 -18L10 -15M4 -10Q7 -8 10 -9M2 -13Q3 -6 6 -3');
  isi(tier===0||tier===4?'#fff':'#0a0508','M5 -15L10 -14L7 -12Z');
  isi('#150608','M6 -7L12 -6.5L8 -4Z');
  if(tier)isi('#f6efdc','M7 -7l1.5 3l1 -2.8ZM10 -6.8l1 2.2l.8 -2.2Z');
  if(!tier)garis('#c8a878',1,'M1 -14Q-6 -12 -9 -15M1 -6Q-4 -4 -8 1');
  if(tier===1)isi('#e8d3a8','M5 -20Q5 -28 11 -31Q8 -25 9 -20Z');
  if(tier===2)isi('#d6a945','M4 -23Q3 -36 14 -41Q9 -32 10 -23Z');
  if(tier===3)isi('#e0b44a','M5 -23Q-3 -34 -2 -44L2 -36Q4 -30 8 -26Q10 -38 18 -42Q14 -32 11 -23Z');
  if(tier===4){isi('#ffd86a','M3 -24Q-12 -30 -10 -46Q-4 -35 0 -34Q-3 -44 4 -52Q5 -40 9 -36Q11 -44 19 -47Q14 -36 12 -22Z');
    bulat(8,-24,2.4,'#9fe8ff');
    if(Math.sin(t*23)>.3)garis('#fff3a0',1,'M-14 -30l6 5l-4 3l9 8M14 -34l5 7l-4 2l6 9');}
}
function bulanFx(gx){
  const{tier,puncak}=info,mx=470+gx,my=138,R=104;
  kabut(mx,my,190+puncak*50+tier*8,190+puncak*50+tier*8,'#ff2038',.22+tier*.03+puncak*.3);
  kabut(mx,my,134,134,'#ff6a50',.35);
  if(!rupaBulan)rupaBulan=buatBulan();
  c.drawImage(rupaBulan,mx-R,my-R,R*2,R*2);
  for(let i=0;i<3;i++){const u=(jam*.12+i/3)%1;c.save();c.globalAlpha=(1-u)*.3;c.strokeStyle=TEMA[tier][2];c.lineWidth=7*(1-u);c.shadowColor=TEMA[tier][2];c.shadowBlur=18;c.beginPath();c.arc(mx,my,R+4+u*48,0,7);c.stroke();c.restore();}
  for(let i=0;i<4;i++){const x=mx-220+(jam*(7+i*3)+i*131)%440;kabut(x,my-55+i*38,85,9+i*2,'#1a0c26',.55);}
}
function suasana(tier,dt){
  ritual+=dt;
  const puncak=ease01(0,.5,ritual)*(1-ease01(2.6,4,ritual)),level=(tier+1)/5;
  putarBulan+=dt*((sudahAbsen?.35:0)+puncak*(3+tier*1.5));
  info={tier,puncak};
  const merah=(tier*.11+puncak*(.2+level*.3))*(sudahAbsen||tier?1:0);
  c.save();
  const[langitW,,,debu]=TEMA[tier];
  c.globalCompositeOperation='color';c.globalAlpha=.38;c.fillStyle=langitW;c.fillRect(-60,-60,1020,480);
  c.globalCompositeOperation='multiply';c.globalAlpha=Math.min(.45,merah*.6);c.fillStyle=langitW;c.fillRect(-60,-60,1020,480);
  for(let i=0;i<60;i++){ // 0 kunang-kunang, 1 kelopak, 2 bara, 3 hujan, 4 cahaya emas
    const v=[.02,.07,.11,1.3,.05][tier]*(1+(i%4)*.2),u=(jam*v+i*.618)%1,naik=tier===2||tier===4||!tier;
    const x=(i*157+(tier===1?jam*30:0)+Math.sin(jam+i)*12)%900,y=naik?G-u*(tier?260:90):u*G;
    c.globalCompositeOperation=tier===1?'source-over':'lighter';c.globalAlpha=Math.sin(u*Math.PI)*.85;
    if(tier===3){c.strokeStyle=debu;c.lineWidth=1;c.beginPath();c.moveTo(x,y);c.lineTo(x-7,y+24);c.stroke();}
    else{c.fillStyle=debu;c.beginPath();c.ellipse(x,y,tier===1?4:1.8,tier===1?2.2:1.8,jam*2+i,0,7);c.fill();}
  }
  c.globalCompositeOperation='lighter';
  if(tier>=2)for(let i=0;i<tier*5;i++){const u=(jam*(.05+(i%3)*.02)+i*.317)%1,x=(i*197)%900,y=G+8-u*(90+tier*20),z=3+(i%4)*1.6;
    c.globalAlpha=Math.sin(u*Math.PI)*.85;c.fillStyle='#16060b';c.save();c.translate(x,y);c.rotate(jam+i);
    c.fillRect(-z,-z*.7,z*2,z*1.4);c.restore();} // batu terangkat
  if(tier>=3&&!diam){const f=jam*(tier-2)*.45,n=Math.floor(f);
    if(f%1<.09){let x=80+(n*337)%740,y=-10;c.globalAlpha=.85;c.strokeStyle='#ffd0d6';c.lineWidth=2;
      c.shadowColor='#ff1030';c.shadowBlur=14;c.beginPath();c.moveTo(x,y);
      for(let i=1;i<8;i++){x+=((n*i*53)%41)-20;y+=24;c.lineTo(x,y);}c.stroke();}}
  c.restore();
}

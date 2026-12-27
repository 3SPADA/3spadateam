let strike=0,duel=null,jalan=null,jam=0,lalu=0,beku=0,xLama=130,langkah=0,bobot=0,arahJalan=1;
document.getElementById('isi').style.transition='none';
const diam=matchMedia('(prefers-reduced-motion: reduce)').matches,tombol=document.getElementById('btn-hadir');
// ===== aura evolusi =====
const WARNA_AURA=[['#8f97b8','#dfe4ff'],['#d3122f','#ff6b6b'],['#ff3b14','#ffb13b'],['#8a2bff','#5ce1ff'],['#ffb000','#fff3b0']];
let tierLama=-1,ledak=9;
function lidah(x,y,w,h,geser,col){ // lidah api
  c.fillStyle=col;c.beginPath();c.moveTo(x-w,y);
  c.quadraticCurveTo(x-w,y-h*.5,x+geser,y-h);c.quadraticCurveTo(x+w*.6,y-h*.45,x+w,y);
  c.quadraticCurveTo(x,y+w*.6,x-w,y);c.fill();
}
function kabut(x,y,rx,ry,col,al){ // gumpalan lembut tanpa tepi
  if(al<=0)return;c.save();c.translate(x,y);c.scale(rx,ry);const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,col);g.addColorStop(.45,col+'66');g.addColorStop(1,col+'00');
  c.globalAlpha=al;c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}
function aura(x,y,angka,tier,t,depan){
  const[a,b]=WARNA_AURA[tier],kuat=.5+.5*Math.min(1,angka/30);
  c.save();c.globalCompositeOperation='lighter';c.translate(x,y);
  if(!depan&&tier){
    kabut(0,-72,38+tier*8,88+tier*10,a,(.2+tier*.025)*(1+.08*Math.sin(t*2.4)));
    for(let i=0,n=8+tier*4;i<n;i++){const u=(t*(.42+(i%4)*.05)+i*.618)%1,
      px=((i*47)%53-26)*(1+tier*.12)*(1-u*.5)+Math.sin(t*2+i+u*4)*7;
      kabut(px,-8-u*(100+tier*24),(9+tier*1.5)*(1-u*.7),(20+tier*5)*(1-u*.5),i%4?a:b,Math.sin(u*Math.PI)*.2*kuat);}
    if(tier>=4){kabut(0,-150,30,230,a,.22);kabut(0,-118,62,62,b,.14);}
  }
  if(tier>=2){kabut(0,2,48+tier*10,9+tier*2,a,depan?.12:.3);
    c.strokeStyle=a;c.lineWidth=1.2;
    for(let r=0;r<tier-1;r++){const u=(t*.45+r/(tier-1))%1;c.globalAlpha=Math.sin(u*Math.PI)*.5;
      c.beginPath();c.ellipse(0,2,26+u*56,5+u*11,0,depan?0:Math.PI,depan?Math.PI:Math.PI*2);c.stroke();}}
  if(depan){
    for(let i=0,n=[4,7,11,14,20][tier];i<n;i++){const u=(t*(.22+(i%5)*.04)+i*.381)%1,
      px=((i*73)%97-48)*(.7+tier*.13)+Math.sin(t*1.8+i)*7;
      kabut(px,-u*(70+tier*30),2+tier*.5,2+tier*.5,b,Math.sin(u*Math.PI)*.75*kuat);}
    if(tier===3){c.strokeStyle=b;c.lineWidth=.9;c.lineJoin='round';
      for(let i=0;i<2;i++){const f=t*5+i*.5,k=Math.floor(f)*7+i*13;let px=((k*53)%60)-30,py=-((k*31)%120)-10;
        c.globalAlpha=Math.sin((f%1)*Math.PI)*.6;c.beginPath();c.moveTo(px,py);
        for(let j=1;j<5;j++){px+=((k*j*29)%17)-8;py+=7;c.lineTo(px,py);}c.stroke();}}
    if(tier>=4)for(let i=0;i<5;i++){const s=t*.9+i*1.257,px=Math.cos(s)*62,py=-86+Math.sin(s)*14;
      kabut(px,py,10,30,a,.35);c.save();c.translate(px,py);c.rotate(.1*Math.cos(s));
      c.globalAlpha=.3+.35*(Math.sin(s)+1)/2;c.fillStyle=b;bulanPedang(.9);c.restore();}
  }
  c.restore();
}
function bulanPedang(w){c.beginPath();c.moveTo(0,-26);c.lineTo(w*2.6,-16);c.lineTo(w,16);c.lineTo(-w,16);c.lineTo(-w*2.6,-16);c.fill();c.fillRect(-7,14,14,2.5);}
function ledakanNaik(x,y,tier,dt){ // saat naik rank
  if(tierLama>=0&&tier>tierLama)ledak=0;tierLama=tier;
  if(ledak>=1)return;ledak+=dt;const q=clamp01(ledak),[a,b]=WARNA_AURA[tier];
  c.save();c.globalCompositeOperation='lighter';c.translate(x,y);c.globalAlpha=1-q;c.strokeStyle=b;c.lineWidth=5*(1-q)+1;
  c.beginPath();c.ellipse(0,0,q*200,q*34,0,0,7);c.stroke();
  c.fillStyle=a;c.fillRect(-40*(1-q),-360,80*(1-q),360);c.restore();
}
// ===== idle hidup, dialog, kamera =====
let sudahAbsen=false,jamIdle=0,kam={z:1,x:450,y:180};
// gerak diam: [detik, perubahan {indeks pose: nilai}]; selalu berawal & berakhir di posisi berdiri
const BERDIRI=[0,-74,.04,-13,0,15,0,-5,-72,17,-73,2.35,0,0,0];
const GERAK=[
 [[0,{}],[1.2,{0:-5,1:-72.5,2:.01,14:.04}],[2.6,{0:4,2:.07,14:-.03}],[3.8,{}]], // pindah tumpuan
 [[0,{}],[.9,{14:-.22,2:-.01}],[1.7,{14:-.2}],[2.7,{14:.22,2:.08,0:3}],[3.4,{14:.18}],[4.3,{}]], // melirik sekitar
 [[0,{}],[1,{9:30,10:-108,11:1.45,14:.12,7:14,8:-100,2:.08}],[2.4,{9:33,10:-112,11:1.3,14:.16,7:18,8:-104,2:.1}],[3.4,{}]], // periksa bilah
 [[0,{}],[.8,{9:6,10:-108,11:-.85,7:-8,2:-.03,14:-.08,0:-3}],[2.8,{9:7,10:-110,11:-.9,7:-9,2:-.04,14:.05}],[3.7,{}]], // pedang di bahu
 [[0,{}],[.7,{1:-64,2:.14,3:-30,5:28,7:14,8:-94,9:12,10:-150,11:-.75}],[1.15,{1:-60,2:.36,3:-30,5:28,0:8,7:18,8:-70,9:46,10:-64,11:2.05}],[1.9,{1:-61,2:.3,3:-30,5:28,0:7,9:44,10:-66,11:2.1}],[3,{}]], // latihan tebasan
 [[0,{}],[1.1,{7:-10,8:-158,9:20,10:-160,11:1.57,2:-.16,14:-.12,1:-75}],[2,{7:-14,8:-154,9:16,10:-158,11:1.5,2:-.2,14:-.14}],[3.2,{}]], // regangkan badan
 [[0,{}],[.6,{7:-22,8:-144,14:.06}],[1,{7:-4,8:-152}],[1.4,{7:-24,8:-145}],[1.8,{7:-6,8:-151}],[2.8,{}]]]; // melambai
const TEKS={belum:['Halo! Kamu belum absen hari ini, lho.','Ayo tekan "Saya Hadir", musuhnya sudah antre!','Aku nungguin kamu dari tadi.'],
  sudah:['Mantap! Absenmu sudah tercatat.','Makasih sudah hadir hari ini!','Besok datang lagi, ya!']};
let aksi={n:0,mulai:0,urut:0,lalu:9};
function idle(s){
  if(jamIdle<aksi.mulai-1.5){aksi={n:0,mulai:.8,urut:0,lalu:0};} // baru kembali diam
  let G0=GERAK[aksi.n],u=jamIdle-aksi.mulai;
  if(u>G0[G0.length-1][0]+.9){let n;do n=Math.floor(Math.random()*GERAK.length);while(n===aksi.n);
    aksi={n,mulai:jamIdle,urut:aksi.urut+1};G0=GERAK[n];u=0;}
  let i=0;while(i<G0.length-2&&u>=G0[i+1][0])i++;
  const A=G0[i],B=G0[i+1],r=clamp01((u-A[0])/(B[0]-A[0]));
  const q=BERDIRI.map((v,j)=>{const w=halus(clamp01(r*1.22-.22*(TUNDA[j]??1)));return lerp(A[1][j]??v,B[1][j]??v,w);});
  const n1=Math.sin(jam*2.4),n2=Math.sin(jam*.73)+Math.sin(jam*1.31)*.5; // napas & goyang alami
  q[0]+=n2*1.3;q[1]+=n1*.8+Math.abs(n2)*.4;q[2]+=n1*.012;q[8]+=n1*1.2;q[10]+=Math.sin(jam*2.4-.5)*1.2;q[11]+=Math.sin(jam*1.1)*.035;q[14]+=Math.sin(jam*.47)*.035;
  const masuk=halus(clamp01(jamIdle/.8));s.pose=q.map((v,j)=>lerp(s.pose[j]??0,v,masuk));
  const teks=TEKS[sudahAbsen?'sudah':'belum'],h=new Date().getHours(),salam=h<11?'Selamat pagi! ':h<15?'Selamat siang! ':h<18?'Selamat sore! ':'Selamat malam! ';
  return aksi.urut%2===0&&u>.4&&u<3.4?[(aksi.urut?'':salam)+teks[(aksi.urut/2)%3],Math.min(1,(u-.4)*4,(3.4-u)*4)]:null;
}
function balon(x,y,teks,al){
  c.save();c.font='600 14px system-ui,sans-serif';
  const baris=[''];for(const k of teks.split(' ')){const i=baris.length-1,coba=(baris[i]+' '+k).trim();
    if(c.measureText(coba).width>220&&baris[i])baris.push(k);else baris[i]=coba;}
  const w=Math.max(...baris.map(b=>c.measureText(b).width))+24,h=baris.length*18+16;
  const kiri=Math.max(8,Math.min(892,x-w/2+40)),atas=Math.max(8,y-h);
  c.globalAlpha=al;c.fillStyle='#fdf6ee';c.beginPath();c.roundRect(kiri,atas,w,h,12);c.fill();
  c.beginPath();c.moveTo(x+4,atas+h-1);c.lineTo(x+22,atas+h-1);c.lineTo(x+6,atas+h+11);c.fill();
  c.fillStyle='#1b0d14';c.textBaseline='top';baris.forEach((b,i)=>c.fillText(b,kiri+12,atas+9+i*18));c.restore();
}
// ===== bulan tomoe & suasana =====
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
    for(let i=0;i<7;i++){const u=(t*(tier>2?1.3:.6)+i/7)%1;kabut(-4-u*20+Math.sin(t*2+i)*3,-20-u*50,3+u*8,8+u*15,api,(1-u)*.3);}
    c.restore();}
  if(tier===0)return;
  const col=['','#7a121f','#8d1824','#a06a22','#d2a02e'][tier];
  isi('#171017','M-18 -12Q-22 -26 -10 -34Q8 -43 20 -28L18 -9L6 -1Z');
  isi(col,'M-20 -15L-21 -28L-10 -37L3 -33L17 -24L12 -17L1 -23L-7 -14Z');
  garis('#0a070b',2,'M-18 -15L-19 -27L-8 -36L4 -32L16 -23');
  if(tier>=2){isi('#0d0b12','M-16 -7L-19 3L-8 9L5 3L16 -4L17 -13L6 -9L-5 -2Z');garis('#d6b0a0',.9,'M-12 0L-4 4L7 0L14 -6');}
  if(tier>=3){c.save();c.globalAlpha=.9;isi('#b7985b','M-16 -23L-30 -31L-21 -9L-14 -13Z');isi('#b7985b','M10 -25L28 -33L19 -8L12 -12Z');c.restore();}
  if(tier===4){isi('#e2bc61','M-18 -36L-20 -50L-11 -41L-4 -58L2 -42L11 -53L14 -36Z');isi('#4b1b22','M-11 -44L-4 -51L-1 -41Z');}
}
function bulanFx(x){
  if(!rupaBulan)rupaBulan=buatBulan();
  c.save();c.translate(x,112);c.globalAlpha=.95;
  const r=51;c.shadowColor='#ffc4ae';c.shadowBlur=34;
  c.drawImage(rupaBulan,-r,-r,r*2,r*2);c.shadowBlur=0;
  c.globalCompositeOperation='source-atop';c.fillStyle='rgba(120,15,32,.17)';c.beginPath();c.arc(0,0,r,0,7);c.fill();
  c.globalCompositeOperation='source-over';c.strokeStyle='#ffd0bd55';c.lineWidth=1.1;c.beginPath();c.arc(0,0,r,0,7);c.stroke();
  c.translate(0,0);c.rotate(putarBulan);c.globalCompositeOperation='multiply';c.fillStyle='#8f2630';c.beginPath();c.arc(0,0,24,0,7);c.fill();
  c.globalCompositeOperation='screen';c.fillStyle='#d6ac8b';tomoe(24);c.restore();
}
const objekSenja=[...Array(22)].map((_,i)=>[120+acak(i+8)*720,205+acak(i+48)*115,8+acak(i+80)*12]);
function hujanBintang(t){for(let i=0;i<9;i++){const q=(t*.045+i/9)%1,x=900-q*1100,y=40+i*29+Math.sin(t+i)*4;c.save();c.globalAlpha=Math.sin(q*Math.PI)*.6;c.strokeStyle='#ff9a8e';c.lineWidth=1;c.beginPath();c.moveTo(x,y);c.lineTo(x-28,y+13);c.stroke();c.restore();}}
let musim=0;
function latar(t){
  c.save();c.fillStyle=grad(0,H,TEMA[tier][0],'#0a0712');c.fillRect(0,0,W,H);
  bulanFx(135+Math.sin(t*.04)*5);hujanBintang(t);
  for(let i=0;i<4;i++)awan((i*270+t*(3+i))%1000-50,60+acak(i+30)*90,.5+acak(i+60)*.4,'#21172f');
  for(let i=0;i<3;i++)burung((t*13+i*80)%1000-50,78+i*14+Math.sin(t+i)*4,6,Math.sin(t*4+i)*4);
  taruh(gunung,.10);taruh(hutan[0],.22);taruh(hutan[1],.42);taruh(puri,.58);
  torii(465+geser*.72,G,info.tier);
  taruh(depan,.92);
  // kilau api dari lentera
  for(let i=0;i<4;i++){const x=200+i*165+geser*.8,y=G-28,n=.7+Math.sin(t*7+i)*.1,g=c.createRadialGradient(x,y,1,x,y,52);
    g.addColorStop(0,`rgba(255,156,72,${n*.25})`);g.addColorStop(1,'rgba(255,94,48,0)');c.fillStyle=g;c.fillRect(x-52,y-52,104,104);}
  c.restore();
}
function kabutLembah(t){c.save();c.globalAlpha=.2;c.fillStyle=grad(245,350,'#b6bdde44','#a4a1c900');for(let i=0;i<3;i++){const y=270+i*24+Math.sin(t*.2+i)*8;c.fillRect(0,y,W,17);}c.restore();}
function latarUtuh(t){latar(t);kabutLembah(t);}
function daunJatuh(t){for(let i=0;i<19;i++){const depth=.5+acak(i+501)*.9,speed=14+acak(i+601)*30,y=((acak(i+701)*420+t*speed)%420)-25,drift=Math.sin(t*(.7+acak(i+801)*.8)+i*1.7)*23,x=((acak(i+901)*1020+drift+t*(7+depth*9))%1020)-60,size=2.3+depth*3.7;
  c.save();c.translate(x,y);c.rotate(Math.sin(t*1.5+i*2)*.8+t*(.3+depth*.35));c.scale(1,Math.max(.28,Math.abs(Math.cos(t*2+i))*.9));c.fillStyle=['#ed2438','#b90e27','#ff4a43','#d91b31'][i%4];c.beginPath();c.moveTo(0,-size*1.5);c.quadraticCurveTo(size*.35,-size*.5,size*1.5,-size*.25);c.quadraticCurveTo(size*.45,size*.1,0,size*1.5);c.quadraticCurveTo(-size*.4,size*.25,-size*1.5,-size*.2);c.quadraticCurveTo(-size*.35,-size*.4,0,-size*1.5);c.fill();c.restore();}}
function atmosfer(t){daunJatuh(t);for(let i=0;i<16;i++){const x=(acak(i)*900+Math.sin(t+i)*18+t*6)%900,y=330-(acak(i+50)*300+t*(12+acak(i)*22))%300;c.save();c.shadowColor='#ff8a3a';c.shadowBlur=6;bulat(x,y,.7+acak(i+3)*1.4,`rgba(255,${150+i*2},80,${.35+.45*Math.abs(Math.sin(t*2+i))})`);c.restore();}}
function frame(ms){requestAnimationFrame(frame);const dt=Math.min(.05,lalu?(ms-lalu)/1000:0);lalu=ms;jam+=dt*(beku>0?0:1);gambar(dt);}
// ===== sambungan ke sistem absen =====
let kirimAbsen=null;
const pesan=teks=>document.getElementById('pesan').textContent=teks||'';
const angkaSah=n=>Math.max(0,Math.floor(Number(n)||0));
function atur(data){ // tampilkan keadaan dari server: {strike, sudahAbsen}
  strike=angkaSah(data.strike);sudahAbsen=!!data.sudahAbsen;duel=null;jalan=null;beku=0;jamIdle=0;ritual=9;
  tombol.disabled=sudahAbsen||!kirimAbsen;tombol.textContent=sudahAbsen?'Sudah absen hari ini':'Saya Hadir';pesan('');
}
tombol.onclick=async()=>{
  if(duel||jalan||sudahAbsen||!kirimAbsen)return;
  tombol.disabled=true;tombol.textContent='Menyimpan…';pesan('');
  try{
    const hasil=await kirimAbsen(),baru=angkaSah(hasil&&hasil.strike);
    if(!baru)throw new Error('strike kosong');
    strike=baru;sudahAbsen=true;jalan={t:0,dari:baru-1,lama:1.8};tombol.textContent='Strike tercatat';
  }catch(e){console.error(e);tombol.disabled=false;tombol.textContent='Saya Hadir';pesan('Absen belum tersimpan. Coba tekan lagi.');}
};
window.SamuraiStrike={atur,sibuk:()=>!!(duel||jalan),async hubungkan({muat,absen}){
  kirimAbsen=absen;
  try{atur(await muat());}catch(e){console.error(e);pesan('Data strike gagal dimuat. Muat ulang halaman.');}
}};
/* Sambungan API diatur oleh auth.js pada halaman 3SPADA. */
requestAnimationFrame(frame);

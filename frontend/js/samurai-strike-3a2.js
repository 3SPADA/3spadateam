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
  const kiri=Math.max(8,Math.min(892-w,x-w/2+40)),atas=Math.max(8,y-h);
  c.globalAlpha=al;c.fillStyle='#fdf6ee';c.beginPath();c.roundRect(kiri,atas,w,h,12);c.fill();
  c.beginPath();c.moveTo(x+4,atas+h-1);c.lineTo(x+22,atas+h-1);c.lineTo(x+6,atas+h+11);c.fill();
  c.fillStyle='#1b0d14';c.textBaseline='top';baris.forEach((b,i)=>c.fillText(b,kiri+12,atas+9+i*18));c.restore();
}
// ===== bulan tomoe & suasana =====

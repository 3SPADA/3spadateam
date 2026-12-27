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

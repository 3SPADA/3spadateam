const bd={p:0,cipr:[],g:null};
function darahBar(target,dt){ // bar berisi darah: permukaan bergelombang, menetes, muncrat saat naik
  const el=document.getElementById('isi'),W=el.clientWidth||600,H=44,d=window.devicePixelRatio||1;
  if(el.width!==Math.round(W*d)){el.width=Math.round(W*d);el.height=H*d;bd.g=null;}
  const g=bd.g||(bd.g=el.getContext('2d'));g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,W,H);
  const naik=target-bd.p;bd.p+=naik*Math.min(1,dt*8);const L=Math.max(0,Math.min(1,bd.p))*(W-6);
  const pil=w=>{g.beginPath();g.moveTo(8,0);g.arcTo(w,0,w,16,8);g.arcTo(w,16,0,16,8);g.arcTo(0,16,0,0,8);g.arcTo(0,0,w,0,8);g.closePath();};
    if(L<4)return;
  const ujungX=y=>L+Math.sin(jam*5+y*.55)*2.4+Math.sin(jam*3.1+y*1.3)*1.2;
  g.save();pil(W);g.clip();
  const w=g.createLinearGradient(0,0,0,16);w.addColorStop(0,'#e3142f');w.addColorStop(.45,'#a5041c');w.addColorStop(1,'#4d000c');
  g.fillStyle=w;g.beginPath();g.moveTo(0,0);for(let y=0;y<=16;y+=2)g.lineTo(ujungX(y),y);g.lineTo(0,16);g.fill();
  g.beginPath();g.rect(0,0,L,16);g.clip();
  for(let i=0;i<16;i++){const x=(i*67+jam*(8+i%4*5))%Math.max(L,1),y=4+(i*7)%10+Math.sin(jam*2+i),r=1+(i%3);
    g.fillStyle=i%2?'#ff4a5e55':'#2a000699';g.beginPath();g.ellipse(x,y,r*2.2,r,0,0,7);g.fill();}
  g.fillStyle='#ffffff55';g.beginPath();g.ellipse(L/2,3,Math.max(0,L/2-6),1.3,0,0,7);g.fill();
  g.restore();
  for(let i=0;i<9;i++){const x=12+(i*97+31)%Math.max(W-24,1);if(x>L-4)continue; // tetesan
    const u=(jam*(.22+(i%3)*.07)+i*.37)%1,p=Math.min(1,u/.65),len=3+p*(6+(i%4)*2),jatuh=u>.65?(u-.65)/.35:0;
    g.fillStyle='#8f0318';g.beginPath();g.moveTo(x-4,14);g.quadraticCurveTo(x-1,16,x-1.3,14+len*(1-jatuh*.6));g.lineTo(x+1.3,14+len*(1-jatuh*.6));g.quadraticCurveTo(x+1,16,x+4,14);g.fill();
    g.beginPath();g.arc(x,14+len*(1-jatuh*.6),2.2*(1-jatuh*.5),0,7);g.fill();
    if(jatuh){g.globalAlpha=1-jatuh;g.beginPath();g.ellipse(x,14+len+jatuh*jatuh*18,1.8,2.8,0,0,7);g.fill();g.globalAlpha=1;}}
  if(naik>.002&&!diam)for(let i=0;i<3;i++)bd.cipr.push({x:L,y:4+Math.random()*9,vx:20+Math.random()*90,vy:-60+Math.random()*90,u:0});
  bd.cipr=bd.cipr.filter(a=>(a.u+=dt)<.6);
  for(const a of bd.cipr){a.x+=a.vx*dt;a.y+=a.vy*dt;a.vy+=220*dt;g.globalAlpha=1-a.u/.6;g.fillStyle='#d80b28';g.beginPath();g.arc(a.x,a.y,2.4*(1-a.u),0,7);g.fill();}
  g.globalAlpha=1;
}
function proyektil(t,base,dasar,o){
  const j=o.senjata,mode=LEMPAR[j];if(!mode)return;
  for(const m of MUSUH_J){
    const lepas=m.kena-TERBANG;if(t<=lepas||t>=m.kena+.25)continue;
    const tujuan=[dasar+nilai(m.k,m.kena).x,G-88*(m.besar||1)],asalPada=u=>{const h=nilai(heroAktif,u);return ujung(h,base+h.x,0,1)[0];};
    if(mode===1){ // lemparan: tiga shuriken menyebar, atau satu kunai lurus
      if(t>m.kena)continue;const asal=asalPada(lepas);
      for(const off of j==='shuriken'?[-1,0,1]:[0]){
        const q=clamp01((t-lepas)/TERBANG),x=lerp(asal[0],tujuan[0],q),y=lerp(asal[1],tujuan[1]+off*16,q)-Math.sin(q*3.14)*off*14,sudut=Math.atan2(tujuan[1]-asal[1],tujuan[0]-asal[0]);
        c.save();c.globalCompositeOperation='lighter';goresan(AURA[j][drama<5?0:1],3+drama*.4,[[lerp(x,asal[0],.3),lerp(y,asal[1],.3)],[x,y]]);c.restore();
        c.save();c.translate(x,y);
        if(j==='shuriken'){c.scale(.8,.8);c.translate(0,0);c.rotate(t*30);c.translate(0,22);}else{c.rotate(sudut+Math.PI/2);c.translate(0,28);}
        gambarSenjata(j,64,o.aksen,o.nyala,t);c.restore();}
    }else{ // lecutan: ujung melesat lalu ditarik kembali
      const asal=asalPada(t),q=t<m.kena?1-Math.pow(1-(t-lepas)/TERBANG,3):1-(t-m.kena)/.25,
        x=lerp(asal[0],tujuan[0],q),y=lerp(asal[1],tujuan[1],q),sudut=Math.atan2(y-asal[1],x-asal[0]),
        titik=[...Array(23)].map((_,i)=>{const u=i/22,w=Math.sin(u*14-t*30)*Math.sin(u*3.14)*(t<m.kena?9:18);return[lerp(asal[0],x,u),lerp(asal[1],y,u)+w];});
      c.save();c.shadowColor=AURA[j][1];c.shadowBlur=6+drama;
      if(j==='chainwhip')rantai(titik);else goresan('#6d6678',3,titik);
      if(drama>=4)goresan(AURA[j][drama<9?1:2],1.5,titik);
      c.translate(x,y);c.rotate(sudut+Math.PI/2);poli('#e4e0ee',0,-14,7,2,0,11,-7,2);
      if(j==='ropedart')kain(0,9,20,5,'#c22038',t,.8);
      c.restore();
    }
  }
}
// Renderer dibatasi 30 FPS. Canvas berhenti saat tab tersembunyi
// atau arena berada di luar viewport.
let frameRenderTerakhir=0,rafBerjalan=false,stageTerlihat=true;
function jadwalkanFrame(){
  if(rafBerjalan||document.hidden||!stageTerlihat)return;
  rafBerjalan=true;
  requestAnimationFrame(frame);
}
function frame(ms){
  rafBerjalan=false;
  if(document.hidden||!stageTerlihat)return;
  if(ms-frameRenderTerakhir>=32){
    const dt=Math.min(.05,lalu?(ms-lalu)/1000:0);
    lalu=ms;
    jam+=dt*(beku>0?0:1);
    gambar(dt);
    frameRenderTerakhir=ms;
  }
  jadwalkanFrame();
}
document.addEventListener('visibilitychange',()=>{
  lalu=0;frameRenderTerakhir=0;
  if(!document.hidden)jadwalkanFrame();
});
const arena=document.getElementById('samurai-stage');
if(arena&&'IntersectionObserver'in window){
  const pengamatArena=new IntersectionObserver(entries=>{
    stageTerlihat=!!(entries[0]&&entries[0].isIntersecting);
    if(stageTerlihat){lalu=0;frameRenderTerakhir=0;jadwalkanFrame();}
  },{threshold:0.01});
  pengamatArena.observe(arena);
}
// ===== sambungan ke sistem absen =====
let kirimAbsen=null;
const pesan=teks=>document.getElementById('pesan').textContent=teks||'';
const angkaSah=n=>Math.max(0,Math.floor(Number(n)||0));
function atur(data){ // tampilkan keadaan dari server: {strike, sudahAbsen, statusHariIni}
  strike=angkaSah(data.strike);
  const statusHariIni=data.statusHariIni||(data.sudahAbsen?'hadir':'');
  sudahAbsen=!!data.sudahAbsen||statusHariIni==='hadir'||statusHariIni==='izin'||statusHariIni==='libur';
  duel=null;jalan=null;beku=0;jamIdle=0;ritual=9;
  tombol.disabled=sudahAbsen||!kirimAbsen;
  tombol.textContent=statusHariIni==='libur'?'Hari libur nasional':statusHariIni==='izin'?'Hari ini tercatat izin':sudahAbsen?'Sudah absen hari ini':'Saya Hadir';
  if(typeof window.setAttendanceActionState==='function')window.setAttendanceActionState(statusHariIni);
  pesan('');
}
tombol.onclick=async()=>{
  if(duel||jalan||sudahAbsen||!kirimAbsen)return;
  tombol.disabled=true;tombol.textContent='Menyimpan…';pesan('');
  try{
    const hasil=await kirimAbsen(),baru=angkaSah(hasil&&hasil.strike);
    if(!baru)throw new Error('strike kosong');
    strike=baru;sudahAbsen=true;
    if(typeof window.setAttendanceActionState==='function')window.setAttendanceActionState('hadir');
    jalan={t:0,dari:baru-1,lama:1.8};tombol.textContent='Strike tercatat';
  }catch(e){
    console.error(e);
    if(e.status===409){tombol.disabled=true;tombol.textContent='Status sudah tercatat';}
    else{tombol.disabled=false;tombol.textContent='Saya Hadir';}
    pesan(e.message||'Absen belum tersimpan. Coba tekan lagi.');
  }
};
window.SamuraiStrike={atur,sibuk:()=>!!(duel||jalan),async hubungkan({muat,absen}){
  kirimAbsen=absen;
  try{atur(await muat());}catch(e){console.error(e);pesan('Data strike gagal dimuat. Muat ulang halaman.');}
}};
/* Ganti dua alamat di bawah dengan API kamu, lalu hapus tanda komentar:
const minta=async(url,opsi)=>{const r=await fetch(url,opsi);if(!r.ok)throw new Error(r.status);return r.json();};
SamuraiStrike.hubungkan({
  muat:()=>minta('/api/absen/strike'),             // -> {strike: 7, sudahAbsen: false}
  absen:()=>minta('/api/absen',{method:'POST'})    // -> {strike: 8}
});
*/
jadwalkanFrame();

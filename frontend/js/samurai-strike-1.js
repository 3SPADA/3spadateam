
let c = document.getElementById('cv').getContext('2d'); const layar = c, W = 900, H = 360, G = 312;
const bentuk = (isi, d, garis) => { const p = new Path2D(d); c.fillStyle = isi; c.fill(p); if (garis) { c.strokeStyle = garis; c.lineWidth = 2; c.stroke(p); } };
const bulat = (x, y, r, isi) => { c.fillStyle = isi; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const acak = i => { const v = Math.sin(i * 91.7) * 4375.8; return v - Math.floor(v); };

function awan(x, y, s, warna) { c.fillStyle = warna; c.beginPath(); [[0,0,18],[24,-8,24],[52,-2,20],[76,4,13],[-22,5,12]].forEach(([a,b,r]) => c.ellipse(x+a*s, y+b*s, r*s*1.5, r*s*.7, 0, 0, 7)); c.fill(); }
function pagoda(x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  for (let i = 0; i < 3; i++) { const w = 34 - i*7, t = -i*24;
    bentuk('#8c1f22', `M${-w*.6} ${t}v-17h${w*1.2}v17Z`);
    c.fillStyle = '#ffb347'; for (let k = -1; k <= 1; k++) c.fillRect(k*w*.32 - 3, t - 13, 6, 9);
    bentuk('#1d2036', `M${-w-8} ${t-14}Q${-w*.6} ${t-18} ${-w*.45} ${t-27}H${w*.45}Q${w*.6} ${t-18} ${w+8} ${t-14}Z`, '#0b0c16'); }
  bentuk('#1d2036', 'M-2 -75h4v-22h-4Z'); c.restore();
}
// tiap lapisan dirender sekali; blur dibakar di awal supaya ringan
const kanvas = () => { const o = document.createElement('canvas'); o.width = W + 80; o.height = H; return o; };
function lapis(blur, gambar) {
  const tajam = kanvas(), lama = c; c = tajam.getContext('2d'); c.translate(40, 0); gambar();
  let hasil = tajam; if (blur) { hasil = kanvas(); const k = hasil.getContext('2d'); k.filter = `blur(${blur}px)`; k.drawImage(tajam, 0, 0); }
  c = lama; return hasil;
}
const grad = (y1, y2, a, b) => { const g = c.createLinearGradient(0, y1, 0, y2); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
let geser = 0;
const taruh = (l, d) => c.drawImage(l, -40 + geser*d, 0);
const langit = lapis(0, () => {
  c.fillStyle = grad(0, G, '#0b0616', '#c25a58'); c.fillRect(-40, 0, W+80, H);
  for (let i = 0; i < 110; i++) bulat(acak(i)*980 - 40, acak(i+200)*150, acak(i+400)*1.2, `rgba(255,235,230,${.25 + acak(i+5)*.6})`);
});
const gunung = lapis(2.2, () => { // dua puncak mengapit lembah tempat bulan terbit
  bentuk(grad(100, 300, '#4a527c', '#7c6488'), 'M-40 250L60 185L130 205L245 92L300 140L325 132L385 205L430 232L475 240L520 228L560 200L625 122L650 134L700 82L810 195L860 175L940 215V330H-40Z');
  bentuk('#1b1c3655', 'M245 92L300 140L325 132L385 205L430 232L340 330L270 210ZM700 82L810 195L860 175L940 215V330H760L720 190Z');
  bentuk('#f2ecf7', 'M245 92L284 126L268 122L256 140L244 118L230 134L222 116L206 128ZM700 82L737 120L720 115L710 134L696 112L682 128L676 108L662 119Z');
});
const hutan = [['#2f3a60', '#6a5578', 246, 30, 1.4], ['#111c38', '#2b2c4c', 276, 24, .5]].map(([atas, bawah, y, h, blur], k) => lapis(blur, () => {
  const g = grad(y - h, y + 60, atas, bawah); c.fillStyle = g; c.fillRect(-40, y, W+80, 90);
  for (let i = 0; i < 62; i++) { const x = i*16 - 40 + acak(i+k*50)*12, a = h*(.5 + acak(i*3+k));
    for (let j = 0; j < 3; j++) bentuk(g, `M${x-12+j*3} ${y+5-j*a*.27}L${x} ${y-a*(.45+j*.28)}L${x+12-j*3} ${y+5-j*a*.27}Z`); }
}));
const burung = (x, y, s, f) => { c.strokeStyle = '#160b18'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x-s, y-f); c.quadraticCurveTo(x-s/2, y-s/2, x, y); c.quadraticCurveTo(x+s/2, y-s/2, x+s, y-f); c.stroke(); };
const puri = lapis(0, () => {
  bentuk(grad(195, 320, '#3a3450', '#15111f'), 'M580 300L610 232Q660 205 700 222Q730 190 790 205Q850 200 940 240V320H580Z', '#0d0a14');
  for (let i = 0; i < 40; i++) { const x = 595 + acak(i+9)*300, y = 230 + acak(i+19)*70; bentuk('#ffffff0d', `M${x} ${y}l9 -3l4 14l-6 8Z`); }
  for (let i = 0; i < 60; i++) { const x = 600 + acak(i+61)*300, y = 222 + Math.sin(x*.03)*9; bulat(x, y, 3 + acak(i)*6, i%5 ? '#172a2c' : '#7a1826'); }
  pagoda(645, 222, .75); pagoda(752, 203, 1.15); pagoda(852, 224, .7);

});
const depan = lapis(0, () => {
  c.fillStyle = grad(G, H, '#46333f', '#120c12'); c.fillRect(-40, G, W+80, 48);
  for (let j = 0; j < 3; j++) for (let i = 0; i < 18; i++) { const x = i*58 - 40 + j*23, y = G + 2 + j*15, w = 50 + acak(i+j*30)*6;
    c.fillStyle = grad(y, y+13, '#5d4550', '#2a1d26'); c.fillRect(x, y, w, 12); c.fillStyle = '#ff8a7a33'; c.fillRect(x, y, w, 1.2);
    for (let k = 0; k < 5; k++) bulat(x + acak(i*7+k+j)*w, y + acak(i*3+k)*11, acak(k+i)*1.6, '#0006'); }
  c.strokeStyle = '#1d2a22'; c.lineWidth = 1.4; for (let i = 0; i < 150; i++) { const x = acak(i+300)*980 - 40; c.beginPath(); c.moveTo(x, G+2); c.quadraticCurveTo(x+2, G-5, x + acak(i)*10 - 5, G - 4 - acak(i+4)*9); c.stroke(); }
  [235, 560].forEach(x => bentuk(grad(250, G, '#6b6470', '#2b2630'), `M${x-13} ${G}h26v-6h-8v-26h6v-6h9l-20 -13l-20 13h9v6h6v26h-8Z`, '#141017'));
});
function pohon(arah) { return lapis(1.3, () => {
  c.translate(arah < 0 ? W : 0, 0); c.scale(arah, 1);
  bentuk('#22101a', 'M-40 360Q40 280 30 190Q25 110 90 80Q140 62 190 74Q120 80 80 112Q55 140 68 210Q75 300 110 360Z', '#10060a');
  c.strokeStyle = '#ff6a5540'; c.lineWidth = 1.5; for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(38+i*5, 340-i*6); c.bezierCurveTo(52+i*4, 270, 28+i*5, 170, 82+i*6, 96+i*2); c.stroke(); }
  for (let i = 0; i < 190; i++) { c.save(); c.translate(acak(i)*220 - 30, 5 + acak(i+80)*118); c.rotate(acak(i+7)*6); c.fillStyle = ['#e0192d','#8d0b1c','#ff4438','#b20f22'][i%4]; c.beginPath();
    for (let k = 0; k < 10; k++) { const q = k % 2 ? 3.5 : 10, a = k*.628; c.lineTo(Math.cos(a)*q, Math.sin(a)*q); } c.fill(); c.restore(); }
}); }
const kiri = pohon(1), kanan = pohon(-1);

function latar(t) {
  taruh(langit, 0);
  bulanFx(-40+geser*(0)+40);

  for (let i = 0; i < 4; i++) awan((acak(i)*1100 + t*(3+i)) % 1100 - 100, 55 + acak(i+9)*105, .8 + acak(i+3)*.7, i % 2 ? '#2e1436b0' : '#7a3262a0');
  for (let i = 0; i < 3; i++) burung((t*14 + i*23) % 1100 - 90, 70 + i*7 + Math.sin(t+i)*4, 6, Math.sin(t*5+i)*4);
  taruh(gunung, .15); taruh(hutan[0], .3);
  for (let i = 0; i < 5; i++) awan(i*135 - 20 + Math.sin(t*.25+i)*20, 262, 1.2, '#c79ab833');
  taruh(hutan[1], .5); taruh(puri, .65); torii(470+geser*.7,G,info.tier);
  // Air terjun: pita vertikal bergeser, highlight berkelip, percikan dan kabut di kaki air.
  [[672,238,10,68],[800,218,14,78]].forEach(([x,y,w,h], wi) => {
    x += geser*.65;
    c.save();
    c.beginPath(); c.moveTo(x-3,y); c.bezierCurveTo(x-7,y+18,x+4,y+38,x-2,y+h);
    c.lineTo(x+w+4,y+h); c.bezierCurveTo(x+w-1,y+42,x+w+8,y+18,x+w+2,y); c.closePath(); c.clip();
    c.fillStyle=grad(y,y+h,'#f0f6ffcc','#6fa6d4aa'); c.fillRect(x-5,y,w+12,h);
    for(let q=0;q<5;q++){
      const xx=x+2+((q*7+Math.sin(t*1.7+q+wi)*3)%(w+2));
      const yy=y+((t*(62+q*5)+q*17+wi*21)%(h+8));
      c.strokeStyle=`rgba(255,255,255,${.22+.35*Math.sin(t*3+q)**2})`;c.lineWidth=q%3===0?2:1;
      c.beginPath();c.moveTo(xx,yy-9);c.lineTo(xx+Math.sin(t*2+q)*2,yy+8);c.stroke();
    }
    c.restore();
    for(let q=0;q<6;q++){
      const px=x+w/2+Math.sin(t*2.1+q*2.4+wi)* (12+q*1.4);
      const py=y+h-3+Math.cos(t*2.8+q)*3;
      bulat(px,py,1.5+(q%3),`rgba(220,239,255,${.12+.12*Math.sin(t*2+q)**2})`);
    }
    const mist=c.createRadialGradient(x+w/2,y+h,2,x+w/2,y+h,34);
    mist.addColorStop(0,'rgba(220,235,255,.19)');mist.addColorStop(1,'rgba(190,210,255,0)');
    c.fillStyle=mist;c.fillRect(x-35,y+h-22,w+70,50);
  });
  // sorot cahaya bulan
  c.save(); c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) { const x = 180 + i*120 + Math.sin(t*.3+i)*18; c.fillStyle = grad(100, G, `rgba(255,70,60,${.09 + .03*Math.sin(t+i*2)})`, 'rgba(255,70,60,0)');
    c.beginPath(); c.moveTo(455, 100); c.lineTo(485, 100); c.lineTo(x+45, G); c.lineTo(x-25, G); c.fill(); }
  c.restore();
  taruh(depan, 1);
  [235, 560].forEach((x, i) => { x += geser; const n = .75 + Math.sin(t*9+i*3)*.08 + Math.sin(t*23+i)*.05, g = c.createRadialGradient(x, G-22, 2, x, G-22, 75);
    g.addColorStop(0, `rgba(255,170,70,${n*.55})`); g.addColorStop(1, 'rgba(255,120,40,0)'); c.fillStyle = g; c.fillRect(x-75, G-97, 150, 120); c.fillStyle = '#ffd27a'; c.fillRect(x-5, G-28, 10, 13); });
}
// partikel di depan karakter, pohon buram di lapisan terdekat, lalu gradasi sinema
function daunJatuh(t) {
  // Daun maple turun dengan lintasan sinusoidal, rotasi dan variasi kedalaman.
  for(let i=0;i<20;i++){
    const depth=.55+acak(i+501)*.9;
    const speed=18+acak(i+601)*32;
    const y=((acak(i+701)*430+t*speed)%430)-35;
    const drift=Math.sin(t*(.8+acak(i+801)*.8)+i*1.7)*24 + Math.sin(t*.35+i)*12;
    const x=((acak(i+901)*1020+drift+t*(8+depth*9))%1020)-60;
    const size=2.4+depth*3.8;
    c.save();c.translate(x,y);c.rotate(Math.sin(t*1.5+i*2)*.8+t*(.35+depth*.35));
    c.scale(1,Math.max(.28,Math.abs(Math.cos(t*2+i))*.9));
    c.fillStyle=['#ed2438','#b90e27','#ff4a43','#d91b31'][i%4];
    c.beginPath();c.moveTo(0,-size*1.5);c.quadraticCurveTo(size*.35,-size*.5,size*1.5,-size*.25);
    c.quadraticCurveTo(size*.45,size*.1,0,size*1.5);c.quadraticCurveTo(-size*.4,size*.25,-size*1.5,-size*.2);
    c.quadraticCurveTo(-size*.35,-size*.4,0,-size*1.5);c.fill();
    c.strokeStyle='#6e0718';c.lineWidth=.6;c.beginPath();c.moveTo(0,-size);c.lineTo(0,size);c.stroke();
    c.restore();
  }
}
function atmosfer(t) {
  daunJatuh(t);
  for (let i = 0; i < 26; i++) { const x = (acak(i)*900 + Math.sin(t+i)*18 + t*6) % 900, y = 330 - (acak(i+50)*300 + t*(12 + acak(i)*22)) % 300;
    c.save(); c.shadowColor = '#ff8a3a'; c.shadowBlur = 8; bulat(x, y, .7 + acak(i+3)*1.6, `rgba(255,${150 + i*2},80,${.4 + .5*Math.abs(Math.sin(t*2+i))})`); c.restore(); }
  for (let i = 0; i < 14; i++) { const d = .5 + acak(i+11)*1.4; c.save(); c.translate((acak(i+90)*1000 + t*28*d) % 1000 - 50 + Math.sin(t*2+i)*14, (acak(i+40)*380 + t*26*d) % 380 - 10);
    c.rotate(t*d + i); c.scale(d, d*Math.abs(Math.cos(t*2+i))*.8 + .2); bentuk(i%3 ? '#d81428' : '#ff5540', 'M0 -7L2 -2L7 -3L4 1L6 6L0 3L-6 6L-4 1L-7 -3L-2 -2Z'); c.restore(); }
}

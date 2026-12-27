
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

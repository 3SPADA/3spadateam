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
  taruh(kiri, 1.6); taruh(kanan, 1.6);
  const v = c.createRadialGradient(W/2, H/2, 150, W/2, H/2, 540); v.addColorStop(0, '#0000'); v.addColorStop(1, '#05020acc'); c.fillStyle = v; c.fillRect(0, 0, W, H);
  c.fillStyle = grad(0, H, '#1a2a6a18', '#ff5a2a14'); c.fillRect(0, 0, W, H);
}


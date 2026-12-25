// Pakai: ChainFX.attach(wadah, kartu)  ->  kartu = elemen yang di-flip, wadah = pembungkusnya
window.ChainFX = {
  attach(box, card) {
    const cv = document.createElement('canvas'), c = cv.getContext('2d');
    cv.style.cssText = 'position:absolute;left:-25%;top:-15%;width:150%;height:130%;pointer-events:none;z-index:5';
    box.style.position = 'relative';
    box.style.perspective = '1200px';
    box.appendChild(cv);
    card.style.transition = 'transform 1.2s cubic-bezier(.4,0,.2,1)';
    card.style.transformStyle = 'preserve-3d';
    let W, H, w, h, links = [], sprite, fire = [], start = 0, open = false, raf = 0, busy = false;

    function reset() {
      const d = devicePixelRatio || 1;
      w = box.offsetWidth; h = box.offsetHeight; W = w * 1.5; H = h * 1.3;
      cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0);
      links = [];
      const x0 = w * .25, y0 = h * .15, a = w * .07;
      // lapis belakang dulu, baru lapis depan
      [[-.01, .34, 1.01, .73, 0], [1.01, .34, -.01, .73, 0]].forEach(([p, q, e, f, back]) => {
        const dx = (e - p) * w, dy = (f - q) * h, k = back ? .72 : 1, n = Math.round(Math.hypot(dx, dy) / (a * 1.42 * k));
        const make = i => {
          const edge = i === 0 || i === n, broken = Math.abs(i / n - .5) < .3;
          return { x: x0 + p * w + dx * i / n, y: y0 + q * h + dy * i / n + (edge ? a * .25 : 0), r: Math.atan2(dy, dx), flat: i % 2 === 0, back, k,
            edge, broken, wait: broken ? 0 : 130 + Math.random() * 150,
            vx: broken ? (i / n - .5) * 11 + Math.random() * 3 - 1.5 : (Math.random() - .5) * 2, vy: broken ? -2 - Math.random() * 5 : 0, vr: (Math.random() - .5) * (broken ? .5 : .15) };
        };
        // mata rantai tegak digambar setelah yang pipih supaya tampak saling mengait
        for (let i = 0; i <= n; i += 2) links.push(make(i));
        for (let i = 1; i <= n; i += 2) links.push(make(i));
      });
      sprite = {};
      [['face', false], ['edge', true]].forEach(([n, edge]) => {
        const sp = ring(a, edge);
        const bake = f => { const o = document.createElement('canvas'); o.width = sp.img.width; o.height = sp.img.height;
          const g = o.getContext('2d'); g.filter = f; g.drawImage(sp.img, 0, 0); return { img: o, w: sp.w, h: sp.h }; };
        sprite[n] = sp; sprite[n + 'S'] = bake('brightness(0) blur(14px)'); sprite[n + 'B'] = bake('brightness(.4)');
      });
    }

    // mata rantai 3D: puluhan lapisan dari gelap ke terang, dirender sekali
    function ring(a, edge) {
      const t = a * .44, d = 3, o = document.createElement('canvas'), g = o.getContext('2d');
      const W2 = a * 3, H2 = a * 2.4;
      o.width = W2 * d; o.height = H2 * d; g.scale(d, d); g.translate(W2 / 2, H2 / 2); g.lineCap = 'round';
      for (let i = 0; i < 24; i++) {
        const u = i / 23, v = Math.round(18 + 205 * Math.pow(u, 1.9));
        g.strokeStyle = `rgb(${v},${v + 2},${v + 10})`; g.lineWidth = t * (1 - u * .9) * (edge ? 1.1 : 1);
        g.save(); g.translate(-u * t * .12, -u * t * .24); g.beginPath();
        if (edge) { g.moveTo(-a * .82, 0); g.lineTo(a * .82, 0); } else g.ellipse(0, 0, a, a * .62, 0, 0, 7);
        g.stroke(); g.restore();
      }
      g.globalCompositeOperation = 'source-atop';
      const lg = g.createLinearGradient(0, -a, 0, a);
      lg.addColorStop(0, '#ffffff30'); lg.addColorStop(.5, '#0000'); lg.addColorStop(.85, '#ff1535aa'); lg.addColorStop(1, '#ff153522');
      g.fillStyle = lg; g.fillRect(-W2 / 2, -H2 / 2, W2, H2);
      return { img: o, w: W2, h: H2 };
    }

    // goresan berlapis = efek tabung logam 3D
    function metal(path, t) {
      [['#08080a', t + 2, 0], ['#5d5f68', t, 0], ['#b9bcc6', t * .5, -t * .12], ['#fff', t * .15, -t * .22]]
        .forEach(([col, lw, off]) => {
          c.save(); c.translate(0, off); c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round';
          c.beginPath(); path(); c.stroke(); c.restore();
        });
    }

    function link(l, shadow, ghost = 0) {
      const sp = sprite[(l.flat ? 'face' : 'edge') + (shadow ? 'S' : l.edge ? 'B' : '')];
      c.save();
      c.translate(l.x - l.vx * ghost + (shadow ? 9 : 0), l.y - (ghost ? l.vy * ghost : 0) + (shadow ? 15 : 0));
      c.rotate(l.r); c.scale(l.k * (l.edge ? .6 : 1), l.k);
      if (shadow) c.globalAlpha *= .6;
      if (ghost) c.globalAlpha *= .22;
      if (l.snapped) {
        const iw = sp.img.width, ih = sp.img.height;
        [-1, 1].forEach(q => { c.save(); c.translate(q * l.gap, q * l.gap * .4); c.rotate(q * l.gap * .04);
          c.drawImage(sp.img, q < 0 ? 0 : iw / 2, 0, iw / 2, ih, q < 0 ? -sp.w / 2 : 0, -sp.h / 2, sp.w / 2, sp.h); c.restore(); });
      } else c.drawImage(sp.img, -sp.w / 2, -sp.h / 2, sp.w, sp.h);
      c.restore();
    }

    // cincin pengikat: kedua rantai bertemu di sini dan kait gembok masuk ke dalamnya
    function hook(t, from, to) {
      const R = w * .085, fall = Math.max(t - 450, 0);
      c.save(); c.translate(w * .75, h * .685 + fall * fall * .0009); c.rotate(-fall * .0015);
      c.globalAlpha = Math.max(0, Math.min(1, (1350 - t) / 500));
      if (from === 0) { c.shadowColor = '#000c'; c.shadowBlur = 8; c.shadowOffsetY = 6; }
      metal(() => c.arc(0, 0, R, from, to), w * .032);
      c.restore();
    }

    function lock(t) {
      const x = w * .75, s = w * .115, y = h * .685 + w * .085 + s * .7;
      const lift = Math.min(Math.max(t - 250, 0) / 200, 1) * s * .6;
      const shake = t > 0 && t < 250 ? Math.sin(t / 18) * 4 : 0;
      const fall = Math.max(t - 450, 0);
      c.save(); c.translate(x + shake, y + lift + fall * fall * .0012); c.rotate(fall * .001);
      metal(() => { c.moveTo(-s * .55, -lift); c.lineTo(-s * .55, -s * .5 - lift); c.arc(0, -s * .5 - lift, s * .55, Math.PI, 0); c.lineTo(s * .55, -s * .1 - lift); }, s * .26);
      c.save(); c.shadowColor = '#000'; c.shadowBlur = 24; c.fillStyle = '#000b';
      c.beginPath(); c.roundRect(-s + 10, -s * .25 + 20, s * 2, s * 1.6, s * .25); c.fill(); c.restore();
      for (let i = 9; i > 0; i--) { c.fillStyle = i > 7 ? '#141418' : '#3b3c45'; c.beginPath(); c.roundRect(-s + i * .7, -s * .25 + i, s * 2, s * 1.6, s * .25); c.fill(); }
      const g = c.createLinearGradient(-s, -s, s, s * 1.4);
      [[0, '#fff'], [.35, '#8b8e98'], [.55, '#d9dbe2'], [1, '#2c2d34']].forEach(p => g.addColorStop(...p));
      c.shadowColor = t > 0 ? '#ff1535' : '#000b'; c.shadowBlur = t > 0 ? 40 : 14;
      c.fillStyle = g; c.beginPath(); c.roundRect(-s, -s * .25, s * 2, s * 1.6, s * .25); c.fill();
      c.shadowColor = 'transparent'; c.strokeStyle = '#fff9'; c.lineWidth = 1.5; c.stroke();
      c.strokeStyle = '#0007'; c.lineWidth = 3; c.beginPath(); c.roundRect(-s * .78, -s * .05, s * 1.56, s * 1.2, s * .14); c.stroke();
      c.fillStyle = '#2a2b31'; [[-.8, -.07], [.8, -.07], [-.8, 1.15], [.8, 1.15]].forEach(([p, q]) => { c.beginPath(); c.arc(p * s, q * s, s * .07, 0, 7); c.fill(); });
      c.shadowColor = '#ff1535'; c.shadowBlur = 16; c.fillStyle = '#ff2e4d';
      c.font = `${s * 1.3}px serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('\\u2660', 0, s * .55);
      c.restore();
    }

    function burn(n) {
      for (let i = 0; i < n; i++) {
        const side = Math.random() < .5;
        fire.push({
          x: w * .25 + (side ? (Math.random() < .5 ? 0 : w) : Math.random() * w),
          y: h * .15 + (side ? Math.random() * h : h * (.7 + Math.random() * .3)),
          vx: Math.random() * 2 - 1, vy: -1 - Math.random() * 3.5, life: 1, s: 4 + Math.random() * 12
        });
      }
    }

    function frame(now) {
      const t = start ? now - start : 0;
      c.clearRect(0, 0, W, H);
      if (t < 1400) {
        if (t > 450) links.forEach(l => {
          if (t < 450 + l.wait) return;
          l.x += l.vx; l.y += l.vy; l.vy += .55; l.r += l.vr;
          if (l.broken && l.flat) { l.snapped = true; l.gap = Math.min((l.gap || 0) + .7, 14); }
        });
        c.save();
        // sebelum pecah, ujung rantai terpotong di tepi kartu (masuk ke belakang)
        if (t <= 450) { c.beginPath(); c.rect(w * .25 - w * .025, 0, w * 1.05, H); c.clip(); }
        c.globalAlpha = Math.max(0, Math.min(1, (1350 - t) / 500));
        links.forEach(l => link(l, true));
        links.forEach(l => link(l));
        c.restore();
        hook(t, 0, Math.PI * 2);
        lock(t);
        if (t <= 450) hook(t, Math.PI * .6, Math.PI * .8); // cincin menimpa satu kaki kait
      }
      if (start && t > 450 && !open) { open = true; card.style.transform = 'rotateY(540deg)'; }
      if (t > 350 && t < 1300) burn(7);
      c.globalCompositeOperation = 'lighter';
      fire = fire.filter(p => (p.life -= .022) > 0);
      fire.forEach(p => {
        p.x += p.vx + Math.sin(p.y / 14) * .7; p.y += p.vy;
        const r = p.s * p.life + 1, g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        const col = p.life > .75 ? '255,190,190' : p.life > .35 ? '255,30,60' : '150,0,25';
        g.addColorStop(0, `rgba(${col},${p.life})`); g.addColorStop(1, `rgba(${col},0)`);
        c.fillStyle = g; c.fillRect(p.x - r, p.y - r, r * 2, r * 2);
        c.strokeStyle = `rgba(255,90,110,${p.life})`; c.lineWidth = 1.5; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 5, p.y - p.vy * 5); c.stroke();
      });
      if (t > 450 && t < 1700) {
        const k = (t - 450) / 1250, a = Math.sin(k * Math.PI), cx = W / 2;
        c.shadowColor = '#ff1535'; c.shadowBlur = 18;
        [[.93, .62, .1, 0], [.62, .68, .16, 2], [.3, .58, .13, 4]].forEach(([y, rx, ry, o]) => {
          [[7, `rgba(255,30,60,${a * .7})`], [2, `rgba(255,220,225,${a})`]].forEach(([lw, col]) => {
            c.lineWidth = lw; c.strokeStyle = col; c.beginPath();
            c.ellipse(cx, h * .15 + y * h, w * rx, w * ry, -.15, o + k * 9, o + k * 9 + 4.3); c.stroke();
          });
        });
        c.shadowBlur = 0;
        const f = Math.max(0, 1 - (t - 450) / 250), g = c.createRadialGradient(cx, h * .68, 0, cx, h * .68, w * .7);
        g.addColorStop(0, `rgba(255,235,235,${f})`); g.addColorStop(.3, `rgba(255,30,60,${f * .8})`); g.addColorStop(1, 'rgba(255,0,40,0)');
        c.fillStyle = g; c.fillRect(0, 0, W, H);
      }
      c.globalCompositeOperation = 'source-over';
      raf = start && (t < 1700 || fire.length) ? requestAnimationFrame(frame) : 0;
    }

    function toggle() {
      if (raf) return;
      if (busy) return;
      if (open) {
        // tunggu kartu selesai berputar, baru rantai masuk dan mengunci
        busy = true; open = false; start = 0; fire = []; c.clearRect(0, 0, W, H); card.style.transform = '';
        const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
        setTimeout(() => {
          reset(); frame(0); busy = false;
          if (!still) cv.animate([
            { opacity: 0, transform: 'scale(1.3)' },
            { opacity: 1, transform: 'scale(.96)', offset: .7 },
            { opacity: 1, transform: 'none' }
          ], { duration: 450, easing: 'ease-out' });
        }, still ? 0 : 1200);
        return;
      }
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        open = true; card.style.transform = 'rotateY(540deg)'; c.clearRect(0, 0, W, H); return;
      }
      start = performance.now(); raf = requestAnimationFrame(frame);
    }

    box.tabIndex = 0;
    box.addEventListener('click', toggle);
    box.addEventListener('keydown', e => { if (e.key === 'Enter') toggle(); });
    addEventListener('resize', () => { if (!raf && !open && !busy) { reset(); frame(0); } });
    reset(); frame(0);
  }
};
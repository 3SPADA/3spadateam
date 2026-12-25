// Mengisi halaman Team dengan roster asli dari akun yang terdaftar (GET /api/roster).

const AVATAR_COLORS = ['#ff2e4d', '#4a5568', '#33c17a', '#c9a227', '#6c7686', '#8a5cf6', '#2b9fd6'];

function initialsFromName(name) {
  const parts = name.trim().split(/\s+/);
  const letters = parts.length >= 2 ? parts[0][0] + parts[1][0] : name.slice(0, 2);
  return letters.toUpperCase();
}

function avatarColorFor(id) {
  return AVATAR_COLORS[id % AVATAR_COLORS.length];
}

function renderPlayerCard(p) {
  const safeName = escapeHtml(p.full_name || '3SPADA Member');
  const ign = p.ign ? '@' + escapeHtml(p.ign) : 'IGN belum diisi';
  const role = (p.game_role || (p.role === 'staff' ? 'STAFF' : 'PLAYER')).toUpperCase();
  const rank = p.rank ? ' / ' + escapeHtml(p.rank) : '';
  const photo = p.photo_url
    ? '<img src="' + escapeHtml(p.photo_url) + '" alt="Foto ' + safeName + '" class="spade-player-photo">'
    : '<div class="spade-player-placeholder" style="--avatar-tone:' + avatarColorFor(p.id) + ';">' + escapeHtml(initialsFromName(p.full_name)) + '</div>';
  const age = p.age ? escapeHtml(p.age) + ' TAHUN' : '<span class="spade-profile-empty">Belum diisi</span>';
  const countryCode = String(p.country_code || '').toUpperCase();
  const country = countryCode && /^[A-Z]{2}$/.test(countryCode)
    ? '<span class="spade-country"><img src="https://flagcdn.com/w40/' + countryCode.toLowerCase() + '.png" alt=""><span>' + escapeHtml(p.country_name || countryCode) + '</span></span>'
    : '<span class="spade-profile-empty">Negara belum diisi</span>';

  return '<article class="spade-card-wrap">' +
    '<button class="spade-card" type="button" aria-label="Balik kartu profil ' + safeName + '" aria-pressed="false">' +
      '<span class="spade-card-inner">' +
        '<span class="spade-card-face spade-card-front">' +
          '' +
          '<span class="spade-card-corner"><b>A</b><i>♠</i></span><span class="spade-card-brand">3SPADA<small>ESPORTS</small></span>' +
          '<span class="spade-card-flag">' + country + '</span><span class="spade-player-art">' + photo + '</span>' +
          '<span class="spade-player-nameplate"><strong>' + (p.ign ? escapeHtml(p.ign) : safeName) + '</strong><small>' + escapeHtml(role) + rank + '</small></span>' +
          '<span class="spade-card-flip-hint">CLICK TO REVEAL PROFILE</span>' +
        '</span>' +
        '<span class="spade-card-face spade-card-back">' +
          '' +
          '<span class="spade-card-corner"><b>A</b><i>♠</i></span><span class="spade-back-brand"><b>♠</b><span>3SPADA<small>PLAYER PROFILE</small></span></span>' +
          '<span class="spade-profile-list">' +
            '<span class="spade-profile-row"><small>NAMA LENGKAP</small><strong>' + safeName + '</strong></span>' +
            '<span class="spade-profile-row"><small>USERNAME / IGN</small><strong class="spade-profile-ign">' + ign + '</strong></span>' +
            '<span class="spade-profile-row"><small>UMUR</small><strong>' + age + '</strong></span>' +
            '<span class="spade-profile-row"><small>NEGARA ASAL</small><strong>' + country + '</strong></span>' +
          '</span><span class="spade-back-footer">3SPADA ESPORTS</span>' +
        '</span>' +
      '</span>' +
      (p.photo_url ? '<span class="spade-player-popout" aria-hidden="true"><img src="' + escapeHtml(p.photo_url) + '" alt=""></span>' : '') +
      '<span class="spade-card-energy" aria-hidden="true"></span>' +
    '</button></article>';
}

function bindCardFlipEvents(root) {
  root.querySelectorAll('.spade-card').forEach(card => {
    let unlocked = false;
    let flipping = false;
    card.addEventListener('click', () => {
      if (flipping) return;
      flipping = true;
      if (!unlocked) {
        card.classList.add('is-unlocking');
        card.setAttribute('aria-label', 'Membuka segel kartu profil');
        window.dispatchEvent(new CustomEvent('spade-card-unlock', { detail: { card } }));
        window.setTimeout(() => {
          card.classList.remove('is-unlocking');
          card.classList.add('is-unsealed');
          unlocked = true;
          window.setTimeout(() => {
            card.classList.add('is-energy-flipping');
            window.dispatchEvent(new CustomEvent('spade-card-energy-flip', { detail: { card } }));
            window.setTimeout(() => {
              const flipped = card.classList.toggle('is-flipped');
              card.setAttribute('aria-pressed', String(flipped));
              card.setAttribute('aria-label', flipped ? 'Tutup kartu profil' : 'Balik kartu profil');
              window.setTimeout(() => {
                card.classList.remove('is-energy-flipping');
                flipping = false;
              }, 520);
            }, 180);
          }, 260);
        }, 920);
      } else {
        card.classList.add('is-energy-flipping');
        window.dispatchEvent(new CustomEvent('spade-card-energy-flip', { detail: { card } }));
        window.setTimeout(() => {
          const flipped = card.classList.toggle('is-flipped');
          card.setAttribute('aria-pressed', String(flipped));
          card.setAttribute('aria-label', flipped ? 'Tutup kartu profil' : 'Balik kartu profil');
          window.setTimeout(() => { card.classList.remove('is-energy-flipping'); flipping = false; }, 520);
        }, 180);
      }
    });
    card.addEventListener('pointermove', event => {
      if (card.classList.contains('is-flipped') || event.pointerType === 'touch') return;
      const rect = card.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      card.style.setProperty('--tilt-x', ((.5 - y) * 7).toFixed(2) + 'deg');
      card.style.setProperty('--tilt-y', ((x - .5) * 9).toFixed(2) + 'deg');
      card.style.setProperty('--shine-x', (x * 100).toFixed(1) + '%');
      card.style.setProperty('--shine-y', (y * 100).toFixed(1) + '%');
    });
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--tilt-x', '0deg');
      card.style.setProperty('--tilt-y', '0deg');
      card.style.setProperty('--shine-x', '50%');
      card.style.setProperty('--shine-y', '50%');
    });
  });
}

(async () => {
  const playersBox = document.getElementById('roster-players');
  const staffBox = document.getElementById('roster-staff');

  try {
    const res = await fetch(API_BASE + '/roster');
    const roster = await res.json();

    const players = roster.filter(r => r.role === 'player');
    const staff = roster.filter(r => r.role === 'staff' || r.role === 'admin');

    playersBox.innerHTML = players.length
      ? players.map(renderPlayerCard).join('')
      : '<div class="roster-empty">Belum ada player terdaftar.</div>';

    staffBox.innerHTML = staff.length
      ? staff.map(renderPlayerCard).join('')
      : '<div class="roster-empty">Belum ada staff terdaftar.</div>';
    bindCardFlipEvents(playersBox);
    bindCardFlipEvents(staffBox);
  } catch (err) {
    playersBox.innerHTML = '<div style="color:var(--loss); padding:20px;">Gagal memuat roster.</div>';
    staffBox.innerHTML = '<div style="color:var(--loss); padding:20px;">Gagal memuat roster.</div>';
  }

  // ---------- ACHIEVEMENT ----------
  const achList = document.getElementById('achievement-list');
  try {
    const res = await fetch(API_BASE + '/achievements');
    const achievements = await res.json();

    achList.innerHTML = achievements.length
      ? achievements.map(a => `
          <div class="achievement-card">
            <div class="achievement-year">${escapeHtml(a.year || '-')}</div>
            <div>
              <div class="achievement-title">${escapeHtml(a.title)}</div>
              ${a.description ? `<p class="achievement-desc">${escapeHtml(a.description)}</p>` : ''}
            </div>
          </div>`).join('')
      : '<div class="achievement-card"><div style="color:var(--muted)">Belum ada achievement yang dicatat.</div></div>';
  } catch (err) {
    achList.innerHTML = '<div class="achievement-card"><div style="color:var(--loss)">Gagal memuat achievement.</div></div>';
  }
})();

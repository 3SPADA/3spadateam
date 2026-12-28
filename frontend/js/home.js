
// Load current Weekly Player artwork and metadata from the admin-managed API.
async function loadWeeklySpotlight() {
  const image = document.getElementById('weekly-player-art-image');
  if (!image) return;
  try {
    const res = await fetch(API_BASE + '/weekly-player');
    const data = await res.json();
    if (!res.ok || !data.active) return;
    image.src = API_BASE + '/weekly-player/image?v=' + encodeURIComponent(data.updated_at || Date.now());
    image.hidden = false;
    const name = document.getElementById('weekly-player-name');
    const ign = document.getElementById('weekly-player-ign');
    if (name) name.textContent = data.name || 'ON THIS WEEK';
    if (ign) ign.textContent = data.ign ? '@' + data.ign : '';
  } catch (err) {
    console.error('Gagal memuat Weekly Player:', err);
  }
}

// Halaman Home sekarang mengambil event dan hasil match dari backend (teks umum
// ditangani oleh js/content.js yang dimuat bersama di halaman ini).

const MONTH_SHORT_UPPER = ['JAN','FEB','MAR','APR','MEI','JUN','JUL','AGU','SEP','OKT','NOV','DES'];
const MONTH_SHORT = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const FIXTURE_AVATAR_COLORS = ['#ff2e4d', '#4a5568', '#33c17a', '#c9a227', '#6c7686', '#8a5cf6', '#2b9fd6'];

function parseDateParts(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return { day: String(d).padStart(2, '0'), month: m - 1, year: y };
}

function fixtureInitials(name) {
  const parts = name.trim().split(/\s+/);
  return (parts.length >= 2 ? parts[0][0] + parts[1][0] : name.slice(0, 2)).toUpperCase();
}

function fixtureAvatarColor(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
  return FIXTURE_AVATAR_COLORS[Math.abs(hash) % FIXTURE_AVATAR_COLORS.length];
}

function buildEventFixtureCard(ev) {
  const { day, month, year } = parseDateParts(ev.event_date);
  return `
    <div class="fixture-card">
      <div class="fixture-top">
        <span class="fixture-pill date">${day} ${MONTH_SHORT_UPPER[month]} ${year}</span>
        ${ev.tag ? `<span class="fixture-pill tag">${escapeHtml(ev.tag)}</span>` : ''}
      </div>
      <div class="event-fixture-name">${escapeHtml(ev.name)}</div>
      <div class="event-fixture-loc">${escapeHtml(ev.location || '')}</div>
    </div>`;
}

function buildMatchFixtureCard(m) {
  const { day, month, year } = parseDateParts(m.match_date);
  const isWin = m.result === 'menang';
  return `
    <div class="fixture-card">
      <div class="fixture-top">
        <span class="fixture-pill date">${day} ${MONTH_SHORT[month]} ${year}</span>
        <span class="fixture-pill ${isWin ? 'win' : 'loss'}">${isWin ? 'MENANG' : 'KALAH'}</span>
      </div>
      <div class="fixture-teams">
        <div class="fixture-team">
          <div class="team-avatar" style="background:var(--blade);">3S</div>
          <span>3SPADA</span>
        </div>
        <div class="fixture-score">${escapeHtml(m.score)}</div>
        <div class="fixture-team">
          <div class="team-avatar" style="background:${fixtureAvatarColor(m.opponent)};">${escapeHtml(fixtureInitials(m.opponent))}</div>
          <span>${escapeHtml(m.opponent)}</span>
        </div>
      </div>
    </div>`;
}

(async () => {
  const weeklySpotlightPromise = loadWeeklySpotlight();

  // ---------- SPONSOR ----------
  try {
    const res = await fetch(API_BASE + '/sponsors');
    const sponsors = await res.json();
    const strip = document.getElementById('sponsor-strip');
    if (sponsors.length === 0) {
      strip.innerHTML = '<div class="sponsor-tile"><div style="color:var(--muted)">Belum ada sponsor.</div></div>';
    } else {
      strip.innerHTML = sponsors.map(s => `
        <div class="sponsor-tile">
          <div class="mark">${escapeHtml(s.name)}</div>
          <div class="kind">${escapeHtml(s.kind || '')}</div>
        </div>`).join('');
    }
  } catch (err) {
    console.error('Gagal memuat sponsor:', err);
  }

  // ---------- EVENT (gaya fixture card, scroll horizontal) ----------
  try {
    const res = await fetch(API_BASE + '/events');
    const events = await res.json();
    const list = document.getElementById('event-list');
    list.innerHTML = events.length
      ? events.map(buildEventFixtureCard).join('')
      : '<div class="fixture-card"><div style="color:var(--muted)">Belum ada agenda.</div></div>';
  } catch (err) {
    console.error('Gagal memuat event:', err);
  }

  // ---------- HASIL MATCH (gaya fixture card: 3SPADA vs lawan) ----------
  try {
    const res = await fetch(API_BASE + '/matches');
    const matches = await res.json();
    const grid = document.getElementById('match-grid');
    grid.innerHTML = matches.length
      ? matches.map(buildMatchFixtureCard).join('')
      : '<div class="fixture-card"><div style="color:var(--muted)">Belum ada hasil pertandingan.</div></div>';
  } catch (err) {
    console.error('Gagal memuat hasil match:', err);
  }

  // ---------- ADMIN-MANAGED ANNOUNCEMENT / PARTNERSHIP MARQUEE ----------
  const marqueeWrap = document.querySelector('.hero-marquee-wrap');
  const marquee = document.getElementById('hero-marquee');
  if (marqueeWrap && marquee) {
    try {
      const content = await window.__3spadaContentPromise;
      if (!content) throw new Error('Konten situs tidak tersedia');
      const config = content.marquee_config ? JSON.parse(content.marquee_config) : null;
      const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Pontianak' }).format(new Date());
      const inSchedule = !config || ((!config.start_date || config.start_date <= today) && (!config.end_date || config.end_date >= today));
      if (config && config.enabled === false || !inSchedule || (config && !config.message)) {
        marqueeWrap.hidden = true;
      } else {
        const message = config?.message || 'THREE MINDS. ONE TEAM. • KALIMANTAN BARAT ESPORTS COMMUNITY • PLAY WITH PURPOSE.';
        const type = config?.type || 'community';
        const label = { community:'COMMUNITY', event:'EVENT', announcement:'ANNOUNCEMENT', sponsor:'SPONSOR', partnership:'PARTNERSHIP' }[type] || '3SPADA';
        marquee.innerHTML = Array.from({length:4}, () => `<span class="marquee-item"><b>${label}</b><span>${escapeHtml(message)}</span><i aria-hidden="true">✦</i></span>`).join('');
        marquee.dataset.speed = ['slow','normal','fast'].includes(config?.speed) ? config.speed : 'normal';
        marqueeWrap.hidden = false;
      }
    } catch (err) {
      console.error('Gagal memuat text running:', err);
      marqueeWrap.hidden = true;
    }
  }

  // ---------- TOP ARRANCAR (leaderboard publik) ----------
  try {
    await weeklySpotlightPromise;
    const res = await fetch(API_BASE + '/reports/top10');
    const top10 = await res.json();
    const list = document.getElementById('arrancar-list');

    // Weekly Player identity is controlled by the admin spotlight metadata.
    // The leaderboard may supply metrics/profile only when it matches that selection.
    const spotlightName = document.getElementById('weekly-player-name')?.textContent?.trim().toLocaleLowerCase('id') || '';
    const spotlightIgn = (document.getElementById('weekly-player-ign')?.textContent || '').replace(/^@/, '').trim().toLocaleLowerCase('id');
    const matchedSpotlight = top10.find(p => {
      const fullName = String(p?.full_name || '').trim().toLocaleLowerCase('id');
      const ign = String(p?.ign || '').trim().toLocaleLowerCase('id');
      return (spotlightName && fullName === spotlightName) || (spotlightIgn && ign === spotlightIgn);
    }) || null;
    const scoreEl = document.getElementById('weekly-player-score');
    const profileLink = document.getElementById('weekly-player-profile-link');
    if (scoreEl) scoreEl.textContent = matchedSpotlight?.overall_score ?? '—';
    if (profileLink) profileLink.href = matchedSpotlight?.id
      ? `team/?player=${encodeURIComponent(matchedSpotlight.id)}`
      : 'team/';

    if (!res.ok || top10.length === 0) {
      list.innerHTML = '<li style="color:var(--muted); font-size:13px;">Belum ada data performa player.</li>';
    } else {
      list.innerHTML = top10.map(p => {
        const isTop = p.rank <= 3 ? ' top' : '';
        const scoreText = p.overall_score !== null ? p.overall_score : '-';
        const subText = [p.ign ? '@' + escapeHtml(p.ign) : null, p.game_role ? escapeHtml(p.game_role) : null].filter(Boolean).join(' · ');
        return `
          <li class="arrancar-item${isTop}">
            <div class="arrancar-rank">${String(p.rank).padStart(2, '0')}</div>
            <div class="arrancar-info">
              <div class="arrancar-name">${escapeHtml(p.full_name)}</div>
              <div class="arrancar-sub">${subText || '-'}</div>
            </div>
            <div class="arrancar-score">${scoreText}</div>
          </li>`;
      }).join('');
    }
  } catch (err) {
    const list = document.getElementById('arrancar-list');
    if (list) list.innerHTML = '<li style="color:var(--loss); font-size:13px;">Gagal memuat peringkat.</li>';
  }
})();

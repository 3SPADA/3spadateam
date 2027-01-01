// 3SPADA Community Hub — real member/player/staff profiles with role-led stories.
const COMM_AVATAR_COLORS = ['#ff2e4d', '#4a5568', '#33c17a', '#c9a227', '#6c7686', '#8a5cf6', '#2b9fd6'];
const COMMUNITY_STORY_COPY = {
  community: {
    label: 'COMMUNITY MEMBER',
    description: 'Komunitas tumbuh dari orang-orang yang mau hadir, berbagi pengalaman, dan membuka ruang bagi sesama pemain untuk berkembang. Setiap anggota membawa energi dan cerita yang membuat ruang ini terus hidup.',
    quote: 'Ruang yang baik dimulai dari rasa saling mendukung.'
  },
  player: {
    label: 'OFFICIAL PLAYER',
    description: 'Di balik setiap pertandingan ada latihan, evaluasi, dan kerja sama. Perjalanan kompetitif dibangun dari konsistensi, kemauan belajar, dan kepercayaan pada rekan satu tim.',
    quote: 'Berkembang bersama tim adalah kemenangan yang terus dibangun.'
  },
  staff: {
    label: 'COMMUNITY STAFF',
    description: 'Tidak semua kontribusi terlihat di arena. Koordinasi, persiapan, dan kepedulian di balik layar membantu kegiatan berjalan serta memberi ruang bagi orang lain untuk tampil maksimal.',
    quote: 'Kontribusi yang tidak selalu terlihat tetap punya arti.'
  }
};
let communityMembers = [];
let communityPeople = [];
let communityStories = [];
let communityStoriesManaged = false;
let activeCommunityRole = 'all';
let activeStoryFilter = 'all';
let communityQuery = '';

function commEscapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}
function commInitialsFromName(name) {
  const parts = String(name || 'Member').trim().split(/\s+/).filter(Boolean);
  return (parts.length >= 2 ? parts[0][0] + parts[1][0] : String(name || '3S').slice(0, 2)).toUpperCase();
}
function commAvatarColorFor(id) {
  const index = Math.abs(Number(id) || 0) % COMM_AVATAR_COLORS.length;
  return COMM_AVATAR_COLORS[index];
}
function commSafePhotoUrl(value) {
  const url = String(value || '').trim();
  return /^https?:\/\//i.test(url) ? url : '';
}
function commIsPng(url) {
  return /\.png(?:[?#].*)?$/i.test(String(url || ''));
}
function commRoleFor(profile) {
  const role = String(profile?.role || '').toLowerCase();
  if (role === 'community') return 'community';
  if (role === 'player') return 'player';
  if (role === 'staff') return 'staff';
  return '';
}
function commRoleLabel(role) {
  return COMMUNITY_STORY_COPY[role]?.label || 'COMMUNITY MEMBER';
}
function commRenderSpotlight(person) {
  const image = document.getElementById('community-spotlight-image');
  const initials = document.getElementById('community-spotlight-initials');
  const name = document.getElementById('community-spotlight-name');
  const role = document.getElementById('community-spotlight-role');
  const label = document.getElementById('community-spotlight-label');
  if (!name || !role || !label || !initials || !image) return;
  if (!person) {
    name.textContent = 'THE PEOPLE OF 3SPADA';
    role.textContent = 'Member · Player · Staff';
    label.textContent = 'COMMUNITY SPOTLIGHT / PROFILE COMING SOON';
    initials.textContent = '3S';
    image.hidden = true;
    return;
  }
  const fullName = String(person.full_name || 'Member 3SPADA');
  const photoUrl = commSafePhotoUrl(person.photo_url);
  name.textContent = fullName;
  role.textContent = String(person.role_label || commRoleLabel(person.storyRole));
  label.textContent = 'COMMUNITY SPOTLIGHT / ' + String(person.role_label || commRoleLabel(person.storyRole)).toUpperCase();
  initials.textContent = commInitialsFromName(fullName);
  initials.style.background = commAvatarColorFor(person.id);
  image.hidden = !photoUrl;
  image.classList.toggle('is-photo', Boolean(photoUrl && !commIsPng(photoUrl)));
  image.alt = 'Foto ' + fullName;
  if (photoUrl) {
    image.src = photoUrl;
    image.onerror = () => { image.hidden = true; };
  } else {
    image.removeAttribute('src');
  }
}
function commStoryCard(person, index, featured) {
  const role = person.storyRole;
  const copy = COMMUNITY_STORY_COPY[role] || COMMUNITY_STORY_COPY.community;
  const storyDescription = commEscapeHtml(person.community_story || person.story_text || person.story || copy.description);
  const storyQuote = commEscapeHtml(person.story_quote || person.community_quote || copy.quote);
  const name = commEscapeHtml(person.full_name || 'Member 3SPADA');
  const ign = person.ign ? ' · @' + commEscapeHtml(person.ign) : '';
  const photoUrl = commSafePhotoUrl(person.photo_url);
  const initials = commEscapeHtml(commInitialsFromName(person.full_name));
  const img = photoUrl
    ? '<img src="' + commEscapeHtml(photoUrl) + '" class="' + (commIsPng(photoUrl) ? 'is-cutout' : 'is-photo') + '" alt="Foto ' + name + '" loading="lazy" decoding="async">'
    : '<span class="community-story-initials" style="background:' + commAvatarColorFor(person.id) + ';">' + initials + '</span>';
  return `
    <article class="community-story-card ${featured ? 'is-featured' : ''}" data-story-role="${role}">
      <div class="community-story-visual">
        <span class="community-story-id">PROFILE / ${String(index + 1).padStart(2, '0')}</span>
        ${img}
      </div>
      <div class="community-story-content">
        <span class="community-story-category">${commEscapeHtml(person.role_label || copy.label)}</span>
        <h3 class="community-story-name">${name}</h3>
        <p class="community-story-copy">${storyDescription}</p>
        <div class="community-story-quote">${storyQuote}</div>
      </div>
    </article>`;
}
function commRenderStories() {
  const grid = document.getElementById('community-stories-grid');
  const count = document.getElementById('community-story-count');
  if (!grid) return;
  if (communityStoriesManaged) {
    const curated = communityStories.slice().sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
    if (count) count.textContent = String(curated.length).padStart(2, '0');
    if (!curated.length) {
      grid.innerHTML = '<div class="community-story-loading">CERITA KOMUNITAS BELUM TERSEDIA.</div>';
      grid.setAttribute('aria-busy', 'false');
      return;
    }
    grid.innerHTML = curated.map((person, index) => commStoryCard(person, index, Boolean(person.is_featured) || index === 0)).join('');
    grid.setAttribute('aria-busy', 'false');
    grid.querySelectorAll('.community-story-visual img').forEach(image => {
      image.addEventListener('error', () => {
        const wrapper = image.parentElement;
        if (!wrapper) return;
        const fallback = document.createElement('span');
        fallback.className = 'community-story-initials';
        fallback.textContent = commInitialsFromName(image.alt.replace(/^Foto\s*/, ''));
        image.remove();
        wrapper.append(fallback);
      }, { once: true });
    });
    commApplyStoryFilter();
    return;
  }
  const priority = { player: 0, staff: 1, community: 2 };
  const sorted = communityPeople.slice().sort((a, b) =>
    (priority[a.storyRole] ?? 9) - (priority[b.storyRole] ?? 9) ||
    String(a.full_name || '').localeCompare(String(b.full_name || ''), 'id')
  );
  const selected = [];
  ['player', 'staff', 'community'].forEach(role => {
    const person = sorted.find(item => item.storyRole === role);
    if (person) selected.push(person);
  });
  sorted.forEach(person => {
    if (selected.length < 6 && !selected.some(item => String(item.id) === String(person.id))) selected.push(person);
  });
  const featuredFirst = selected.sort((a, b) =>
    (priority[a.storyRole] ?? 9) - (priority[b.storyRole] ?? 9)
  );
  if (count) count.textContent = String(featuredFirst.length).padStart(2, '0');
  if (!featuredFirst.length) {
    grid.innerHTML = '<div class="community-story-loading">PROFIL KOMUNITAS BELUM TERSEDIA.</div>';
    grid.setAttribute('aria-busy', 'false');
    return;
  }
  grid.innerHTML = featuredFirst.map((person, index) => commStoryCard(person, index, index === 0)).join('');
  grid.setAttribute('aria-busy', 'false');
  grid.querySelectorAll('.community-story-visual img').forEach(image => {
    image.addEventListener('error', () => {
      const wrapper = image.parentElement;
      if (!wrapper) return;
      const fallback = document.createElement('span');
      fallback.className = 'community-story-initials';
      fallback.textContent = commInitialsFromName(image.alt.replace(/^Foto\s*/, ''));
      image.remove();
      wrapper.append(fallback);
    }, { once: true });
  });
  commApplyStoryFilter();
}
function commApplyStoryFilter(filter = activeStoryFilter) {
  activeStoryFilter = filter;
  const grid = document.getElementById('community-stories-grid');
  if (!grid) return;
  const cards = grid.querySelectorAll('.community-story-card');
  let visible = 0;
  cards.forEach(card => {
    const show = filter === 'all' || card.dataset.storyRole === filter;
    card.hidden = !show;
    if (show) visible++;
  });
  document.querySelectorAll('.community-story-filter').forEach(button => {
    const active = button.dataset.storyFilter === filter;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  const empty = document.getElementById('community-stories-empty');
  if (empty) empty.hidden = visible > 0;
}
function setupStoryControls() {
  document.querySelectorAll('.community-story-filter').forEach(button => {
    button.addEventListener('click', () => commApplyStoryFilter(button.dataset.storyFilter || 'all'));
  });
}
function renderCommunityCard(member, index) {
  const name = commEscapeHtml(member.full_name || 'Member 3SPADA');
  const ign = member.ign ? '@' + commEscapeHtml(member.ign) : 'IGN BELUM DIATUR';
  const memberLabel = 'COMMUNITY MEMBER';
  const role = commEscapeHtml(String(member.game_role || 'COMMUNITY').toUpperCase());
  const rank = member.rank ? commEscapeHtml(String(member.rank).toUpperCase()) : '';
  const initials = commEscapeHtml(commInitialsFromName(member.full_name));
  const photoUrl = commSafePhotoUrl(member.photo_url);
  const avatar = photoUrl
    ? '<img src="' + commEscapeHtml(photoUrl) + '" alt="Foto ' + name + '" loading="lazy" decoding="async">'
    : '<span class="community-avatar-initials" style="background:' + commAvatarColorFor(member.id) + ';">' + initials + '</span>';
  const searchable = [member.full_name, member.ign, member.game_role, member.rank].filter(Boolean).join(' ').toLowerCase();
  return `
    <article class="community-member-card" data-role="${role}" data-search="${commEscapeHtml(searchable)}" data-profile-url="${member.username ? '../u/?username=' + encodeURIComponent(member.username) : ''}" tabindex="${member.username ? '0' : '-1'}" role="${member.username ? 'link' : 'article'}" aria-label="${member.username ? 'Buka profil ' + name : name}">
      <div class="community-card-top">
        <span class="community-member-code">MEMBER / ${String(index + 1).padStart(3, '0')}</span>
        <span class="community-member-status">OPEN COMMUNITY</span>
      </div>
      <div class="community-avatar">${avatar}</div>
      <div class="community-card-info">
        <div class="community-card-roleline">
          <span class="community-card-role">${role}</span>
          ${rank ? '<span class="community-card-rank">' + rank + '</span>' : ''}
        </div>
        <h3 class="community-card-name">${name}</h3>
        <div class="community-card-ign">${ign}</div>
        <div class="community-card-footer"><span>${memberLabel}</span><span>3SPADA / NETWORK</span></div>
      </div>
    </article>`;
}
function applyCommunityFilters() {
  const cards = document.querySelectorAll('.community-member-card');
  let visible = 0;
  const query = communityQuery.trim().toLowerCase();
  cards.forEach(card => {
    const roleMatches = activeCommunityRole === 'all' || card.dataset.role === activeCommunityRole;
    const textMatches = !query || card.dataset.search.includes(query);
    const show = roleMatches && textMatches;
    card.hidden = !show;
    if (show) visible++;
  });
  const total = document.getElementById('community-result-count');
  const empty = document.getElementById('community-empty');
  if (total) total.textContent = String(visible).padStart(2, '0');
  if (empty) empty.hidden = communityMembers.length === 0 || visible !== 0;
}
function setCommunityFilter(role) {
  activeCommunityRole = role;
  document.querySelectorAll('.community-filter').forEach(button => {
    const active = button.dataset.role === role;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  applyCommunityFilters();
}
function setupCommunityControls() {
  const search = document.getElementById('community-search');
  if (search) search.addEventListener('input', () => {
    communityQuery = search.value || '';
    applyCommunityFilters();
  });
  document.querySelectorAll('.community-filter').forEach(button => {
    button.addEventListener('click', () => setCommunityFilter(button.dataset.role || 'all'));
  });
  const directory = document.getElementById('roster-community');
  if (directory) {
    directory.addEventListener('click', event => {
      if (event.target.closest('a,button,input')) return;
      const card = event.target.closest('.community-member-card[data-profile-url]');
      if (card && card.dataset.profileUrl) window.location.href = card.dataset.profileUrl;
    });
    directory.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const card = event.target.closest('.community-member-card[data-profile-url]');
      if (card && card.dataset.profileUrl) { event.preventDefault(); window.location.href = card.dataset.profileUrl; }
    });
  }
  const reset = document.getElementById('community-reset');
  if (reset) reset.addEventListener('click', () => {
    communityQuery = '';
    activeCommunityRole = 'all';
    if (search) search.value = '';
    setCommunityFilter('all');
  });
}
function updateCommunityStats(members) {
  const total = document.getElementById('community-total');
  const roles = document.getElementById('community-roles');
  const resultCount = document.getElementById('community-result-count');
  const activeRoles = new Set(members.map(member => String(member.game_role || '').toUpperCase()).filter(role => ['GK','CB','WF','ST'].includes(role)));
  if (total) total.textContent = String(members.length).padStart(2, '0');
  if (roles) roles.textContent = String(activeRoles.size).padStart(2, '0');
  if (resultCount) resultCount.textContent = String(members.length).padStart(2, '0');
}
async function commLoadBracket() {
  const frame = document.getElementById('community-bracket-embed');
  const empty = document.getElementById('community-bracket-empty');
  const open = document.getElementById('community-bracket-open');
  const status = document.getElementById('community-bracket-status');
  const title = document.getElementById('community-bracket-title');
  if (!frame || !empty || !open || !status || !title) return;
  try {
    const response = await fetch(API_BASE + '/community-bracket');
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const config = await response.json();
    const rawUrl = String(config.url || '').trim();
    if (!rawUrl) {
      status.textContent = 'MENUNGGU SUMBER BRACKET';
      empty.hidden = false;
      frame.hidden = true;
      open.hidden = true;
      return;
    }
    let parsed;
    try { parsed = new URL(rawUrl); } catch { throw new Error('URL bracket tidak valid'); }
    if (parsed.protocol !== 'https:' || !/(^|\.)challonge\.com$/i.test(parsed.hostname)) throw new Error('Sumber bracket harus berupa URL HTTPS dari Challonge.');
    title.textContent = String(config.title || 'COMMUNITY TOURNAMENT').slice(0, 80);
    open.href = parsed.href;
    open.hidden = false;
    empty.hidden = true;
    frame.hidden = false;
    status.textContent = 'TAUTAN BRACKET TERSEDIA';
    frame.src = new URL('./concept.html?bracket-embed=1', window.location.href).href;
    frame.onload = () => { try { const doc=frame.contentDocument; const fitHeight=()=>{frame.style.height=Math.max(620,doc.documentElement.scrollHeight+8)+'px'}; fitHeight(); if(frame.__fitObserver)frame.__fitObserver.disconnect(); frame.__fitObserver=new ResizeObserver(fitHeight); frame.__fitObserver.observe(doc.documentElement); } catch(e) { console.warn('Bracket frame sizing unavailable',e); } };
  } catch (error) {
    console.warn('Gagal memuat community bracket:', error);
    status.textContent = 'BRACKET BELUM TERSEDIA';
    empty.hidden = false;
    frame.hidden = true;
    open.hidden = true;
    const heading = empty.querySelector('h3');
    const copy = empty.querySelector('p');
    if (heading) heading.textContent = 'BRACKET BELUM DAPAT DIMUAT';
    if (copy) copy.textContent = 'Sumber bracket belum tersedia atau tautannya tidak valid. Admin/staff dapat memperbarui tautan dari panel pengelolaan bracket.';
  }
}
let communityPreviewDraft = null;
if (new URLSearchParams(location.search).get('adminCommunityPreview') === '1') {
  window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== window.parent || event.data?.type !== '3spada-admin-community-preview' || !Array.isArray(event.data.stories)) return;
    communityPreviewDraft = event.data.stories;
    communityStories = communityPreviewDraft;
    communityStoriesManaged = true;
    communityPeople = communityStories;
    commRenderSpotlight(communityStories.find(person => person.is_featured) || communityStories[0] || null);
    commRenderStories();
  });
}
async function commFetchJson(path) {
  const response = await fetch(API_BASE + path);
  if (!response.ok) throw new Error(path + ' HTTP ' + response.status);
  const data = await response.json();
  if (!Array.isArray(data)) throw new Error(path + ' returned invalid data');
  return data;
}
(async () => {
  const directory = document.getElementById('roster-community');
  setupCommunityControls();
  setupStoryControls();
  commLoadBracket();
  const curatedPayloadPromise = (async () => {
    try {
      const response = await fetch(API_BASE + '/community-stories');
      return response.ok ? await response.json() : { managed: false, stories: [] };
    } catch (error) {
      console.warn('Gagal memuat cerita kurasi:', error);
      return { managed: false, stories: [] };
    }
  })();

  const [communityResult, rosterResult] = await Promise.allSettled([
    commFetchJson('/community-roster'),
    commFetchJson('/roster')
  ]);

  if (communityResult.status === 'fulfilled') {
    communityMembers = communityResult.value.slice().sort((a, b) =>
      String(a.full_name || '').localeCompare(String(b.full_name || ''), 'id')
    );
    updateCommunityStats(communityMembers);
    if (directory) {
      directory.innerHTML = communityMembers.length
        ? communityMembers.map(renderCommunityCard).join('')
        : '<div class="community-loading">BELUM ADA MEMBER KOMUNITAS TERDAFTAR.</div>';
      directory.setAttribute('aria-busy', 'false');
    }
    applyCommunityFilters();
  } else if (directory) {
    console.error('Gagal memuat daftar member:', communityResult.reason);
    directory.setAttribute('aria-busy', 'false');
    directory.innerHTML = '';
    const message = document.getElementById('community-error');
    if (message) message.hidden = false;
  }

  const curatedPayload = await curatedPayloadPromise;
  const curatedStories = Array.isArray(curatedPayload.stories) ? curatedPayload.stories : [];
  communityStoriesManaged = Boolean(curatedPayload.managed);
  if (communityStoriesManaged) {
    communityStories = curatedStories;
    communityPeople = curatedStories;
    window.communityPeople = communityPeople;
    commRenderSpotlight(curatedStories.find(person => person.is_featured) || curatedStories[0] || null);
  } else {
    const officialPeople = rosterResult.status === 'fulfilled' ? rosterResult.value : [];
    const communityProfiles = communityResult.status === 'fulfilled' ? communityResult.value : [];
    const uniquePeople = new Map();
    [...officialPeople, ...communityProfiles].forEach((person, index) => {
      const storyRole = commRoleFor(person);
      if (!storyRole) return;
      const key = String(person.id ?? person.username ?? person.full_name ?? 'profile-' + index);
      if (!uniquePeople.has(key)) uniquePeople.set(key, { ...person, storyRole });
    });
    communityPeople = [...uniquePeople.values()];
    window.communityPeople = communityPeople;
    commRenderSpotlight(
      communityPeople.find(person => person.storyRole === 'community' && commSafePhotoUrl(person.photo_url)) ||
      communityPeople.find(person => commSafePhotoUrl(person.photo_url)) ||
      communityPeople[0] || null
    );
  }
  commRenderStories();

  if (communityPreviewDraft) {
    communityStories = communityPreviewDraft;
    communityStoriesManaged = true;
    communityPeople = communityStories;
    commRenderSpotlight(communityStories.find(person => person.is_featured) || communityStories[0] || null);
  }
  commRenderStories();
})();

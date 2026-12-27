// 3SPADA Community directory — public list with local search and game-role filters.
const COMM_AVATAR_COLORS = ['#ff2e4d', '#4a5568', '#33c17a', '#c9a227', '#6c7686', '#8a5cf6', '#2b9fd6'];
let communityMembers = [];
let activeCommunityRole = 'all';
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
function renderCommunityCard(member, index) {
  const name = commEscapeHtml(member.full_name || 'Member 3SPADA');
  const ign = member.ign ? '@' + commEscapeHtml(member.ign) : 'IGN BELUM DIATUR';
  const gameId = member.in_game_player_id ? 'GAME ID / ' + commEscapeHtml(member.in_game_player_id) : 'COMMUNITY MEMBER';
  const role = commEscapeHtml(String(member.game_role || 'COMMUNITY').toUpperCase());
  const rank = member.rank ? commEscapeHtml(String(member.rank).toUpperCase()) : '';
  const initials = commEscapeHtml(commInitialsFromName(member.full_name));
  const photoUrl = commSafePhotoUrl(member.photo_url);
  const avatar = photoUrl
    ? '<img src="' + commEscapeHtml(photoUrl) + '" alt="Foto ' + name + '" loading="lazy" decoding="async">'
    : '<span class="community-avatar-initials" style="background:' + commAvatarColorFor(member.id) + ';">' + initials + '</span>';
  const searchable = [member.full_name, member.ign, member.in_game_player_id, member.game_role, member.rank].filter(Boolean).join(' ').toLowerCase();
  return `
    <article class="community-member-card" data-role="${role}" data-search="${commEscapeHtml(searchable)}">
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
        <div class="community-card-footer"><span>${gameId}</span><span>3SPADA / NETWORK</span></div>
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
(async () => {
  const box = document.getElementById('roster-community');
  if (!box) return;
  setupCommunityControls();
  try {
    const response = await fetch(API_BASE + '/community-roster');
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const result = await response.json();
    if (!Array.isArray(result)) throw new Error('Invalid community roster response');
    communityMembers = result.slice().sort((a, b) => String(a.full_name || '').localeCompare(String(b.full_name || ''), 'id'));
    updateCommunityStats(communityMembers);
    box.innerHTML = communityMembers.length
      ? communityMembers.map(renderCommunityCard).join('')
      : '<div class="community-loading">BELUM ADA MEMBER KOMUNITAS TERDAFTAR.</div>';
    box.setAttribute('aria-busy', 'false');
    box.querySelectorAll('.community-avatar img').forEach(image => {
      image.addEventListener('error', () => {
        const wrapper = image.parentElement;
        if (!wrapper) return;
        image.remove();
        const fallback = document.createElement('span');
        fallback.className = 'community-avatar-initials';
        fallback.textContent = commInitialsFromName(image.alt.replace(/^Foto\s*/, ''));
        fallback.style.background = commAvatarColorFor(communityMembers.find(member => member.full_name === image.alt.replace(/^Foto\s*/, ''))?.id);
        wrapper.append(fallback);
      }, { once: true });
    });
    applyCommunityFilters();
  } catch (error) {
    console.error('Gagal memuat data komunitas:', error);
    box.setAttribute('aria-busy', 'false');
    box.innerHTML = '';
    const message = document.getElementById('community-error');
    if (message) message.hidden = false;
  }
})();

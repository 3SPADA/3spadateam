// Shared authentication helpers.
// API_BASE is defined by js/config.js and must load before this file.

function saveToken(token){ localStorage.setItem('3spada_token', token); }
function getToken(){ return localStorage.getItem('3spada_token'); }
function clearToken(){ localStorage.removeItem('3spada_token'); }

function showMsg(el, text, type){
  if (!el) return;
  el.textContent = text;
  el.className = 'form-msg ' + (type || '');
}

async function redirectIfAlreadyLoggedIn() {
  const token = getToken();
  if (!token) return;
  try {
    const res = await fetch(API_BASE + '/me', { headers: { Authorization: 'Bearer ' + token } });
    if (res.ok) {
      window.location.href = '../dashboard/';
    } else if (res.status === 401) {
      clearToken();
    }
    // Preserve the token for 404, rate limits, server errors, and other transient responses.
  } catch (err) {
    // Keep the form available when the session check cannot reach the API.
  }
}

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

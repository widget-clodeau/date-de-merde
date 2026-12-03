// Fonctions partagées entre la régie et les écrans
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// "Dit [crêpe] au lieu de [galette]" -> mots entre crochets dans <span class="w">
function flagHTML(text) {
  return esc(text).replace(/\[([^\]]+)\]/g, '<span class="w">$1</span>');
}
const plain = (text) => String(text || '').replace(/[\[\]]/g, '');

const HEART = '<svg viewBox="0 0 24 22" class="heart"><path d="M12 21.2 10.4 19.7C4.8 14.6 1 11.2 1 6.9 1 3.4 3.7.8 7.1.8c1.9 0 3.8.9 4.9 2.3C13.1 1.7 15 .8 16.9.8 20.3.8 23 3.4 23 6.9c0 4.3-3.8 7.7-9.4 12.8L12 21.2Z"/></svg>';
const HEART_BROKEN = '<svg viewBox="0 0 24 22" class="heart broken"><path d="M12 3.1C10.9 1.7 9 .8 7.1.8 3.7.8 1 3.4 1 6.9c0 4.3 3.8 7.7 9.4 12.8l1 .9 1.3-5.3-2.6-3 2.4-3.6L12 3.1Z"/><path d="M13.4 20.3l.2-.6C19.2 14.6 23 11.2 23 6.9 23 3.4 20.3.8 16.9.8 15.4.8 14 1.3 13 2.2l-.6 5.5 2.6 3-2.3 3.9.7 5.7Z"/></svg>';

function heartsHTML(lives, max) {
  let h = '';
  for (let i = 0; i < max; i++) h += i < lives ? HEART : HEART_BROKEN;
  return `<span class="hearts">${h}</span>`;
}

const FLAG_SVG = (color = 'var(--rouge)') => `<svg viewBox="0 0 64 72" class="flagsvg"><rect x="6" y="4" width="5" height="66" rx="2.5" fill="var(--creme)"/><path class="wave" d="M11 6c10-5 19 5 30 1s15-4 19-2v30c-5-2-9-2-19 2S21 32 11 37Z" fill="${color}"/></svg>`;

function avatar(p, cls = '') {
  if (!p) return `<div class="avatar empty ${cls}"></div>`;
  const inner = p.photo ? `<img src="${p.photo}" alt="">` : `<span>${esc((p.name || '?').slice(0, 1).toUpperCase())}</span>`;
  return `<div class="avatar ${cls}">${inner}</div>`;
}

// Salle = identifiant de la partie, dans l'adresse (?salle=...)
window.DDM_SALLE = (new URLSearchParams(location.search).get('salle') || '').toLowerCase().replace(/[^a-z0-9-]/g, '') || null;
const __ddm = new Promise((r) => (window.__ddmResolve = r));
function subscribe(onState) {
  const h = { onopen: null, onerror: null };
  __ddm.then((d) => d.subscribe(onState, h));
  return h;
}
async function ddmAct(a) { const d = await __ddm; return d.act(a); }

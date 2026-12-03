// Synchronisation en temps réel via Firebase Realtime Database
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getDatabase, ref, onValue, runTransaction, set, remove } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

const salle = window.DDM_SALLE;
if (!salle) throw new Error('Pas de salle dans l\'adresse');
const db = getDatabase(initializeApp(window.FIREBASE_CONFIG));
const root = `salles/${salle}`;
const stateRef = ref(db, `${root}/state`);
const photosRef = ref(db, `${root}/photos`);

let lastState = null; // texte JSON du dernier état reçu
const history = [];   // pour « Annuler » (gardé sur l'appareil de la régie)

function subscribe(onState, h) {
  let state = null, photos = {};
  const emit = () => {
    if (!state) return;
    const s = JSON.parse(state);
    s.players.forEach((p) => (p.photo = p.photo ? photos[p.id] || null : null));
    onState(s);
  };
  onValue(stateRef, (snap) => { state = snap.val(); lastState = state; if (!state) init(); emit(); });
  onValue(photosRef, (snap) => { photos = snap.val() || {}; emit(); });
  onValue(ref(db, '.info/connected'), (snap) => { snap.val() ? h.onopen && h.onopen() : h.onerror && h.onerror(); });
}

async function init() {
  await runTransaction(stateRef, (cur) => (cur ? undefined : JSON.stringify(freshState())));
}

async function act(a) {
  a = { ...a };
  if (a.type === 'undo') {
    const prev = history.pop();
    if (!prev) throw new Error('Rien à annuler');
    const s = JSON.parse(prev);
    s.alert = { id: uid(), ts: Date.now(), type: 'clear' };
    await set(stateRef, JSON.stringify(s));
    return;
  }
  // les photos sont rangées à part pour ne pas alourdir chaque mise à jour
  let photo;
  if (a.type === 'addPlayer') { a.id = uid(); photo = a.photo; a.photo = !!photo; }
  if (a.type === 'updatePlayer' && a.photo !== undefined) { photo = a.photo; a.photo = !!photo; }
  if (photo) await set(ref(db, `${root}/photos/${a.id}`), photo);

  let error = null, before = null;
  await runTransaction(stateRef, (cur) => {
    error = null;
    const base = cur ?? lastState; // si le cache local est vide, on part du dernier état reçu
    const s = base ? JSON.parse(base) : freshState();
    if (!s.scenarios) migrate(s);
    before = base;
    try {
      const next = reduce(s, a);
      const sc = next.scenarios && next.scenarios.find((x) => x.id === next.scenarioId);
      if (sc) { sc.flags = next.flags; sc.green = next.green; }
      return JSON.stringify(next);
    } catch (e) { error = e; return undefined; }
  });
  if (error) throw error;
  if (before && a.type !== 'alert' && a.type !== 'clearAlert') { history.push(before); if (history.length > 40) history.shift(); }
  if (a.type === 'removePlayer') remove(ref(db, `${root}/photos/${a.id}`));
}

window.__ddmResolve({ subscribe, act, salle });

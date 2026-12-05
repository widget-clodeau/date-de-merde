// Logique du jeu (partagée par toutes les pages)
const uid = () => Math.random().toString(36).slice(2, 10);

// Scénarios : [mot] = partie floutée tant que le red flag n'est pas révélé
const SCENARIOS = [
  {
    id: 's1',
    name: 'Scénario 1 : la crêperie',
    flags: [
      'Pas de [moustache]',
      'Porte un [couvre-chef]',
      'Dit [crêpe] au lieu de [galette]',
      'Est [espagnol·e]',
      'Ne se déplace pas comme un·e [riche écolo]',
      'Est beaucoup trop [« famille »]',
      'Est [plus âgé·e] que moi',
      'Aime les [films d\'action]',
      'Parle [beaucoup trop] (le [tunnel])',
      'Est [oppressant·e] en couple',
      'Déteste les [battles d\'aura]',
    ],
    green: 'Fan de [Twilight]',
    questions: [
      'Ah t\'es un peu en retard, t\'es venu·e comment ?',
      'Pourquoi t\'es autant en retard ?',
      'La crêperie que t\'as suggérée est cool, tu manges quoi ?',
      'Et sinon, pour apprendre à te connaître : t\'es de quelle origine ?',
      'T\'as quel âge ?',
      'Et tu t\'entends bien avec ta famille ?',
      'T\'aimes quoi un peu comme films, toi ?',
      'Toi t\'es du genre attentionné·e en couple ?',
      'Tu sais faire un peu des moves de battle d\'aura ?',
    ],
  },
  {
    id: 's2',
    name: 'Scénario 2 : le resto chic',
    // autre décor : ClodEau joue la bourgeoise dans un restaurant étoilé
    flags: [
      'Ne me fait pas de [baisemain]',
      'Porte une [moustache]',
      'Ne me prête pas son [chapeau] quand j\'ai froid',
      'Commande de l\'eau [du robinet]',
      'Prononce mal [gnocchi]',
      'N\'a jamais fait de [ski]',
      'Sort son [téléphone] à table',
      'Met ses [coudes] sur la table',
      'Est allé·e au [McDo] cette semaine',
      'Propose de [partager l\'addition]',
    ],
    green: 'Possède un [yacht]',
    questions: [
      'À l\'arrivée : tendre la main bien haut en disant « Enchantée… » (baisemain ou pas ?)',
      'J\'ai croisé un homme à moustache en entrant, d\'un chic… Tu trouves pas que ça fait distingué ?',
      'Brr, il fait frais ici, j\'ai froid à la tête… (laisser le chapeau sur la table, à portée)',
      'Le serveur arrive : on prend quoi comme eau ?',
      'Tu peux commander pour nous deux ? Je voudrais les gnocchis.',
      'Tu pars où au ski cet hiver ? Courchevel, j\'imagine ?',
      'Au milieu du date : « Attends, t\'as vu le TikTok qui tourne en ce moment ? » (est-ce que la personne sort son téléphone ?)',
      'Pendant tout le date : surveiller les coudes',
      'C\'est quoi le dernier resto que t\'as fait ?',
      'Et tu fais quoi cet été ? Tu pars où ?',
      'À la fin : on fait comment pour l\'addition ?',
    ],
  },
  {
    id: 's3',
    name: 'Scénario 3',
    flags: [],
    green: '',
    questions: [],
  },
];

const makeFlags = (list) => list.map((text) => ({ id: uid(), text, shown: false, revealed: false }));
function freshScenarios() {
  return SCENARIOS.map((sc) => ({ id: sc.id, name: sc.name, flags: makeFlags(sc.flags), green: { text: sc.green }, questions: [...sc.questions] }));
}

function freshState() {
  const scenarios = freshScenarios();
  return {
    maxLives: 4,
    players: [],
    currentId: null,
    lastId: null,
    winnerId: null,
    scenarios,
    scenarioId: scenarios[0].id,
    flags: scenarios[0].flags,
    green: scenarios[0].green,
    alert: null,
  };
}

// ancien fichier de sauvegarde sans scénarios : on les ajoute
function migrate(s) {
  if (!s.scenarios) {
    s.scenarios = freshScenarios();
    s.scenarios[0].flags = s.flags;
    s.scenarios[0].green = s.green;
    s.scenarioId = 's1';
  }
  // ajoute les scénarios qui n'existaient pas encore dans une partie déjà commencée
  for (const d of freshScenarios()) if (!s.scenarios.find((x) => x.id === d.id)) s.scenarios.push(d);
  return s;
}

const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

function reduce(s, a) {
  const P = (id) => s.players.find((p) => p.id === id);
  const F = (id) => s.flags.find((f) => f.id === id);
  const cur = P(s.currentId);
  const alert = (type, extra = {}) => { s.alert = { id: uid(), ts: Date.now(), type, ...extra }; };
  const need = (x, msg) => { if (!x) throw new Error(msg); return x; };
  const showOnly = (f) => s.flags.forEach((x) => (x.shown = x === f));

  switch (a.type) {
    // ---------- joueurs ----------
    case 'addPlayer':
      s.players.push({ id: a.id || uid(), name: (a.name || 'Joueur').trim(), photo: !!a.photo, lives: s.maxLives, status: 'attente', flags: [] });
      break;
    case 'updatePlayer': {
      const p = need(P(a.id), 'Joueur introuvable');
      if (a.name !== undefined) p.name = a.name.trim() || p.name;
      if (a.photo !== undefined) p.photo = !!a.photo;
      break;
    }
    case 'removePlayer':
      s.players = s.players.filter((p) => p.id !== a.id);
      if (s.currentId === a.id) s.currentId = null;
      break;
    case 'movePlayer': {
      const i = s.players.findIndex((p) => p.id === a.id), j = i + a.dir;
      if (i < 0 || j < 0 || j >= s.players.length) break;
      [s.players[i], s.players[j]] = [s.players[j], s.players[i]];
      break;
    }
    case 'lives': {
      const p = need(P(a.id), 'Joueur introuvable');
      p.lives = clamp(p.lives + a.delta, 0, s.maxLives);
      if (p.lives === 0) { p.status = 'out'; if (s.currentId === p.id) s.currentId = null; }
      else if (p.status === 'out') p.status = 'attente';
      break;
    }
    case 'seat': {
      if (s.winnerId) throw new Error('Partie terminée : lance une nouvelle partie');
      const p = need(P(a.id), 'Joueur introuvable');
      if (p.lives <= 0) throw new Error(`${p.name} n'a plus de vies`);
      if (cur && cur.id !== p.id) cur.status = cur.lives > 0 ? 'attente' : 'out';
      p.status = 'table';
      s.currentId = s.lastId = p.id;
      alert('arrivee', { playerId: p.id });
      break;
    }
    case 'leave':
      if (cur) cur.status = 'attente';
      s.currentId = null;
      break;

    // ---------- jeu ----------
    case 'redflag': {
      // un red flag = -1 vie, le joueur quitte la table et le suivant arrive automatiquement
      if (s.winnerId) throw new Error('Partie terminée');
      const p = need(cur, 'Personne à table');
      const f = need(F(a.flagId), 'Red flag introuvable');
      p.lives = Math.max(0, p.lives - 1);
      p.flags.push(f.id);
      showOnly(f);
      p.status = p.lives <= 0 ? 'out' : 'attente';
      s.currentId = null;
      const gameOver = s.players.length > 0 && s.players.every((x) => x.lives <= 0);
      let next = null;
      if (!gameOver) {
        const i = s.players.indexOf(p);
        for (let k = 1; k <= s.players.length; k++) {
          const q = s.players[(i + k) % s.players.length];
          if (q.lives > 0 && q.status !== 'gagnant') { next = q; break; }
        }
      }
      if (next) { next.status = 'table'; s.currentId = s.lastId = next.id; }
      alert('redflag', { playerId: p.id, flagId: f.id, eliminated: p.lives <= 0, gameOver, nextId: next ? next.id : null });
      break;
    }
    case 'greenflag': {
      // fin de la partie
      if (s.winnerId) throw new Error('Partie terminée');
      const p = need(cur, 'Personne à table');
      p.status = 'gagnant';
      s.winnerId = p.id;
      alert('greenflag', { playerId: p.id });
      break;
    }
    case 'survie': {
      // fin de la partie
      if (s.winnerId) throw new Error('Partie terminée');
      const p = need(cur, 'Personne à table');
      p.status = 'gagnant';
      s.winnerId = p.id;
      alert('survie', { playerId: p.id });
      break;
    }

    // ---------- red flags ----------
    case 'showFlag': { const f = need(F(a.id), 'Red flag introuvable'); if (a.value) showOnly(f); else f.shown = false; break; }
    case 'revealFlag': {
      const f = need(F(a.id), 'Red flag introuvable');
      f.revealed = !!a.value;
      if (f.revealed) { showOnly(f); alert('reveal', { flagId: f.id }); }
      break;
    }
    case 'addFlag': s.flags.push({ id: uid(), text: a.text || 'Nouveau [red flag]', shown: false, revealed: false }); break;
    case 'editFlag': {
      const f = need(F(a.id), 'Red flag introuvable');
      if (a.text !== undefined) f.text = a.text;
      break;
    }
    case 'deleteFlag': s.flags = s.flags.filter((f) => f.id !== a.id); break;
    case 'moveFlag': {
      const i = s.flags.findIndex((f) => f.id === a.id), j = i + a.dir;
      if (i < 0 || j < 0 || j >= s.flags.length) break;
      [s.flags[i], s.flags[j]] = [s.flags[j], s.flags[i]];
      break;
    }
    case 'editGreen': s.green.text = a.text; break;
    case 'editQuestions': {
      const sc = need(s.scenarios.find((x) => x.id === s.scenarioId), 'Scénario introuvable');
      sc.questions = String(a.text || '').split('\n').map((q) => q.trim()).filter(Boolean);
      break;
    }

    // ---------- alertes / réglages ----------
    case 'alert': alert(a.alert, { playerId: a.playerId || null }); break;
    case 'clearAlert': alert('clear'); break;
    case 'maxLives': {
      s.maxLives = clamp(Number(a.value) || 4, 1, 10);
      s.players.forEach((p) => (p.lives = Math.min(p.lives, s.maxLives)));
      break;
    }
    case 'resetGame':
      s.players.forEach((p) => { p.lives = s.maxLives; p.status = 'attente'; p.flags = []; });
      s.flags.forEach((f) => { f.shown = false; f.revealed = false; });
      s.currentId = s.lastId = s.winnerId = null;
      alert('clear');
      break;
    case 'scenario': {
      const target = need(s.scenarios.find((x) => x.id === a.id), 'Scénario introuvable');
      const cur = s.scenarios.find((x) => x.id === s.scenarioId);
      if (cur) { cur.flags = s.flags; cur.green = s.green; }
      s.scenarioId = target.id;
      s.flags = target.flags;
      s.green = target.green;
      s.flags.forEach((f) => { f.shown = false; f.revealed = false; });
      break;
    }
    case 'factoryReset': return freshState();
    default: throw new Error('Action inconnue : ' + a.type);
  }
  return s;
}


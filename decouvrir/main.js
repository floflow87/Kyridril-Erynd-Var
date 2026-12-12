/* Kyridril - Erynd Var : site vitrine. Le compteur d'arènes de la barre du haut, la Marche (la
 * carte qui glisse de contrée en contrée, les portes des antres qui claquent), le décor du camp,
 * les apparitions. Aucune dépendance, aucune requête. */

// ─────────────── Liens (un seul endroit pour les changer) ───────────────

/** Le jeu dans le navigateur (et l'app installable sur l'écran d'accueil). */
const PLAY_URL = 'https://floflow87.github.io/Kyridril-Erynd-Var/';
/** La page de l'application Android : vide tant qu'elle n'est pas publiée (le bouton le dit). */
const ANDROID_URL = '';

const root = document.documentElement;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
root.classList.add('js');
if (reduceMotion) root.classList.add('rm');

for (const a of document.querySelectorAll('[data-play]')) a.href = PLAY_URL;
for (const a of document.querySelectorAll('[data-android]')) {
  const label = a.querySelector('[data-android-label]');
  if (ANDROID_URL) {
    a.href = ANDROID_URL;
    a.removeAttribute('aria-describedby');
    label.textContent = 'Android';
    document.querySelector('[data-android-note]')?.remove();
  } else {
    a.setAttribute('aria-disabled', 'true');
    a.removeAttribute('href');
    a.setAttribute('role', 'link');
    label.textContent = 'Android - bientôt';
  }
}

// ─────────────── Outils ───────────────

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const pad = (n) => String(n).padStart(2, '0');

// ─────────────── La barre du haut : le compteur d'arènes ───────────────

const nav = document.querySelector('[data-nav]');
const hud = nav.querySelector('.hud');
const hudArena = nav.querySelector('[data-arena]');
const hudChapter = nav.querySelector('[data-chapter]');
const hudBar = nav.querySelector('[data-bar]');
const CHAPTERS = [
  'Les Brumes',
  'Les Profondeurs',
  'Les Terres Brûlées',
  'Les Cendres',
  'La Corruption',
];
const ACCENTS = ['--c1', '--c2', '--c3', '--c4', '--c5'];
let shownArena = 0;
let shownLabel = '';

function setHud(arena, label, chapter) {
  if (arena !== shownArena) {
    hudArena.textContent = pad(arena);
    if (shownArena && !reduceMotion) {
      hud.classList.remove('is-tick');
      void hud.offsetWidth;
      hud.classList.add('is-tick');
    }
    shownArena = arena;
  }
  if (label !== shownLabel) {
    hudChapter.textContent = label;
    shownLabel = label;
  }
  root.style.setProperty('--accent', `var(${ACCENTS[chapter]})`);
}

// ─────────────── La Marche : chapitres et antres dans une même scène ───────────────

const track = document.querySelector('[data-marche]');
const stage = track.querySelector('.marche-stage');
const map = track.querySelector('[data-map]');
const route = map.querySelector('[data-route]');
const chapters = [...track.querySelectorAll('.chapter')];
const lords = [...track.querySelectorAll('.lord')];
const steps = [...track.querySelectorAll('.marche-steps li')];
const STEPS = steps.length; // I, 10, II, 20 … V, 50, la victoire
track.style.setProperty('--steps', String(STEPS));

// Les contrées sur la carte du monde (fractions de l'image) : la forêt, le château de cristal,
// la lave, les ruines, la forteresse corrompue - les points de passage du tracé.
const REGIONS = [
  [0.17, 0.62],
  [0.43, 0.22],
  [0.6, 0.6],
  [0.78, 0.5],
  [0.87, 0.22],
];
const pinned = !reduceMotion;

// Le tracé : sa longueur à chaque contrée (pour y poser Erynd), et sa partie parcourue.
let routeLen = 0;
const regionLen = [];
let trail = null;
if (pinned && route) {
  routeLen = route.getTotalLength();
  for (const [fx, fy] of REGIONS) {
    let best = 0;
    let bestD = Infinity;
    for (let l = 0; l <= routeLen; l += 4) {
      const pt = route.getPointAtLength(l);
      const d = Math.hypot(pt.x - fx * 1600, pt.y - fy * 900);
      if (d < bestD) {
        bestD = d;
        best = l;
      }
    }
    regionLen.push(best);
  }
  trail = route.cloneNode();
  trail.removeAttribute('data-route');
  trail.classList.add('trail');
  trail.setAttribute('pathLength', '1');
  route.after(trail);
}

let stageW = 0;
let stageH = 0;
let mapW = 0;
let mapH = 0;
function measure() {
  stageW = stage.clientWidth;
  stageH = stage.clientHeight;
  const narrow = stageW <= 900;
  // Assez grande pour que chaque contrée remplisse l'écran ; plus large sur téléphone.
  mapW = Math.max(stageW * (narrow ? 2.6 : 1.7), stageH * (16 / 9) * (narrow ? 0.95 : 1.15));
  mapH = (mapW * 9) / 16;
  map.style.setProperty('--mw', `${mapW}px`);
  map.style.setProperty('--mh', `${mapH}px`);
}

let step = -1;
let slamTimer = 0;

function showStep(next) {
  if (next === step) return;
  const prev = step;
  step = next;
  // Les étapes impaires sont les antres ; la dernière, la victoire (le dernier panneau).
  const isWin = next === STEPS - 1;
  const isLord = next % 2 === 1;
  const lordIndex = isWin ? lords.length - 1 : isLord ? (next - 1) / 2 : -1;
  const swap = () => {
    chapters.forEach((c, i) => {
      c.classList.toggle('is-on', lordIndex < 0 && next === i * 2);
      c.classList.toggle('is-past', i * 2 < next);
    });
    lords.forEach((l, i) => l.classList.toggle('is-on', i === lordIndex));
    steps.forEach((s, i) => {
      s.classList.toggle('is-on', i === next);
      s.classList.toggle('is-done', i < next);
    });
    if (lordIndex >= 0) typeLine(lords[lordIndex]);
  };
  // Entrer dans un antre : les portes claquent, l'écran tremble, le « ! » jaune ; puis elles
  // se rouvrent sur le seigneur. Partout ailleurs, la scène change sans bruit.
  if (isLord && prev !== -1 && !reduceMotion) {
    clearTimeout(slamTimer);
    stage.classList.remove('is-shut', 'is-shaking');
    void stage.offsetWidth;
    stage.classList.add('is-shut');
    slamTimer = setTimeout(() => {
      stage.classList.add('is-shaking');
      swap();
      slamTimer = setTimeout(() => {
        stage.classList.remove('is-shut');
        slamTimer = setTimeout(() => stage.classList.remove('is-shaking'), 300);
      }, 260);
    }, 170);
  } else {
    swap();
  }
}

// La réplique du seigneur, lettre à lettre, comme dans le jeu. Une seule réplique à la fois :
// la précédente est interrompue (délai et minuterie) et laissée entière.
let typingDelay = 0;
let typingTimer = 0;
let typingLine = null;
function typeLine(lord) {
  const line = lord?.querySelector('[data-line]');
  if (!line) return;
  const full = line.dataset.full ?? line.textContent.trim();
  line.dataset.full = full;
  clearTimeout(typingDelay);
  clearInterval(typingTimer);
  if (typingLine && typingLine !== line) {
    typingLine.textContent = typingLine.dataset.full;
    typingLine.removeAttribute('aria-label');
  }
  typingLine = line;
  if (reduceMotion) {
    line.textContent = full;
    return;
  }
  line.setAttribute('aria-label', full);
  let n = 0;
  const caret = document.createElement('span');
  caret.className = 'caret';
  const tick = () => {
    n = Math.min(full.length, n + 2);
    line.textContent = full.slice(0, n);
    if (n < full.length) line.append(caret);
    else {
      clearInterval(typingTimer);
      line.removeAttribute('aria-label');
    }
  };
  typingDelay = setTimeout(() => {
    tick();
    typingTimer = setInterval(tick, 28);
  }, 420);
}

function updateMarche(vh) {
  const r = track.getBoundingClientRect();
  const span = r.height - vh;
  const p = clamp(-r.top / span, 0, 0.99999);
  const raw = p * STEPS; // 0 … 11
  const next = Math.floor(raw);
  const within = raw - next;
  showStep(next);

  // Le compteur : un chapitre court de son arène 1 à 9, son antre est la 10.
  const ch = Math.min(4, Math.floor(next / 2));
  if (r.top > 0) setHud(1, CHAPTERS[0], 0);
  else if (next === STEPS - 1) setHud(50, 'Victoire', 4);
  else if (next % 2 === 1) setHud(ch * 10 + 10, CHAPTERS[ch], ch);
  else setHud(ch * 10 + 1 + Math.min(8, Math.floor(within * 9)), CHAPTERS[ch], ch);

  if (!pinned) return;
  // La carte : tenue sur la contrée du chapitre, elle glisse vers la suivante pendant l'antre.
  const f = clamp((raw - 0.5) / 2, 0, 4); // 0 au chapitre I … 4 au chapitre V
  const i = Math.min(3, Math.floor(f));
  const t = smooth(0.25, 1, f - i);
  const fx = REGIONS[i][0] + (REGIONS[i + 1][0] - REGIONS[i][0]) * t;
  const fy = REGIONS[i][1] + (REGIONS[i + 1][1] - REGIONS[i][1]) * t;
  const narrow = stageW <= 900;
  const tx = narrow ? stageW * 0.5 : stageW * 0.64;
  const ty = narrow ? stageH * 0.26 : stageH * 0.56;
  const mx = clamp(tx - fx * mapW, stageW - mapW, 0);
  const my = clamp(ty - fy * mapH, (narrow ? stageH * 0.55 : stageH) - mapH, 0);
  map.style.setProperty('--mx', `${mx.toFixed(1)}px`);
  map.style.setProperty('--my', `${my.toFixed(1)}px`);

  // Erynd sur le tracé, et le tracé parcouru derrière lui.
  if (routeLen) {
    const at = regionLen[i] + (regionLen[i + 1] - regionLen[i]) * t;
    const pt = route.getPointAtLength(at);
    map.style.setProperty('--px', `${(mx + (pt.x / 1600) * mapW).toFixed(1)}px`);
    map.style.setProperty('--py', `${(my + (pt.y / 900) * mapH).toFixed(1)}px`);
    trail.style.strokeDashoffset = String(1 - at / routeLen);
  }
}

// ─────────────── Défilement ───────────────

const navLinks = [...document.querySelectorAll('.nav-links a')];
const navTargets = navLinks.map((a) => document.querySelector(a.getAttribute('href')));
let queued = false;

function update() {
  queued = false;
  const vh = innerHeight;
  const y = scrollY;
  nav.classList.toggle('is-scrolled', y > 30);
  const max = document.documentElement.scrollHeight - vh;
  hudBar.parentElement.style.setProperty('--p', String(clamp(y / max, 0, 1)));
  updateMarche(vh);

  let active = -1;
  navTargets.forEach((t, i) => {
    if (t && t.getBoundingClientRect().top < vh * 0.4) active = i;
  });
  navLinks.forEach((a, i) => a.classList.toggle('is-active', i === active));
}
const queue = () => {
  if (!queued) {
    queued = true;
    requestAnimationFrame(update);
  }
};
addEventListener('scroll', queue, { passive: true });
addEventListener('resize', () => {
  measure();
  queue();
});
measure();
update();

// ─────────────── Taper un seigneur : les chiffres de dégâts du jeu ───────────────

const HITS = [10, 12, 22];
let hitN = 0;
for (const fig of document.querySelectorAll('.lord-figure')) {
  fig.addEventListener('pointerdown', (e) => {
    if (reduceMotion || !pinned) return;
    const lord = fig.closest('.lord');
    const box = lord.getBoundingClientRect();
    const num = document.createElement('span');
    num.className = 'hit';
    num.setAttribute('aria-hidden', 'true');
    num.textContent = String(HITS[hitN++ % 3]);
    num.style.left = `${e.clientX - box.left}px`;
    num.style.top = `${e.clientY - box.top - 20}px`;
    lord.append(num);
    fig.classList.remove('is-hit');
    void fig.offsetWidth;
    fig.classList.add('is-hit');
    setTimeout(() => num.remove(), 820);
  });
}

// ─────────────── Le camp : un décor par feu de camp ───────────────

const campImg = document.querySelector('[data-camp-img]');
const CAMP_ALT = {
  foret: 'dans la forêt',
  cristal: 'au bord du lac aux cristaux',
  lave: 'face au volcan, sous un ciel rouge',
  cendres: 'devant les ruines, sous la pleine lune',
  corruption: 'sous la forteresse corrompue et son ciel violet',
};
for (const b of document.querySelectorAll('[data-camp]')) {
  b.addEventListener('click', () => {
    const id = b.dataset.camp;
    for (const o of document.querySelectorAll('[data-camp]'))
      o.setAttribute('aria-pressed', String(o === b));
    const swap = () => {
      campImg.srcset = `assets/camp-${id}-800.webp 800w, assets/camp-${id}-1400.webp 1400w`;
      campImg.src = `assets/camp-${id}-1400.webp`;
      campImg.alt = `Le camp d’Erynd ${CAMP_ALT[id]} : Erynd assis devant sa tente, le feu, l’établi et Koda endormi`;
    };
    if (reduceMotion) return swap();
    campImg.classList.add('is-swapping');
    setTimeout(() => {
      swap();
      campImg.addEventListener('load', () => campImg.classList.remove('is-swapping'), {
        once: true,
      });
      setTimeout(() => campImg.classList.remove('is-swapping'), 600);
    }, 160);
  });
}

// ─────────────── Le Bestiaire qui défile : une seconde rangée pour boucler ───────────────

const row = document.querySelector('[data-marquee]');
if (row && !reduceMotion) {
  for (const li of [...row.children]) {
    const copy = li.cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    copy.querySelector('img').alt = '';
    row.append(copy);
  }
}

// ─────────────── Apparitions ───────────────

if (!reduceMotion && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        }
      }
    },
    { threshold: 0.15, rootMargin: '0px 0px -6% 0px' }
  );
  for (const el of document.querySelectorAll('[data-reveal]')) io.observe(el);
} else {
  for (const el of document.querySelectorAll('[data-reveal]')) el.classList.add('is-in');
}

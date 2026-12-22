// Animacions: reprodueix sobre la taula, pas a pas, el que el motor diu que ha passat en una jugada.
// Cada carta té el seu efecte propi a CARD_FX (què llança i què crida).
import type { BoardView, GameEvent } from './engine';

/** L'efecte propi de cada carta: l'emoji que vola i el crit que surt. */
export const CARD_FX: Record<string, { emoji: string; shout: string }> = {
  // Política i Procés
  tertulia: { emoji: '💬', shout: 'Zasca!' },
  conseller: { emoji: '🚪', shout: 'Fora!' },
  portaveu: { emoji: '💊', shout: 'Zzz…' },
  comissio: { emoji: '🗂️', shout: 'Citat a declarar!' },
  assessor: { emoji: '🫶', shout: 'T’estimo!' },
  full_ruta: { emoji: '🗺️', shout: 'Divuit mesos!' },
  mocio: { emoji: '🗳️', shout: 'Censurat!' },
  amnistia: { emoji: '📜', shout: 'Amnistiat!' },
  // Turisme i Gentrificació
  patinet: { emoji: '🛴', shout: 'Atropellat!' },
  nomada: { emoji: '💻', shout: 'Coworking!' },
  paella: { emoji: '🥘', shout: 'Paella i sangria!' },
  free_tour: { emoji: '☂️', shout: 'Follow me!' },
  fons_voltor: { emoji: '🦅', shout: 'Comprat!' },
  pis_turistic: { emoji: '🔑', shout: 'Desnonat!' },
  happy_hour: { emoji: '🍷', shout: 'Happy hour!' },
  creuer: { emoji: '🚢', shout: 'Desembarquen!' },
  // Futbol
  periquito: { emoji: '🧢', shout: 'Pressió alta!' },
  arbitre: { emoji: '🟨', shout: 'Targeta!' },
  galactic: { emoji: '🧮', shout: 'A deure!' },
  president_club: { emoji: '🧮', shout: 'Una palanca!' },
  palanca: { emoji: '🎰', shout: 'Palanca!' },
  var: { emoji: '📺', shout: 'Anul·lat!' },
  gol_93: { emoji: '⚽', shout: 'GOOOL!' },
  // Mitologia i Tradició
  caganer: { emoji: '💩', shout: 'Bona sort!' },
  dona_aigua: { emoji: '💧', shout: 'Aigua neta!' },
  diable: { emoji: '🧨', shout: 'Correfoc!' },
  drac: { emoji: '🔥', shout: 'Socarrimats!' },
  tio: { emoji: '🎁', shout: 'Caga tió!' },
  calcotada: { emoji: '🔥', shout: 'Bon profit!' },
  // La Villa y Corte
  inspector: { emoji: '🫘', shout: 'Confiscat!' },
  jutge: { emoji: '🔨', shout: 'Imputat!' },
  toro: { emoji: '🎤', shout: '¿Por qué?' },
  llotja: { emoji: '💶', shout: 'Cap al palco!' },
  deficit: { emoji: '💸', shout: 'Solidaritat!' },
  // MQMF
  xavi: { emoji: '📲', shout: 'Negoci segur!' },
  clave: { emoji: '💸', shout: 'Estafat!' },
  cateura: { emoji: '🥨', shout: 'Auf Wiedersehen!' },
  meca: { emoji: '🍫', shout: 'Proteïna!' },
  gullon: { emoji: '💩', shout: 'Quina pudor!' },
  onta: { emoji: '🪙', shout: 'Baixa’t l’app!' },
  // Ordre Mundial
  trampa: { emoji: '📦', shout: 'Aranzels!' },
  putxi: { emoji: '🪆', shout: 'Operació especial!' },
  motoserra: { emoji: '🪚', shout: 'Afuera!' },
  kim: { emoji: '🚀', shout: 'Míssil de prova!' },
  davos: { emoji: '⛷️', shout: 'Networking!' },
  cimera: { emoji: '📸', shout: 'Foto de família!' },
  sancions: { emoji: '🚫', shout: 'Sancionat!' },
  // Nàpols
  pizza: { emoji: '🍕', shout: 'Mamma mia!' },
  guia: { emoji: '☂️', shout: 'Això és molt antic!' },
  nonna: { emoji: '🩴', shout: 'Espardenyada!' },
  gennaro: { emoji: '🩸', shout: 'Miracle!' },
  vesuvi: { emoji: '🌋', shout: 'Erupció!' },
  pinya: { emoji: '🍍', shout: 'Sacrilegi!' },
  cafe: { emoji: '☕', shout: 'Sospeso!' },
  carterista: { emoji: '👛', shout: 'La cartera!' },
  // Tecnobros i IA
  guru: { emoji: '🧘', shout: 'Disrupció!' },
  xatbot: { emoji: '📊', shout: 'Tens tota la raó!' },
  criptobro: { emoji: '🪙', shout: 'To the moon!' },
  zuckerbot: { emoji: '📜', shout: 'Accepto les condicions!' },
  prompt: { emoji: '⌨️', shout: 'Si us plau!' },
  actualitzacio: { emoji: '🔄', shout: 'Reiniciant…' },
  ronda: { emoji: '💰', shout: 'Sèrie A!' },
  // Crisis
  rodalies: { emoji: '🚆', shout: 'Retard indeterminat' },
  eleccions: { emoji: '🗳️', shout: 'A votar!' },
  apagada: { emoji: '🔌', shout: 'S’ha anat la llum!' },
  pont: { emoji: '🌤️', shout: 'Pont!' },
};
const DEFAULT_FX = { emoji: '✨', shout: '' };

const CARD_W = 100;
const CARD_H = 126;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const center = (r: DOMRect) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
const rectOf = (el: Element) => el.getBoundingClientRect();
const unitEl = (uid: number) => document.querySelector<HTMLElement>(`[data-unit="${uid}"]`);

function layer(): HTMLElement {
  let l = document.getElementById('fx');
  if (!l) {
    l = document.createElement('div');
    l.id = 'fx';
    document.body.appendChild(l);
  }
  return l;
}

function place(el: HTMLElement, r: { left: number; top: number; width: number; height: number }): void {
  Object.assign(el.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, margin: '0' });
}

/** Una carta vola d'un punt a un altre; retorna l'element perquè qui crida decideixi quan treure'l. */
async function flyCard(cardHtml: string, from: DOMRect, to: DOMRect, ms: number): Promise<HTMLElement> {
  const wrap = document.createElement('div');
  wrap.className = 'fx-card';
  wrap.innerHTML = cardHtml;
  const a = center(from);
  const b = center(to);
  place(wrap, { left: a.x - CARD_W / 2, top: a.y - CARD_H / 2, width: CARD_W, height: CARD_H });
  layer().appendChild(wrap);
  const scale = Math.min(1.25, to.width / CARD_W);
  await wrap.animate(
    [
      { transform: 'translate(0, 0) scale(1) rotate(0deg)' },
      { transform: `translate(${(b.x - a.x) * 0.5}px, ${(b.y - a.y) * 0.5 - 30}px) scale(1.15) rotate(-4deg)`, offset: 0.5 },
      { transform: `translate(${b.x - a.x}px, ${b.y - a.y}px) scale(${scale}) rotate(0deg)` },
    ],
    { duration: ms, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'forwards' },
  ).finished;
  return wrap;
}

async function projectile(emoji: string, from: DOMRect, to: DOMRect, ms = 380): Promise<void> {
  const el = document.createElement('div');
  el.className = 'fx-proj';
  el.textContent = emoji;
  const a = center(from);
  const b = center(to);
  place(el, { left: a.x - 20, top: a.y - 20, width: 40, height: 40 });
  layer().appendChild(el);
  await el.animate(
    [
      { transform: 'translate(0, 0) scale(0.6) rotate(0deg)', opacity: 0.6 },
      { transform: `translate(${(b.x - a.x) * 0.5}px, ${(b.y - a.y) * 0.5 - 40}px) scale(1.5) rotate(180deg)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${b.x - a.x}px, ${b.y - a.y}px) scale(1) rotate(360deg)`, opacity: 1 },
    ],
    { duration: ms, easing: 'ease-in' },
  ).finished;
  el.remove();
}

/** Rètol que puja i s'esvaeix. No bloqueja: es treu sol. */
function label(text: string, at: DOMRect, tone: 'bad' | 'good' = 'bad'): void {
  if (!text.trim()) return;
  const el = document.createElement('div');
  el.className = `fx-label ${tone}`;
  el.textContent = text;
  Object.assign(el.style, { left: `${center(at).x}px`, top: `${at.top}px` });
  layer().appendChild(el);
  // Que el rètol no surti de la pantalla en mòbils.
  const half = el.offsetWidth / 2 + 6;
  el.style.left = `${Math.max(half, Math.min(innerWidth - half, center(at).x))}px`;
  void el.animate(
    [
      { transform: 'translate(-50%, 0) scale(0.6)', opacity: 0 },
      { transform: 'translate(-50%, -18px) scale(1.15)', opacity: 1, offset: 0.2 },
      { transform: 'translate(-50%, -22px) scale(1)', opacity: 1, offset: 0.7 },
      { transform: 'translate(-50%, -46px) scale(1)', opacity: 0 },
    ],
    { duration: 1200, easing: 'ease-out' },
  ).finished.then(() => el.remove());
}

const pop = (el: HTMLElement) => el.animate([{ transform: 'scale(1.3)' }, { transform: 'scale(0.94)' }, { transform: 'scale(1)' }], { duration: 280, easing: 'ease-out' });
const shake = (el: HTMLElement) =>
  el.animate(
    [{ transform: 'translate(0,0)' }, { transform: 'translate(-7px,2px) rotate(-4deg)' }, { transform: 'translate(6px,-2px) rotate(3deg)' }, { transform: 'translate(-4px,1px)' }, { transform: 'translate(0,0)' }],
    { duration: 280 },
  ).finished;
const fall = (el: HTMLElement) =>
  el.animate([{ transform: 'translateY(0) rotate(0)', opacity: 1 }, { transform: 'translateY(40px) rotate(14deg)', opacity: 0 }], { duration: 360, easing: 'ease-in', fill: 'forwards' }).finished;

/** L'emoji de la crisi travessa la fila d'una banda a l'altra mentre la fila s'enfosqueix. */
async function sweep(row: HTMLElement, emoji: string): Promise<void> {
  const r = rectOf(row);
  const el = document.createElement('div');
  el.className = 'fx-proj big';
  el.textContent = emoji;
  place(el, { left: r.left - 30, top: r.top + r.height / 2 - 28, width: 56, height: 56 });
  layer().appendChild(el);
  void row.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(0.72) saturate(0.6)' }, { filter: 'brightness(1)' }], { duration: 750 });
  await el.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${r.width + 10}px)` }], { duration: 750, easing: 'ease-in-out' }).finished;
  el.remove();
}

/**
 * Reprodueix una jugada pas a pas. Abans de cada pas la taula encara mostra l'estat anterior;
 * `apply` la redibuixa amb l'estat de després d'aquell pas, al moment que toca.
 */
export async function playEvents(o: { events: GameEvent[]; origin: DOMRect; cardHtml: string; apply: (v: BoardView) => void }): Promise<void> {
  if (o.events.length === 0) return;
  if (reduced()) return o.apply(o.events[o.events.length - 1].view);
  let src = o.origin; // d'on surten els efectes: la unitat que ha entrat o la carta especial mostrada
  let showcase: HTMLElement | null = null;

  for (const ev of o.events) {
    const fx = CARD_FX[ev.card] ?? DEFAULT_FX;
    switch (ev.t) {
      case 'vanish': {
        const el = unitEl(ev.uid);
        if (el) {
          label('💨 Fum!', rectOf(el), 'good');
          await el.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.6) translateY(-24px)' }], { duration: 380, fill: 'forwards' }).finished;
        }
        o.apply(ev.view);
        break;
      }
      case 'enter': {
        o.apply(ev.view);
        const el = unitEl(ev.uid);
        if (!el) break;
        el.style.visibility = 'hidden';
        const to = rectOf(el);
        (await flyCard(o.cardHtml, o.origin, to, 420)).remove();
        el.style.visibility = '';
        pop(el);
        src = to;
        break;
      }
      case 'cast': {
        // Les especials es mostren sobre el camp de qui les juga, per no tapar el camp contrari.
        const c = center(rectOf(document.querySelector(ev.by === 0 ? '.field.me' : '.field.opp')!));
        const to = new DOMRect(c.x - CARD_W * 0.6, c.y - CARD_H * 0.6, CARD_W * 1.2, CARD_H * 1.2);
        showcase = await flyCard(o.cardHtml, o.origin, to, 380);
        src = to;
        await wait(220);
        o.apply(ev.view);
        break;
      }
      case 'hit': {
        const el = unitEl(ev.target.uid);
        if (el) {
          const r = rectOf(el);
          await projectile(fx.emoji, src, r);
          const amount = ev.kind === 'weaken' ? '→ 1' : ev.kind === 'destroy' ? '' : `−${ev.target.n}`;
          label([ev.magnet ? 'Al cap del Tugas!' : fx.shout, amount].filter(Boolean).join(' '), r);
          await shake(el);
          if (ev.target.died) await fall(el);
        }
        o.apply(ev.view);
        const after = unitEl(ev.target.uid);
        if (after) pop(after);
        break;
      }
      case 'wave': {
        label(fx.shout, src);
        await Promise.all(ev.targets.map(async (h, i) => {
          const el = unitEl(h.uid);
          if (!el) return;
          await wait(i * 70);
          await projectile(fx.emoji, src, rectOf(el), 320);
          label(`−${h.n}`, rectOf(el));
          await shake(el);
          if (h.died) await fall(el);
        }));
        o.apply(ev.view);
        break;
      }
      case 'buff': {
        label(`${fx.emoji} ${fx.shout}`, src, 'good');
        await wait(180);
        o.apply(ev.view);
        for (const uid of ev.uids) {
          const el = unitEl(uid);
          if (!el) continue;
          pop(el);
          label(`+${ev.n}`, rectOf(el), 'good');
        }
        await wait(480);
        break;
      }
      case 'summon': {
        o.apply(ev.view);
        const els = ev.uids.map(unitEl).filter((e): e is HTMLElement => !!e);
        els.forEach((e) => (e.style.visibility = 'hidden'));
        if (els[0]) label(`${fx.emoji} ${fx.shout}`, rectOf(els[0]), 'good');
        for (const el of els) {
          await projectile(fx.emoji, src, rectOf(el), 240);
          el.style.visibility = '';
          pop(el);
        }
        await wait(200);
        break;
      }
      case 'draw': {
        const bar = document.querySelector(ev.by === 0 ? '.pbar.me' : '.pbar.opp');
        if (bar) {
          await projectile('🂠', src, rectOf(bar), 320);
          label(`🂠 +${ev.n} ${ev.n > 1 ? 'cartes' : 'carta'}`, rectOf(bar), 'good');
        }
        o.apply(ev.view);
        await wait(250);
        break;
      }
      case 'crisis': {
        const rows = Array.from(document.querySelectorAll<HTMLElement>(`[data-rowkey$="-${ev.row}"]`));
        await Promise.all(rows.map((r) => sweep(r, fx.emoji)));
        o.apply(ev.view);
        document.querySelectorAll<HTMLElement>(`[data-rowkey$="-${ev.row}"]`).forEach((r) => label(`⚠️ ${fx.shout || 'Crisi!'}`, rectOf(r)));
        await wait(350);
        break;
      }
      case 'clear': {
        const t = rectOf(document.querySelector('.table')!);
        const el = document.createElement('div');
        el.className = 'fx-proj big';
        el.textContent = '☀️';
        const c = center(t);
        place(el, { left: c.x - 28, top: c.y - 28, width: 56, height: 56 });
        layer().appendChild(el);
        await el.animate([{ transform: 'scale(0.4) rotate(0deg)', opacity: 0 }, { transform: 'scale(4) rotate(90deg)', opacity: 1, offset: 0.6 }, { transform: 'scale(5) rotate(120deg)', opacity: 0 }], { duration: 700 }).finished;
        el.remove();
        o.apply(ev.view);
        break;
      }
      case 'drain': {
        const from = unitEl(ev.from.uid);
        const to = ev.to !== null ? unitEl(ev.to) : null;
        if (from) {
          const fr = rectOf(from);
          label(`${fx.shout} −${ev.from.n}`, fr);
          await shake(from);
          await projectile('💸', fr, to ? rectOf(to) : src);
          if (ev.from.died) await fall(from);
        }
        o.apply(ev.view);
        const gained = ev.to !== null ? unitEl(ev.to) : null;
        if (gained) { pop(gained); label(`+${ev.from.n}`, rectOf(gained), 'good'); }
        await wait(320);
        break;
      }
      case 'convert': {
        const el = unitEl(ev.uid);
        const was = el ? rectOf(el) : src;
        if (el) {
          await projectile(fx.emoji, src, was);
          label(fx.shout, was, 'good');
          await shake(el);
        }
        o.apply(ev.view);
        const now = unitEl(ev.uid);
        if (now) {
          const to = rectOf(now);
          await now.animate([{ transform: `translate(${was.left - to.left}px, ${was.top - to.top}px)` }, { transform: 'translate(0, 0)' }], { duration: 480, easing: 'ease-in-out' }).finished;
          pop(now);
        }
        break;
      }
      case 'revive': {
        o.apply(ev.view);
        const el = unitEl(ev.uid);
        if (el) {
          label(`${fx.emoji} ${fx.shout}`, rectOf(el), 'good');
          await el.animate([{ opacity: 0, transform: 'translateY(34px) scale(0.8)' }, { opacity: 1, transform: 'translateY(0) scale(1)' }], { duration: 480, easing: 'ease-out' }).finished;
        }
        break;
      }
      case 'scam': {
        const x = unitEl(ev.xavi);
        const c = unitEl(ev.clave.uid);
        if (x && c) {
          label('📲 Negoci segur!', rectOf(x), 'good');
          await wait(250);
          await projectile('💸', rectOf(c), rectOf(x));
          label(`Estafat! −${ev.clave.n}`, rectOf(c));
          await shake(c);
          if (ev.clave.died) await fall(c);
        }
        o.apply(ev.view);
        const x2 = unitEl(ev.xavi);
        if (x2) { pop(x2); label('+3', rectOf(x2), 'good'); }
        await wait(320);
        break;
      }
    }
  }

  if (showcase) {
    await showcase.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' }).finished;
    showcase.remove();
  }
  await wait(120);
}

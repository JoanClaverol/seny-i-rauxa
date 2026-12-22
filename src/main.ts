import './style.css';
import { CARDS, FACTIONS, ROWS, TRAITS, type CardDef, type Faction, type Row } from './cards';
import {
  freshness, type Memory, randomDeck, defOf, MULLIGAN, mulligan, needsTarget, newGame, pass, playCard, spawn, validTargets, viewOf, whyNotPlayable,
  type BoardView, type Game, type RoundResult, type UnitView,
} from './engine';
import { aiMove, aiMulligan, LEVELS, type Level } from './ai';
import { playEvents } from './fx';
import { canInstall, install, installHelp, onInstallChange } from './pwa';
import { conditionOf, isChampion, isOut, isValidRun, newRun, pick, record, rivalAt, setupMatch, STAGE_COUNT, STAGES, START_LIVES, type Run, type Trophy } from './tourney';

const app = document.getElementById('app')!;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let screen: 'menu' | 'game' | 'tstart' | 'ladder' = 'menu';
/** 'free': partida lliure del menú. 'tourney': partida de l'escala del torneig. */
let mode: 'free' | 'tourney' = 'free';
const load = <T>(key: string, fallback: T): T => { try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback; } catch { return fallback; } };
/** Desa un valor (null l'esborra). Si el navegador no deixa desar res, es juga igualment. */
function store(key: string, value: unknown): void {
  try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value)); } catch { /* sense memòria */ }
}
const savedRun = load<unknown>('torneig', null);
let run: Run | null = isValidRun(savedRun) ? savedRun : null;
const trophies: Trophy[] = load<Trophy[]>('trofeus', []);
const saveRun = () => store('torneig', run);
/** El resultat de la partida de torneig en curs ja s'ha apuntat. */
let recorded = false;
/** Cartes que has tingut a la mà a l'última partida: la següent procura donar-te'n d'altres. */
let seen: string[] = load<string[]>('vistes', []);
let seeing = new Set<string>();
/** Memòria llarga: quan vas veure cada carta per última vegada. Les que fa temps que no surten tenen prioritat. */
const memory: Memory = load<Memory>('memoria', { game: 0, last: {} });
const remember = (ids: Iterable<string>) => { for (const id of ids) memory.last[id] = memory.game; store('memoria', memory); };
/** Apunta el que hi ha ara a la mà. Es desa sobre la marxa per si es tanca l'app a mitja partida. */
function noteSeen(): void {
  for (const h of g.players[0].hand) if (!CARDS[h.cardId].token) seeing.add(h.cardId);
  seen = [...seeing];
  store('vistes', seen);
  remember(seen);
}
/** El rival d'una fase, amb el nom de la fase i el seu nivell. */
const stageInfo = (i: number) => ({ ...rivalAt(run!, i), stage: STAGES[i].name, level: STAGES[i].level });
const rival = () => stageInfo(Math.min(run!.stage, STAGE_COUNT - 1));
/** Canvi de cartes inicial: les cartes de la mà marcades per tornar al mall, o null si ja s'ha fet. */
let mull: number[] | null = null;
/** En guanyar la fase de descans es recupera una vida: s'avisa al rètol de victòria. */
let rested = false;
const rivalLabel = () => (mode === 'tourney' ? `${playing.emoji} ${playing.name}` : `${LEVELS[level].emoji} ${LEVELS[level].name}`);
/** Contra qui es juga la partida de torneig actual (no canvia quan s'apunta la victòria). */
let playing: ReturnType<typeof stageInfo> = { ...STAGES[0].pool[0], stage: STAGES[0].name, level: STAGES[0].level };
let picked: Faction[] = [];
let rivalFactions: Faction[] = [];
const savedLevel = load<Level | null>('nivell', null);
let level: Level = savedLevel && savedLevel in LEVELS ? savedLevel : 'normal';
let g: Game;
let targeting: { handUid: number; targets: number[] } | null = null;
let busy = false;
let animating = false;
/** Durant una animació, la taula es dibuixa des d'aquesta vista i no des de l'estat final. */
let displayView: BoardView | null = null;
const view = (): BoardView => displayView ?? viewOf(g);
const rowTotal = (p: 0 | 1, row: Row) => view().rows[p][row].reduce((s, u) => s + u.s, 0);
const sideTotal = (p: 0 | 1) => (Object.keys(ROWS) as Row[]).reduce((s, r) => s + rowTotal(p, r), 0);
let banner: RoundResult | null = null;
/** Número de partida en pantalla: el que quedi a mitges d'una altra (animacions, torn del rival) s'atura. */
let match = 0;
class Abandoned extends Error {}

/** Partida a mitges, desada a cada jugada: si el mòbil tanca l'app o surts al menú, es pot continuar. */
interface Saved { v: 1; g: Game; mull: number[] | null; seenRound: number; seeing: string[]; level: Level; picked: Faction[]; rivalFactions: Faction[]; playing: ReturnType<typeof stageInfo>; run: string }
const slot = (m: typeof mode) => (m === 'tourney' ? 'partida-torneig' : 'partida-lliure');
const runKey = () => (run ? `${run.faction}-${run.stage}-${run.lives}-${run.games}` : '');
function saveGame(): void {
  if (g.phase === 'over') return store(slot(mode), null);
  const s: Saved = { v: 1, g: { ...g, events: [] }, mull, seenRound, seeing: [...seeing], level, picked, rivalFactions, playing, run: mode === 'tourney' ? runKey() : '' };
  store(slot(mode), s);
}
function savedGame(m: typeof mode): Saved | null {
  const s = load<Saved | null>(slot(m), null);
  try {
    if (!s || s.v !== 1 || s.g.phase !== 'play' || (m === 'tourney' && s.run !== runKey())) return null;
    const ids = s.g.players.flatMap((p) => [...p.deck, ...p.discard, ...p.hand.map((h) => h.cardId), ...Object.values(p.rows).flat().map((u) => u.cardId)]);
    return ids.every((id) => CARDS[id]) ? s : null;
  } catch { return null; }
}
function resume(m: typeof mode): boolean {
  const s = savedGame(m);
  if (!s) return false;
  mode = m;
  g = s.g;
  if (m === 'free') { level = s.level; picked = s.picked; rivalFactions = s.rivalFactions; }
  playing = s.playing;
  recorded = false; rested = false;
  openTable();
  mull = s.mull; seenRound = s.seenRound; seeing = new Set(s.seeing);
  if (mull) render(); else afterAction();
  return true;
}
/** Atura tot el que estigués passant a la taula. */
function stopTable(): void {
  match++;
  animating = false; busy = false; displayView = null;
  document.getElementById('fx')?.replaceChildren();
}
function openTable(): void {
  stopTable();
  targeting = null; banner = null; seenRound = 0; spotlight = null;
  sheet = null; help = false; rivalCard = null; toast = '';
  screen = 'game';
}
let seenRound = 0;
let toast = '';
let toastTimer = 0;
let spotlight: string | null = null;
/** Al mòbil no hi ha ratolí: el primer toc ensenya la carta en una fitxa i des d'allà es juga. */
const touch = matchMedia('(hover: none), (max-width: 720px)');
let sheet: { cardId: string; handUid?: number } | null = null;
let help = false;
let installing = false;
let rivalCard: string | null = null;

// ───────────── Plantilles ─────────────

function traitsOf(def: CardDef): Array<keyof typeof TRAITS> {
  const t: Array<keyof typeof TRAITS> = [];
  if (def.hero) t.push('hero');
  if (def.spy) t.push('spy');
  if (def.resilient) t.push('resilient');
  if (def.special === 'colla') t.push('colla');
  if (def.returns) t.push('returns');
  if (def.fleeting) t.push('fleeting');
  if (def.magnet) t.push('magnet');
  return t;
}

function cardHTML(def: CardDef, o: { cls?: string; attrs?: string; flavor?: boolean } = {}): string {
  const tags = traitsOf(def).map((t) => `<b class="kw">${TRAITS[t].name}</b>`).join(' ');
  const rules = [tags, def.text].filter(Boolean).join('. ');
  const foot = def.type === 'unitat' ? `<span class="foot-icon">${ROWS[def.row!].emoji}</span> ${ROWS[def.row!].name}` : '<span class="foot-icon">★</span> Especial';
  const footCls = def.type === 'unitat' ? `rowbar r-${def.row}` : 'rowbar r-none';
  return `<div class="card f-${def.faction} ${def.hero ? 'hero' : ''} ${o.cls ?? ''}" data-card="${def.id}" ${o.attrs ?? ''}>
    <div class="cost">${def.type === 'unitat' ? def.forca : '★'}</div>
    <div class="art">${def.emoji}</div>
    <div class="name">${def.name}</div>
    <div class="rules">${rules}</div>
    ${o.flavor ? `<div class="flavor">${def.flavor}</div>` : ''}
    <div class="stats spell ${footCls}">${foot}</div>
  </div>`;
}

function previewHTML(): string {
  if (!spotlight) return legendHTML();
  const def = CARDS[spotlight];
  const help = kwHelp(def);
  return cardHTML(def, { cls: 'big', flavor: true }) + `<div class="faction-tag">${factionTag(def)}</div>` + help;
}

const kwHelp = (def: CardDef) => traitsOf(def).map((t) => `<p class="kwhelp"><b>${TRAITS[t].name}:</b> ${TRAITS[t].help}</p>`).join('');
const factionTag = (def: CardDef) => (def.faction === 'neutral' ? '⚠️ Neutral: pot sortir a qualsevol mall' : `${FACTIONS[def.faction].emoji} ${FACTIONS[def.faction].name}`);

function legendHTML(): string {
  return `<div class="legend"><h3>Com es juga</h3>
      <p>Guanya <b>2 de 3 rondes</b>. A cada torn jugues <b>una carta</b> o <b>passes</b>; si passes, ja no jugues més aquella ronda.</p>
      <p>Cada unitat suma la seva força al <b>Carrer</b>, als <b>Despatxos</b> o a les <b>Xarxes</b>. Guanya la ronda qui suma més. Qui la perd, perd un Seny 🧠.</p>
      <p>Comences amb 10 cartes i gairebé no en robes més: no les cremis totes a la primera ronda.</p>
      ${(['hero', 'spy', 'resilient', 'colla'] as const).map((k) => `<p><b>${TRAITS[k].name}:</b> ${TRAITS[k].help}</p>`).join('')}
      <p><b>Crisi:</b> totes les unitats d’una fila, teves i del rival, valen 1 fins al final de la ronda. Els malls en porten dues o tres, i sovint un Pont Festiu que les acaba.</p>
      <p class="dim">${touch.matches ? 'Toca una carta per llegir-la sencera i jugar-la.' : 'Passa el ratolí per sobre d’una carta per llegir-la sencera.'}</p></div>`;
}

const logHTML = () => g.log.slice(-60).map((l) => `<div class="${l.startsWith('—') ? 'turnline' : ''}">${l}</div>`).join('');

/** Fitxa d'una carta, a baix de la pantalla: text sencer i, si és de la mà, el botó per jugar-la o canviar-la. */
function sheetHTML(): string {
  if (!sheet || animating) return '';
  const def = CARDS[sheet.cardId];
  let act = '';
  if (sheet.handUid !== undefined) {
    if (mull) {
      const on = mull.includes(sheet.handUid);
      act = on || mull.length < MULLIGAN
        ? `<button class="primary" data-action="swap">${on ? 'Me la quedo' : 'Canvia-la'}</button>`
        : `<span class="why">Només en pots canviar ${MULLIGAN}.</span>`;
    } else {
      const why = busy || g.active !== 0 ? 'Encara no és el teu torn.' : whyNotPlayable(g, 0, sheet.handUid);
      act = why ? `<span class="why">${why}</span>` : '<button class="primary" data-action="playsheet">Juga-la</button>';
    }
  }
  const where = def.type === 'unitat' ? `${ROWS[def.row!].emoji} ${ROWS[def.row!].name}${def.spy ? ' del rival' : ''}` : '★ Especial';
  return `<div class="sheet f-${def.faction}" role="dialog" aria-label="${def.name}">
    <div class="sh-head"><span class="sh-emoji">${def.emoji}</span>
      <div class="sh-title"><h3>${def.name}</h3><span>${def.type === 'unitat' ? `Força ${def.forca} · ` : ''}${where}</span></div></div>
    <div class="sh-body">${def.text ? `<p>${def.text}</p>` : ''}${kwHelp(def)}<p class="sh-flavor">${def.flavor}</p><p class="sh-fac">${factionTag(def)}</p></div>
    <div class="sh-actions">${act}<button data-action="closesheet">Tanca</button></div>
  </div>`;
}

const helpHTML = () => (help ? `<div class="overlay"><div class="modal help">${legendHTML()}
  <h3>Què ha passat</h3><div class="help-log">${logHTML()}</div>
  <div class="buttons"><button class="primary" data-action="help">Torna a la partida</button><button data-action="menu">Surt al menú</button></div></div></div>` : '');

function unitHTML(u: UnitView): string {
  const def = CARDS[u.cardId];
  const s = u.s;
  const cls = ['unit', `f-${def.faction}`];
  if (def.hero) cls.push('hero');
  if (targeting?.targets.includes(u.uid)) cls.push('targetable');
  const mood = s > def.forca! ? 'up' : s < def.forca! ? 'down' : '';
  return `<div class="${cls.join(' ')}" data-card="${def.id}" data-unit="${u.uid}">
    <div class="cost ${mood}">${s}</div>
    <div class="art">${def.emoji}</div>
    <div class="name">${def.name}</div>
  </div>`;
}

function rowHTML(p: 0 | 1, row: Row): string {
  const units = view().rows[p][row];
  const crisis = view().crises[row];
  return `<div class="row r-${row} ${crisis ? 'crisis' : ''}" data-rowkey="${p}-${row}">
    <div class="row-label"><span class="row-emoji">${ROWS[row].emoji}</span><span class="row-name">${ROWS[row].name}</span>${crisis ? '<span class="crisis-tag">⚠️ Crisi</span>' : ''}</div>
    <div class="row-units">${units.map(unitHTML).join('')}</div>
    <div class="row-score">${rowTotal(p, row)}</div>
  </div>`;
}

function playerBarHTML(idx: 0 | 1): string {
  const p = g.players[idx];
  const lives = '🧠'.repeat(p.lives) + '<span class="lost">🧠</span>'.repeat(Math.max(0, 2 - p.lives));
  const facs = (mode === 'tourney' ? (idx === 0 ? [run!.faction] : playing.factions) : idx === 0 ? picked : rivalFactions).map((f) => FACTIONS[f].emoji).join(' ');
  const winning = sideTotal(idx) > sideTotal(idx === 0 ? 1 : 0);
  return `<div class="pbar ${idx === 0 ? 'me' : 'opp'} ${g.phase === 'play' && g.active === idx && !banner ? 'active' : ''}">
    <div class="who">${idx === 0 ? 'Tu' : rivalLabel()} <span class="facs">${facs}</span></div>
    <div class="lives" title="Seny">${lives}</div>
    <div class="counts"><b>✋ ${p.hand.length}</b> a la mà · <b>🂠 ${p.deck.length}</b> al mall</div>
    ${p.passed ? '<div class="passed">Ha passat</div>' : ''}
    <div class="total ${winning ? 'winning' : ''}">${sideTotal(idx)}</div>
  </div>`;
}

function hintAndButtons(): { hint: string; buttons: string } {
  if (g.phase === 'over' || banner || animating) return { hint: '', buttons: '' };
  if (mull) {
    return {
      hint: `Abans de començar pots canviar fins a ${MULLIGAN} cartes: ${touch.matches ? 'toca' : 'clica'} les que vulguis tornar al mall.`,
      buttons: `<button class="primary" data-action="mulldone">${mull.length ? `Canvia’n ${mull.length}` : 'Em quedo la mà'}</button>`,
    };
  }
  if (targeting) {
    const def = defOf(g.players[0].hand.find((h) => h.uid === targeting!.handUid)!);
    return { hint: `Tria una unitat enemiga per a «${def.name}».`, buttons: `<button data-action="cancel">Cancel·la</button>` };
  }
  if (busy || g.active === 1) return { hint: 'El rival rumia…', buttons: '' };
  const hint = g.players[1].passed ? 'El rival ha passat. Juga fins a superar-lo o passa tu també.' : `Ronda ${g.round}: juga una carta o passa.`;
  if (touch.matches && rivalCard && !g.players[1].passed) {
    return { hint: `<span class="last" data-card="${rivalCard}">Rival: ${CARDS[rivalCard].emoji} <u>${CARDS[rivalCard].name}</u></span>`, buttons: `<button data-action="pass">Passa 🏳️</button>` };
  }
  return { hint, buttons: `<button data-action="pass">Passa 🏳️</button>` };
}

function bannerHTML(): string {
  if (animating) return '';
  if (g.phase === 'over') {
    const win = g.winner === 0;
    const draw = g.winner === 'draw';
    const lines = draw
      ? ['Empat. Tothom reclama la victòria a la roda de premsa.']
      : win
        ? ['Victòria històrica. Demà ningú se’n recordarà, però avui toca cava.', 'Has guanyat. La Generalitat ja prepara una comissió per estudiar-ho.', 'Ho tenies a tocar i, per un cop, ho has tocat.']
        : ['Has perdut, però amb molta dignitat. O això dirà el comunicat.', 'Derrota. Culpa de l’àrbitre, de Madrid i de Rodalies, per aquest ordre.', 'Has perdut el Seny. La Rauxa sola no paga el lloguer.'];
    const r = g.lastRound!;
    return `<div class="overlay"><div class="modal">
      <div class="big-emoji">${draw ? '🤝' : win ? '🏆' : '💀'}</div>
      <h2>${draw ? 'Empat' : win ? 'Has guanyat!' : 'Has perdut'}</h2>
      <p class="score-line">Última ronda: ${r.scores[0]} a ${r.scores[1]}</p>
      <p>${lines[(r.scores[0] + r.scores[1]) % lines.length]}</p>
      ${mode === 'tourney' ? tourneyResultHTML() : '<button class="primary" data-action="menu">Torna-hi</button>'}
    </div></div>`;
  }
  if (!banner) return '';
  const title = banner.winner === null ? 'Ronda empatada' : banner.winner === 0 ? `T’endús la ronda ${banner.round}` : `El rival s’endú la ronda ${banner.round}`;
  return `<div class="overlay"><div class="modal">
    <h2>${title}</h2>
    <p class="score-line">${banner.scores[0]} a ${banner.scores[1]}</p>
    <p>${banner.winner === null ? 'Tots dos perdeu un Seny.' : banner.winner === 0 ? 'El rival perd un Seny.' : 'Perds un Seny.'} La taula es buida i comença la ronda ${g.round}.</p>
    <button class="primary" data-action="continue">Continua</button>
  </div></div>`;
}

/** Peu del rètol de final de partida quan es juga el torneig. */
function tourneyResultHTML(): string {
  const r = run!;
  if (g.winner === 0) {
    return `<p class="t-note">${playing.emoji} ${playing.beaten}</p>${rested ? '<p class="t-note">☕ Descans a mitja escala: recuperes una vida ❤️</p>' : ''}
      <button class="primary" data-action="ladder">${isChampion(r) ? 'Recull la copa 🏆' : 'Tria la teva carta'}</button>`;
  }
  if (g.winner === 1) {
    return `<p class="t-note">${isOut(r) ? 'T’has quedat sense vides.' : r.lives === 1 ? 'Et queda 1 vida.' : `Et queden ${r.lives} vides.`}</p>
      <button class="primary" data-action="ladder">${isOut(r) ? 'Fi del torneig' : 'Torna a l’escala'}</button>`;
  }
  return `<p class="t-note">L’empat no compta: es repeteix la partida.</p><button class="primary" data-action="ladder">Torna a l’escala</button>`;
}

const hearts = (n: number) => '❤️'.repeat(Math.max(0, n)) + '<span class="lost">❤️</span>'.repeat(Math.max(0, START_LIVES - n));
const factionButtons = (on: (f: Faction) => boolean) => (Object.keys(FACTIONS) as Faction[]).map((f) => {
  const sample = Object.values(CARDS).filter((c) => c.faction === f && !c.token).slice(0, 5).map((c) => c.emoji).join(' ');
  return `<button class="faction f-${f} ${on(f) ? 'on' : ''}" data-faction="${f}">
    <span class="f-emoji">${FACTIONS[f].emoji}</span>
    <span class="f-name">${FACTIONS[f].name}</span>
    <span class="f-motto">${FACTIONS[f].motto}</span>
    <span class="f-sample">${sample}</span>
  </button>`;
}).join('');

function tourneyStartHTML(): string {
  return `<div class="menu">
    <h1>El Torneig</h1>
    <p class="sub">Vuit rivals que canvien a cada torneig, tres vides i una copa. Tria <b>una facció</b>: començaràs amb unes quantes de les seves cartes més fluixes, quatre de convidades i quatre figurants, i cada victòria et deixarà triar una carta nova de qualsevol facció.</p>
    <div class="factions">${factionButtons(() => false)}</div>
    <button class="start" data-action="menu">Enrere</button>
  </div>`;
}

function deckHTML(deck: string[]): string {
  const sorted = [...deck].sort((a, b) => (CARDS[b].forca ?? 0) - (CARDS[a].forca ?? 0));
  return `<div class="deck">${sorted.map((id) => {
    const c = CARDS[id];
    return `<span class="chip f-${c.faction} ${c.hero ? 'hero' : ''}" title="${c.text || c.flavor}"><b>${c.type === 'unitat' ? c.forca : '★'}</b> ${c.emoji} ${c.name}</span>`;
  }).join('')}</div>`;
}

function ladderHTML(): string {
  const r = run!;
  const steps = STAGES.map((st, i) => {
    const state = i < r.stage ? 'done' : i === r.stage && !isOut(r) ? 'next' : 'todo';
    const x = stageInfo(i);
    // Els rivals de més amunt no es descobreixen fins que hi arribes.
    const known = i <= r.stage;
    return `<li class="step ${state}">
      <span class="s-emoji">${state === 'done' ? '✅' : known ? x.emoji : '❓'}</span>
      <span class="s-body"><span class="s-stage">${st.name}</span><span class="s-name">${known ? x.name : 'Rival per descobrir'}</span>
      <span class="s-facs">${known ? `${x.factions.map((f) => `${FACTIONS[f].emoji} ${FACTIONS[f].name}`).join(' · ')} · ` : ''}nivell ${LEVELS[st.level].name}</span></span>
    </li>`;
  }).join('');

  let main: string;
  if (r.offer) {
    main = `<h2>Has guanyat! Tria una carta</h2>
      <p class="sub">${r.deck.includes('figurant') ? 'Substituirà un dels teus figurants.' : 'S’afegirà al teu mall.'}</p>
      <div class="offer">${r.offer.map((id) => `<button class="pick" data-pick="${id}">${cardHTML(CARDS[id], { cls: 'big', flavor: true })}<span class="pick-fac">${FACTIONS[CARDS[id].faction as Faction].emoji} ${FACTIONS[CARDS[id].faction as Faction].name}</span></button>`).join('')}</div>`;
  } else if (isChampion(r)) {
    main = `<div class="cup">🏆</div><h2>Copa del Seny i la Rauxa</h2>
      <p class="sub">Has guanyat el torneig amb ${FACTIONS[r.faction].emoji} ${FACTIONS[r.faction].name} i ${r.lives} ${r.lives === 1 ? 'vida' : 'vides'} de sobres. La copa és de llautó i s’ha de tornar dilluns, però el nom ja hi és gravat.</p>
      <button class="primary start" data-action="newrun">Juga un altre torneig</button>`;
  } else if (isOut(r)) {
    main = `<div class="cup">💀</div><h2>Eliminat a: ${rival().stage}</h2>
      <p class="sub">${rival().emoji} ${rival().name} t’ha deixat sense vides. Has guanyat ${r.stage} de ${STAGE_COUNT} rivals. El mall es perd; l’experiència, diuen, no.</p>
      <button class="primary start" data-action="newrun">Torna-ho a provar</button>`;
  } else {
    const x = rival();
    const cond = conditionOf(r);
    main = `<p class="s-stage">${x.stage} · rival ${r.stage + 1} de ${STAGE_COUNT}</p>
      <div class="cup">${x.emoji}</div><h2>${x.name}</h2>
      <p class="taunt">«${x.taunt}»</p>
      <p class="sub">${x.factions.map((f) => `${FACTIONS[f].emoji} ${FACTIONS[f].name}`).join(' · ')} · nivell ${LEVELS[x.level].name}</p>
      <p class="cond"><b>${cond.emoji} ${cond.name}.</b> ${cond.text}</p>
      <button class="primary start" data-action="fight">${savedGame('tourney') ? 'Continua la partida' : 'A jugar!'}</button>`;
  }
  return `<div class="tourney">
    <header class="t-head"><button data-action="menu">← Menú</button><h1>El Torneig</h1><div class="t-lives" title="Vides del torneig">${hearts(r.lives)}</div></header>
    <div class="t-grid">
      <ol class="ladder">${steps}</ol>
      <section class="t-main">${main}</section>
    </div>
    <section class="t-deck"><h3>El teu mall · ${r.deck.length} cartes</h3>${deckHTML(r.deck)}</section>
    ${!r.offer && !isChampion(r) && !isOut(r) ? '<button class="quit" data-action="quit">Abandona el torneig</button>' : ''}
  </div>`;
}

function trophiesHTML(): string {
  if (trophies.length === 0) return '<p class="tr-empty">Encara no tens cap copa. La vitrina fa eco.</p>';
  return `<ul class="trophies">${trophies.map((t) => `<li>🏆 <b>${FACTIONS[t.faction].emoji} ${FACTIONS[t.faction].name}</b> · ${hearts(t.lives)} · ${t.deck} cartes · ${t.date}</li>`).join('')}</ul>`;
}

function menuHTML(): string {
  const cards = factionButtons((f) => picked.includes(f));
  const going = run && !isChampion(run) && !isOut(run);
  return `<div class="menu">
    <h1>Seny i Rauxa</h1>
    <p class="sub">El joc de cartes on ningú se’n salva.</p>
    ${canInstall() ? '<button class="install" data-action="install">📲 Instal·la’l al mòbil</button>' : ''}
    <section class="t-banner">
      <div class="t-banner-text"><h2>🏆 El Torneig</h2>
        <p>Vuit rivals que canvien a cada torneig, tres vides i una copa. Comences amb un mall fluix i guanyes una carta a cada victòria.</p>
        ${trophiesHTML()}</div>
      <button class="primary" data-action="tourney">${going ? `Continua (rival ${run!.stage + 1} de ${STAGE_COUNT})` : run?.offer ? 'Tria la teva carta' : 'Comença el torneig'}</button>
    </section>
    <h2 class="lv-title">Partida lliure</h2>
    ${savedGame('free') ? '<button class="primary" data-action="resume">▶ Continua la partida a mitges</button>' : ''}
    <p class="sub">Tria <b>dues faccions</b>; el rival se n’endurà dues de les altres. El mall és diferent a cada partida: 7 cartes de cada facció, 7 de convidades d’altres faccions i 3 de neutrals.</p>
    <div class="factions">${cards}</div>
    <h2 class="lv-title">Qui vols de rival?</h2>
    <div class="levels">${(Object.keys(LEVELS) as Level[]).map((l) => `<button class="level ${l === level ? 'on' : ''}" data-level="${l}" aria-pressed="${l === level}">
      <span class="lv-emoji">${LEVELS[l].emoji}</span><span class="lv-name">${LEVELS[l].name}</span><span class="lv-tag">${{ facil: 'Fàcil', normal: 'Normal', dificil: 'Difícil' }[l]}</span><span class="lv-text">${LEVELS[l].text}</span>
    </button>`).join('')}</div>
    <button class="primary start" data-action="start" ${picked.length === 2 ? '' : 'disabled'}>${picked.length === 2 ? 'A jugar!' : `Tria’n ${2 - picked.length} més`}</button>
    <p class="disclaimer">Sàtira i paròdia. Qualsevol semblança amb la realitat és culpa de la realitat.</p>
    ${installing ? `<div class="overlay"><div class="modal"><h2>Instal·la el joc</h2>${installHelp()}<button class="primary" data-action="closeinstall">Entesos</button></div></div>` : ''}
  </div>`;
}

let shown = '';
function render(): void {
  if (shown !== screen) { shown = screen; window.scrollTo(0, 0); }
  if (screen === 'menu') { app.innerHTML = menuHTML(); return; }
  if (screen === 'tstart') { app.innerHTML = tourneyStartHTML(); return; }
  if (screen === 'ladder') { app.innerHTML = ladderHTML(); return; }
  const me = g.players[0];
  const { hint, buttons } = hintAndButtons();
  const myTurn = g.phase === 'play' && g.active === 0 && !busy && !banner && !animating && !mull;
  const hand = me.hand.map((h) => {
    const playable = mull ? true : myTurn && !targeting && whyNotPlayable(g, 0, h.uid) === null;
    const d = defOf(h);
    const cls = ['in-hand', playable ? 'playable' : 'unplayable', targeting?.handUid === h.uid || mull?.includes(h.uid) ? 'selected' : '', d.text || d.special || d.resilient || d.spy || d.fleeting || d.magnet ? 'has-effect' : ''].join(' ');
    return cardHTML(defOf(h), { cls, attrs: `data-hand="${h.uid}"` });
  }).join('');
  app.innerHTML = `<div class="game">
    <aside class="side">
      <h1>Seny i Rauxa</h1>
      <div id="preview">${previewHTML()}</div>
      <div class="log" id="log">${logHTML()}</div>
    </aside>
    <main class="table">
      ${playerBarHTML(1)}
      <div class="field opp">${rowHTML(1, 'xarxes')}${rowHTML(1, 'despatx')}${rowHTML(1, 'carrer')}</div>
      <div class="mid"><div class="hint">${hint}</div><div class="buttons">${buttons}<button class="help-btn" data-action="help" aria-label="Ajuda i registre">?</button></div></div>
      <div class="field me">${rowHTML(0, 'carrer')}${rowHTML(0, 'despatx')}${rowHTML(0, 'xarxes')}</div>
      ${playerBarHTML(0)}
      <div class="hand" style="--n:${Math.max(2, me.hand.length)};--cols:${Math.max(5, Math.ceil(me.hand.length / 2))}">${hand}</div>
    </main>
    ${toast ? `<div class="toast">${toast}</div>` : ''}
    ${sheetHTML()}${helpHTML()}
    ${bannerHTML()}
  </div>`;
  if (sheet && !animating) hintRow(sheet.cardId, sheet.handUid !== undefined);
  const log = document.getElementById('log')!;
  log.scrollTop = log.scrollHeight;
}

/** Il·lumina la fila on anirà una carta de la mà. */
function hintRow(id: string, fromHand: boolean): void {
  document.querySelectorAll('.row-hint').forEach((r) => r.classList.remove('row-hint'));
  if (fromHand && CARDS[id].type === 'unitat') document.querySelector(`[data-rowkey="${CARDS[id].spy ? 1 : 0}-${CARDS[id].row}"]`)?.classList.add('row-hint');
}

function say(msg: string): void {
  toast = msg;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { toast = ''; if (animating) document.querySelector('.toast')?.remove(); else render(); }, 2200);
  render();
}

// ───────────── Flux de joc ─────────────

function startGame(): void {
  const rest = (Object.keys(FACTIONS) as Faction[]).filter((f) => !picked.includes(f)).sort(() => Math.random() - 0.5);
  rivalFactions = rest.slice(0, 2);
  mode = 'free';
  g = newGame(randomDeck(picked, Math.random, freshness(memory)), randomDeck(rivalFactions), undefined, undefined, seen);
  if (level !== 'facil') mulligan(g, 1, aiMulligan(g, 1));
  beginGame();
}

/** Comença la partida contra el rival que toca de l'escala. */
function startFight(): void {
  if (!run || run.offer || isChampion(run) || isOut(run)) return;
  if (resume('tourney')) return;
  mode = 'tourney';
  playing = rival();
  recorded = false;
  rested = false;
  g = setupMatch(run, seen);
  saveRun();
  beginGame();
}

function beginGame(): void {
  openTable();
  // La partida no arrenca fins que el jugador ha fet (o ha descartat) el canvi de cartes.
  mull = [];
  seeing = new Set();
  memory.game++;
  noteSeen();
  saveGame();
  render();
}

/** Després de cada jugada: avisa si s'ha tancat una ronda i, si toca, fa jugar el rival. */
function afterAction(): void {
  noteSeen();
  if (g.lastRound && g.lastRound.round !== seenRound) {
    seenRound = g.lastRound.round;
    banner = g.phase === 'over' ? null : g.lastRound;
  }
  if (g.phase === 'over' && mode === 'tourney' && run && !recorded) {
    // El resultat s'apunta i es desa de seguida, perquè recarregar la pàgina no esborri una derrota.
    recorded = true;
    rested = record(run, g.winner === 0 ? 'win' : g.winner === 1 ? 'loss' : 'draw', freshness(memory));
    if (run.offer) remember(run.offer);
    if (isChampion(run)) {
      trophies.unshift({ date: new Date().toLocaleDateString('ca'), faction: run.faction, lives: run.lives, deck: run.deck.length });
      store('trofeus', trophies);
    }
    saveRun();
  }
  saveGame();
  render();
  if (!banner && g.phase === 'play' && g.active === 1 && !busy) void aiLoop();
}

async function aiLoop(): Promise<void> {
  const mine = match;
  busy = true;
  render();
  while (g.phase === 'play' && g.active === 1 && !banner) {
    await sleep(1000);
    if (match !== mine) return;
    const m = aiMove(g, 1, mode === 'tourney' ? playing.level : level);
    if (m.type === 'pass') pass(g, 1);
    else if (await doPlay(1, m.handUid, m.targetUid)) pass(g, 1); // si la jugada no valgués, passa: mai no es queda encallat
    if (match !== mine) return;
    saveGame();
    if (g.lastRound && g.lastRound.round !== seenRound) break;
    render();
  }
  busy = false;
  afterAction();
}

/** Juga una carta i n'anima el resultat. Retorna l'error del motor, si n'hi ha. */
async function doPlay(p: 0 | 1, handUid: number, targetUid?: number): Promise<string | null> {
  const hc = g.players[p].hand.find((h) => h.uid === handUid);
  if (!hc) return 'Aquesta carta no és a la mà.';
  const def = defOf(hc);
  // D'on surt la carta: de la teva mà, o de la barra del rival.
  const origin = (p === 0 ? document.querySelector(`[data-hand="${handUid}"]`) : document.querySelector('.pbar.opp'))!.getBoundingClientRect();
  const before = viewOf(g);
  const err = playCard(g, p, handUid, targetUid);
  targeting = null;
  if (err) return err;
  // La taula es queda com estava i es va actualitzant a cada pas de l'animació.
  const mine = match;
  displayView = before;
  animating = true;
  sheet = null;
  if (p === 1) { spotlight = def.id; rivalCard = def.id; }
  render();
  try {
    await playEvents({ events: g.events, origin, cardHtml: cardHTML(def, { cls: 'in-hand' }), apply: (v) => { if (match !== mine) throw new Abandoned(); displayView = v; render(); } });
  } catch (e) {
    // Si falla una animació, la jugada ja està feta: es mostra el resultat i es continua.
    if (match === mine) console.error(e);
  } finally {
    if (match === mine) {
      displayView = null;
      animating = false;
      document.getElementById('fx')?.replaceChildren();
    }
  }
  return null;
}

function tryPlay(handUid: number, targetUid?: number): void {
  const mine = match;
  void doPlay(0, handUid, targetUid).then((err) => { if (match === mine) { if (err) say(err); else afterAction(); } });
}

function onClick(ev: MouseEvent): void {
  const el = ev.target as HTMLElement;
  const lv = el.closest<HTMLElement>('[data-level]')?.dataset.level as Level | undefined;
  if (lv && screen === 'menu') { level = lv; store('nivell', lv); return render(); }
  const fac = el.closest<HTMLElement>('[data-faction]');
  if (fac && screen === 'tstart') {
    run = newRun(fac.dataset.faction as Faction, undefined, freshness(memory));
    saveRun();
    screen = 'ladder';
    return render();
  }
  const picking = el.closest<HTMLElement>('[data-pick]')?.dataset.pick;
  if (picking && screen === 'ladder' && run) { pick(run, picking); saveRun(); return render(); }
  if (fac) {
    const f = fac.dataset.faction as Faction;
    picked = picked.includes(f) ? picked.filter((x) => x !== f) : picked.length < 2 ? [...picked, f] : [picked[1], f];
    return render();
  }
  const action = el.closest<HTMLElement>('[data-action]')?.dataset.action;
  if (action === 'start' && picked.length === 2) return startGame();
  if (action === 'resume') { resume('free'); return; }
  if (action === 'menu') { stopTable(); help = false; screen = 'menu'; return render(); }
  if (action === 'tourney') { screen = run && !isChampion(run) && !isOut(run) ? 'ladder' : 'tstart'; return render(); }
  if (action === 'ladder') { screen = 'ladder'; return render(); }
  if (action === 'newrun') { run = null; saveRun(); screen = 'tstart'; return render(); }
  if (action === 'quit' && confirm('Segur que vols abandonar el torneig? Perdràs el mall i el progrés.')) { run = null; saveRun(); store(slot('tourney'), null); screen = 'menu'; return render(); }
  if (action === 'fight') return startFight();
  if (action === 'install') { void install().then((ok) => { if (!ok) { installing = true; render(); } }); return; }
  if (action === 'closeinstall') { installing = false; return render(); }
  if (screen !== 'game') return;
  if (action === 'help') { help = !help; sheet = null; return render(); }
  if (g.phase === 'over') return;
  if (action === 'closesheet') { sheet = null; return render(); }
  if (action === 'swap' && mull && sheet?.handUid !== undefined) {
    const uid = sheet.handUid;
    mull = mull.includes(uid) ? mull.filter((x) => x !== uid) : [...mull, uid];
    sheet = null;
    saveGame();
    return render();
  }
  if (action === 'playsheet' && sheet?.handUid !== undefined) {
    const uid = sheet.handUid;
    sheet = null;
    if (!busy && !animating && !banner && g.active === 0) chooseCard(uid);
    return;
  }
  if (touch.matches && !action && !targeting && !banner && !help && !animating) {
    if (el.closest('.sheet')) return;
    const c = el.closest<HTMLElement>('[data-card]');
    if (c) { sheet = { cardId: c.dataset.card!, handUid: c.dataset.hand ? Number(c.dataset.hand) : undefined }; return render(); }
    if (sheet) { sheet = null; return render(); }
    return;
  }
  if (action) sheet = null;
  if (mull) {
    if (action === 'mulldone') { mulligan(g, 0, mull); mull = null; return afterAction(); }
    const uid = Number(el.closest<HTMLElement>('[data-hand]')?.dataset.hand ?? NaN);
    if (!Number.isNaN(uid)) {
      if (mull.includes(uid)) mull = mull.filter((x) => x !== uid);
      else if (mull.length < MULLIGAN) mull.push(uid);
      else say(`Només en pots canviar ${MULLIGAN}.`);
      saveGame();
      render();
    }
    return;
  }
  if (action === 'continue') { banner = null; return afterAction(); }
  if (banner || busy || animating || g.active !== 0) return;
  if (action === 'cancel') { targeting = null; return render(); }
  if (action === 'pass') { targeting = null; pass(g, 0); return afterAction(); }

  if (targeting) {
    const uid = Number(el.closest<HTMLElement>('[data-unit]')?.dataset.unit ?? NaN);
    if (targeting.targets.includes(uid)) return tryPlay(targeting.handUid, uid);
    targeting = null;
    return render();
  }

  const handEl = el.closest<HTMLElement>('[data-hand]');
  if (handEl) chooseCard(Number(handEl.dataset.hand));
}

/** Juga una carta de la mà o, si necessita objectiu, demana'l. */
function chooseCard(uid: number): void {
  const why = whyNotPlayable(g, 0, uid);
  if (why) return say(why);
  const def = defOf(g.players[0].hand.find((h) => h.uid === uid)!);
  const targets = validTargets(g, 0, def);
  if (needsTarget(def) && targets.length > 0) { targeting = { handUid: uid, targets }; return render(); }
  tryPlay(uid);
}

app.addEventListener('click', onClick);
app.addEventListener('mouseover', (ev) => {
  if (touch.matches) return; // En tocar, el navegador simula un pas de ratolí: aquí faria nosa.
  const cardEl = (ev.target as HTMLElement).closest<HTMLElement>('[data-card]');
  const id = cardEl?.dataset.card;
  // En passar per sobre d'una carta de la mà, s'il·lumina la fila on anirà.
  if (id) hintRow(id, !!cardEl?.dataset.hand);
  else document.querySelectorAll('.row-hint').forEach((r) => r.classList.remove('row-hint'));
  if (!id || id === spotlight || screen !== 'game') return;
  if ((ev.target as HTMLElement).closest('#preview')) return;
  spotlight = id;
  const pv = document.getElementById('preview');
  if (pv) pv.innerHTML = previewHTML();
});
window.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && (targeting || sheet || help)) { targeting = null; sheet = null; help = false; render(); }
});

onInstallChange(() => { if (screen === 'menu') render(); });
touch.addEventListener('change', () => { if (!animating) { sheet = null; render(); } });
render();

// Ajuda per depurar des de la consola (només en desenvolupament).
if (import.meta.env.DEV) Object.assign(window, { __dbg: { game: () => g, spawn, render } });

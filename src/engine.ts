// Motor de regles pur (no toca el DOM). Joc de rondes: el jugador 0 és l'humà, l'1 és el rival.
// L'estat és serialitzable (structuredClone) perquè la IA pugui simular jugades.
import { ALL_CARDS, CARDS, type CardDef, type Effect, type Faction, type Row } from './cards';

export const START_HAND = 10;
export const LIVES = 2;
/** Cartes que es roben en començar cada ronda (índex = número de ronda). */
export const ROUND_DRAW = [0, 0, 2, 1];
export const ROW_ORDER: Row[] = ['carrer', 'despatx', 'xarxes'];
const emptyRows = (): Record<Row, Unit[]> => ({ carrer: [], despatx: [], xarxes: [] });
const noCrises = (): Record<Row, boolean> => ({ carrer: false, despatx: false, xarxes: false });
const ROW_PLACE: Record<Row, string> = { carrer: 'al Carrer', despatx: 'als Despatxos', xarxes: 'a les Xarxes' };

export type PlayerIdx = 0 | 1;

export interface Unit {
  uid: number;
  cardId: string;
  /** Bàndol on és a taula (un infiltrat és al bàndol del rival de qui l'ha jugat). */
  side: PlayerIdx;
  /** Qui l'ha jugat (compta per als rebotats i el fum). */
  owner: PlayerIdx;
  row: Row;
  /** Força base actual, després de mal i bonus. */
  base: number;
}

export interface HandCard {
  uid: number;
  cardId: string;
}

export interface PlayerState {
  deck: string[];
  hand: HandCard[];
  rows: Record<Row, Unit[]>;
  discard: string[];
  passed: boolean;
  lives: number;
}

export interface RoundResult {
  round: number;
  scores: [number, number];
  winner: PlayerIdx | null;
}

/** Com es veu la taula en un moment donat: és el que la pantalla dibuixa. */
export interface UnitView { uid: number; cardId: string; s: number }
export interface BoardView { rows: [Record<Row, UnitView[]>, Record<Row, UnitView[]>]; crises: Record<Row, boolean> }
export interface Hit { uid: number; n: number; died: boolean }

type EventBody =
  | { t: 'vanish'; uid: number }
  | { t: 'enter'; uid: number }
  | { t: 'cast' }
  | { t: 'hit'; kind: 'damage' | 'weaken' | 'destroy'; target: Hit; magnet: boolean }
  | { t: 'wave'; targets: Hit[] }
  | { t: 'buff'; uids: number[]; n: number }
  | { t: 'summon'; uids: number[] }
  | { t: 'draw'; n: number; to: PlayerIdx }
  | { t: 'crisis'; row: Row }
  | { t: 'clear' }
  | { t: 'drain'; from: Hit; to: number | null }
  | { t: 'convert'; uid: number }
  | { t: 'revive'; uid: number }
  | { t: 'scam'; xavi: number; clave: Hit };
/** Un pas d'una jugada: què ha passat, qui i amb quina carta, i com queda la taula just després. */
export type GameEvent = EventBody & { by: PlayerIdx; card: string; view: BoardView };

export interface Game {
  players: [PlayerState, PlayerState];
  active: PlayerIdx;
  round: number;
  phase: 'play' | 'over';
  crises: Record<Row, boolean>;
  winner: PlayerIdx | 'draw' | null;
  lastRound: RoundResult | null;
  log: string[];
  nextUid: number;
  seed: number;
  events: GameEvent[];
  /** Fals a les còpies que fa servir la IA per simular: no cal desar-hi els passos. */
  record: boolean;
}

function rand(g: Game): number {
  g.seed = (g.seed + 0x6d2b79f5) >>> 0;
  let t = g.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** El mall són les cartes de les faccions triades més les neutrals (crisis i bon temps). */
export function buildDeck(factions: Faction[]): string[] {
  return ALL_CARDS.filter((c) => !c.token && (c.faction === 'neutral' || factions.includes(c.faction))).map((c) => c.id);
}

/** Generador pseudoaleatori amb llavor. */
export function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pes d'una carta a l'hora de triar-la: com més alt, més fàcil que surti. */
export type Weight = (id: string) => number;

/** Memòria llarga: a quina partida vas veure cada carta per última vegada (0 = encara cap partida). */
export interface Memory { game: number; last: Record<string, number> }
const NEVER = 30;
/** Les cartes que fa més temps que no es veuen pesen molt més; una de l'última partida, gairebé gens. */
export const freshness = (m: Memory): Weight => (id) => Math.min(NEVER, m.last[id] === undefined ? NEVER : Math.max(1, m.game - m.last[id])) ** 2;

/** Tria n elements a l'atzar, sense repetir-ne cap, segons el pes de cadascun. */
export function sample(ids: string[], n: number, rnd: () => number, weight: Weight = () => 1): string[] {
  return ids
    .map((id) => ({ id, key: Math.log(rnd() || Number.MIN_VALUE) / weight(id) }))
    .sort((a, b) => b.key - a.key)
    .slice(0, n)
    .map((x) => x.id);
}

/** Composició del mall de partida lliure: no hi van totes les cartes, i n'hi ha de convidades d'altres faccions. */
export const DECK_MIX = { perFaction: 7, guests: 7, neutrals: 3 };
export function randomDeck(factions: Faction[], rnd: () => number = Math.random, weight?: Weight): string[] {
  const of = (ok: (f: CardDef['faction']) => boolean) => ALL_CARDS.filter((c) => !c.token && ok(c.faction)).map((c) => c.id);
  return [
    ...factions.flatMap((f) => sample(of((x) => x === f), DECK_MIX.perFaction, rnd, weight)),
    ...sample(of((x) => x !== 'neutral' && !factions.includes(x)), DECK_MIX.guests, rnd, weight),
    ...sample(of((x) => x === 'neutral'), DECK_MIX.neutrals, rnd, weight),
  ];
}

/** Com a molt, quantes cartes de la mà inicial poden repetir-se de la partida anterior (si el mall ho permet). */
export const MAX_REPEATS = 3;
function limitRepeats(g: Game, deck: string[], stale: readonly string[]): void {
  const old = (id: string) => stale.includes(id);
  let extra = deck.slice(0, START_HAND).filter(old).length - MAX_REPEATS;
  while (extra-- > 0) {
    const from = deck.flatMap((id, i) => (i < START_HAND && old(id) ? [i] : []));
    const to = deck.flatMap((id, i) => (i >= START_HAND && !old(id) ? [i] : []));
    if (!to.length) return;
    const i = from[Math.floor(rand(g) * from.length)];
    const j = to[Math.floor(rand(g) * to.length)];
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
}

const other = (p: PlayerIdx): PlayerIdx => (p === 0 ? 1 : 0);
const who = (p: PlayerIdx, tu: string, rival: string) => (p === 0 ? tu : rival);
const q = (def: CardDef) => `«${def.name}»`;

export function newGame(deck0: string[], deck1: string[], seed: number = Math.floor(Math.random() * 2 ** 31), first?: PlayerIdx, stale: readonly string[] = []): Game {
  const mk = (): PlayerState => ({ deck: [], hand: [], rows: emptyRows(), discard: [], passed: false, lives: LIVES });
  const g: Game = {
    players: [mk(), mk()], active: 0, round: 1, phase: 'play', crises: noCrises(),
    winner: null, lastRound: null, log: [], nextUid: 1, seed, events: [], record: true,
  };
  [deck0, deck1].forEach((deck, i) => {
    const a = [...deck];
    for (let k = a.length - 1; k > 0; k--) {
      const j = Math.floor(rand(g) * (k + 1));
      [a[k], a[j]] = [a[j], a[k]];
    }
    if (i === 0) limitRepeats(g, a, stale);
    g.players[i].deck = a;
  });
  g.active = first ?? (rand(g) < 0.5 ? 0 : 1);
  for (const p of [0, 1] as PlayerIdx[]) for (let i = 0; i < START_HAND; i++) drawCard(g, p, true);
  g.log.push('— Ronda 1 —', who(g.active, 'Comences tu.', 'Comença el rival.'));
  settle(g);
  return g;
}

// ───────────── Consultes ─────────────

export const defOf = (c: { cardId: string }): CardDef => CARDS[c.cardId];
export const unitsOf = (g: Game, p: PlayerIdx): Unit[] => ROW_ORDER.flatMap((r) => g.players[p].rows[r]);
export const allUnits = (g: Game): Unit[] => [...unitsOf(g, 0), ...unitsOf(g, 1)];
export const findUnit = (g: Game, uid: number): Unit | undefined => allUnits(g).find((u) => u.uid === uid);

/** Força efectiva: base + colla, o 1 si hi ha crisi a la fila (els intocables se'n salven). */
export function strength(g: Game, u: Unit): number {
  const def = defOf(u);
  if (def.hero) return u.base;
  if (g.crises[u.row]) return Math.min(1, u.base);
  const colla = def.special === 'colla' ? g.players[u.side].rows[u.row].length - 1 : 0;
  const barreta = def.special === 'meca' && unitsOf(g, u.side).some((x) => x.cardId === 'barreta') ? 5 : 0;
  return u.base + colla + barreta;
}
export const rowScore = (g: Game, p: PlayerIdx, row: Row) => g.players[p].rows[row].reduce((s, u) => s + strength(g, u), 0);
export const total = (g: Game, p: PlayerIdx) => ROW_ORDER.reduce((s, r) => s + rowScore(g, p, r), 0);

export function viewOf(g: Game): BoardView {
  const side = (p: PlayerIdx) => Object.fromEntries(ROW_ORDER.map((r) => [r, g.players[p].rows[r].map((u) => ({ uid: u.uid, cardId: u.cardId, s: strength(g, u) }))])) as Record<Row, UnitView[]>;
  return { rows: [side(0), side(1)], crises: { ...g.crises } };
}

export const needsTarget = (def: CardDef) => (def.effects ?? []).some((e) => e.k === 'damage' || e.k === 'weaken');

/** Unitats enemigues que es poden triar com a objectiu (els intocables no). */
export function validTargets(g: Game, p: PlayerIdx, def: CardDef): number[] {
  if (!needsTarget(def)) return [];
  return unitsOf(g, other(p)).filter((u) => !defOf(u).hero).map((u) => u.uid);
}

/** Retorna null si es pot jugar, o el motiu pel qual no. */
export function whyNotPlayable(g: Game, p: PlayerIdx, handUid: number): string | null {
  if (g.phase !== 'play' || g.active !== p || g.players[p].passed) return 'Ara no pots jugar cartes.';
  const hc = g.players[p].hand.find((h) => h.uid === handUid);
  if (!hc) return 'Aquesta carta no és a la mà.';
  const def = defOf(hc);
  if (def.type === 'especial' && needsTarget(def) && validTargets(g, p, def).length === 0) return 'No hi ha cap objectiu vàlid.';
  return null;
}

// ───────────── Accions ─────────────

function drawCard(g: Game, p: PlayerIdx, silent = false): boolean {
  const pl = g.players[p];
  const id = pl.deck.shift();
  if (!id) return false;
  pl.hand.push({ uid: g.nextUid++, cardId: id });
  if (!silent) g.log.push(who(p, `Robes ${q(CARDS[id])}.`, 'El rival roba una carta.'));
  return true;
}

/** Quantes cartes es poden canviar abans de començar. */
export const MULLIGAN = 2;

/** Canvi de cartes inicial: torna fins a 2 cartes de la mà al mall, el barreja i en roba les mateixes. */
export function mulligan(g: Game, p: PlayerIdx, handUids: number[]): void {
  const pl = g.players[p];
  const out = pl.hand.filter((h) => handUids.includes(h.uid)).slice(0, MULLIGAN);
  if (out.length === 0) return;
  pl.hand = pl.hand.filter((h) => !out.includes(h));
  // Les cartes noves surten del mall d'abans; les tornades s'hi barregen després, perquè no tornin a sortir.
  for (let i = 0; i < out.length; i++) drawCard(g, p, true);
  pl.deck.push(...out.map((h) => h.cardId));
  for (let k = pl.deck.length - 1; k > 0; k--) {
    const j = Math.floor(rand(g) * (k + 1));
    [pl.deck[k], pl.deck[j]] = [pl.deck[j], pl.deck[k]];
  }
}

export function addToHand(g: Game, p: PlayerIdx, cardId: string): HandCard {
  const hc = { uid: g.nextUid++, cardId };
  g.players[p].hand.push(hc);
  return hc;
}

/** Posa una unitat a taula al bàndol indicat. */
export function spawn(g: Game, side: PlayerIdx, cardId: string, base?: number, owner: PlayerIdx = side): Unit {
  const def = CARDS[cardId];
  const u: Unit = { uid: g.nextUid++, cardId, side, owner, row: def.row!, base: base ?? def.forca! };
  g.players[side].rows[u.row].push(u);
  return u;
}

function remove(g: Game, u: Unit): void {
  const row = g.players[u.side].rows[u.row];
  const i = row.indexOf(u);
  if (i >= 0) row.splice(i, 1);
  if (!defOf(u).token) g.players[u.side].discard.push(u.cardId);
}

function hurt(g: Game, u: Unit, n: number): boolean {
  if (defOf(u).hero) return false;
  u.base -= n;
  if (u.base > 0) return false;
  remove(g, u);
  g.log.push(`☠️ ${q(defOf(u))} cau.`);
  return true;
}

const strongest = (g: Game, units: Unit[]): Unit | undefined =>
  units.filter((u) => !defOf(u).hero).reduce<Unit | undefined>((b, u) => (!b || strength(g, u) > strength(g, b) ? u : b), undefined);

interface Ctx { p: PlayerIdx; card: string; target: Unit | undefined; magnet: boolean; source: Unit | null }

function applyEffect(g: Game, e: Effect, c: Ctx): void {
  const { p, target, source } = c;
  const foe = other(p);
  const emit = (body: EventBody) => { if (g.record) g.events.push({ ...body, by: p, card: c.card, view: viewOf(g) }); };
  switch (e.k) {
    case 'damage':
      if (target) {
        g.log.push(`${q(defOf(target))} rep ${e.n} de mal.`);
        const died = hurt(g, target, e.n);
        emit({ t: 'hit', kind: 'damage', target: { uid: target.uid, n: e.n, died }, magnet: c.magnet });
      }
      break;
    case 'weaken':
      if (target && !defOf(target).hero) {
        target.base = Math.min(target.base, 1);
        g.log.push(`${q(defOf(target))} queda encallada.`);
        emit({ t: 'hit', kind: 'weaken', target: { uid: target.uid, n: 0, died: false }, magnet: c.magnet });
      }
      break;
    case 'destroyStrongest': {
      const t = strongest(g, unitsOf(g, foe));
      if (!t) break;
      remove(g, t);
      g.log.push(`☠️ ${q(defOf(t))} és destruïda.`);
      emit({ t: 'hit', kind: 'destroy', target: { uid: t.uid, n: 0, died: true }, magnet: false });
      break;
    }
    case 'draw': {
      let n = 0;
      const to = e.toRival ? foe : p;
      for (let i = 0; i < e.n; i++) if (drawCard(g, to)) n++;
      if (n) emit({ t: 'draw', n, to });
      break;
    }
    case 'summon': {
      const uids: number[] = [];
      for (let i = 0; i < e.n; i++) uids.push(spawn(g, e.toRival ? foe : p, e.card).uid);
      if (e.toRival) g.log.push(who(p, `El rival rep ${q(CARDS[e.card])}.`, `Reps ${q(CARDS[e.card])}.`));
      emit({ t: 'summon', uids });
      break;
    }
    case 'buffRow':
    case 'buffAll': {
      const pool = e.k === 'buffRow' ? g.players[p].rows[e.row] : unitsOf(g, p);
      const hit = pool.filter((u) => !defOf(u).hero && !(e.k === 'buffRow' && e.others && u === source));
      for (const u of hit) u.base += e.n;
      if (hit.length) emit({ t: 'buff', uids: hit.map((u) => u.uid), n: e.n });
      break;
    }
    case 'damageEnemies':
    case 'stink': {
      let pool: Unit[];
      if (e.k === 'stink') pool = source ? [...g.players[0].rows[source.row], ...g.players[1].rows[source.row]].filter((u) => u !== source) : [];
      else pool = e.row ? [...g.players[foe].rows[e.row]] : unitsOf(g, foe);
      const n = e.k === 'stink' ? 1 : e.n;
      const targets = pool.filter((u) => !defOf(u).hero).map((u) => ({ uid: u.uid, n, died: hurt(g, u, n) }));
      if (targets.length) emit({ t: 'wave', targets });
      break;
    }
    case 'drain': {
      const from = strongest(g, unitsOf(g, foe));
      if (!from) break;
      const to = source ?? strongest(g, unitsOf(g, p));
      g.log.push(`${q(defOf(from))} perd ${e.n} de força.`);
      const died = hurt(g, from, e.n);
      const gains = to && !defOf(to).hero ? to : null;
      if (gains) gains.base += e.n;
      emit({ t: 'drain', from: { uid: from.uid, n: e.n, died }, to: gains?.uid ?? null });
      break;
    }
    case 'crisis':
      g.crises[e.row] = true;
      g.log.push(`⚠️ Crisi ${ROW_PLACE[e.row]}.`);
      emit({ t: 'crisis', row: e.row });
      break;
    case 'clear':
      if (Object.values(g.crises).some(Boolean)) g.log.push('☀️ S’acaben les crisis.');
      g.crises = noCrises();
      emit({ t: 'clear' });
      break;
    case 'lateGoal':
      emit({ t: 'summon', uids: [spawn(g, p, 'gol', g.players[foe].passed ? e.late : e.n).uid] });
      break;
    case 'revive': {
      const pile = g.players[p].discard;
      const best = pile.filter((id) => CARDS[id].type === 'unitat').reduce<string | undefined>((b, id) => (!b || CARDS[id].forca! > CARDS[b].forca! ? id : b), undefined);
      if (!best) break;
      pile.splice(pile.indexOf(best), 1);
      const u = spawn(g, p, best);
      g.log.push(`${q(CARDS[best])} torna del descart.`);
      emit({ t: 'revive', uid: u.uid });
      break;
    }
    case 'scam': {
      const xavi = unitsOf(g, p).find((u) => u.cardId === 'xavi');
      const clave = unitsOf(g, p).find((u) => u.cardId === 'clave');
      if (!xavi || !clave) break;
      g.log.push('«Xavi Marín» embolica «El Clave» en un negoci segur.');
      xavi.base += 3;
      const died = hurt(g, clave, 2);
      emit({ t: 'scam', xavi: xavi.uid, clave: { uid: clave.uid, n: 2, died } });
      break;
    }
    case 'convert': {
      const t = unitsOf(g, foe).filter((u) => !defOf(u).hero).reduce<Unit | undefined>((b, u) => (!b || strength(g, u) < strength(g, b) ? u : b), undefined);
      if (!t) break;
      const from = g.players[foe].rows[t.row];
      from.splice(from.indexOf(t), 1);
      t.side = p;
      g.players[p].rows[t.row].push(t);
      g.log.push(who(p, `${q(defOf(t))} es baixa l’app i es passa al teu bàndol.`, `${q(defOf(t))} es baixa l’app i es passa al bàndol rival.`));
      emit({ t: 'convert', uid: t.uid });
      break;
    }
  }
}

/** Juga una carta de la mà. Retorna un missatge d'error o null si ha anat bé. */
export function playCard(g: Game, p: PlayerIdx, handUid: number, targetUid?: number): string | null {
  const err = whyNotPlayable(g, p, handUid);
  if (err) return err;
  const pl = g.players[p];
  const hc = pl.hand.find((h) => h.uid === handUid)!;
  const def = defOf(hc);
  const targets = validTargets(g, p, def);
  let target: Unit | undefined;
  let magnet = false;
  if (targets.length > 0) {
    if (targetUid === undefined || !targets.includes(targetUid)) return 'Cal triar un objectiu vàlid.';
    target = findUnit(g, targetUid);
    // Imant: si al bàndol atacat hi ha el Tugas, s'ho menja ell.
    const m = target && unitsOf(g, target.side).find((u) => defOf(u).magnet);
    if (m && m !== target) {
      g.log.push(`${q(defOf(m))} s’hi posa pel mig i ho rep ell.`);
      target = m;
      magnet = true;
    }
  }
  pl.hand.splice(pl.hand.indexOf(hc), 1);
  g.events = [];
  const emit = (body: EventBody) => { if (g.record) g.events.push({ ...body, by: p, card: def.id, view: viewOf(g) }); };
  // Fum: les unitats fugisseres de qui juga tornen a la mà. Una carta de Fum no en fa fora una altra:
  // si no, amb dues a la mà es podrien anar alternant per sempre i la ronda no s'acabaria mai.
  for (const u of allUnits(g).filter((x) => !def.fleeting && defOf(x).fleeting && x.owner === p)) {
    const row = g.players[u.side].rows[u.row];
    row.splice(row.indexOf(u), 1);
    pl.hand.push({ uid: g.nextUid++, cardId: u.cardId });
    g.log.push(`${q(defOf(u))} desapareix sense dir res i torna a la mà.`);
    emit({ t: 'vanish', uid: u.uid });
  }
  g.log.push(who(p, `Jugues ${q(def)}.`, `El rival juga ${q(def)}.`));
  let source: Unit | null = null;
  if (def.type === 'unitat') {
    source = spawn(g, def.spy ? other(p) : p, def.id, undefined, p);
    emit({ t: 'enter', uid: source.uid });
  } else {
    pl.discard.push(def.id);
    emit({ t: 'cast' });
  }
  for (const e of def.effects ?? []) applyEffect(g, e, { p, card: def.id, target, magnet, source });
  advance(g, p);
  return null;
}

export function pass(g: Game, p: PlayerIdx): string | null {
  if (g.phase !== 'play' || g.active !== p || g.players[p].passed) return 'Ara no pots passar.';
  g.players[p].passed = true;
  g.events = [];
  g.log.push(who(p, 'Passes: ja no jugues més aquesta ronda.', 'El rival passa.'));
  advance(g, p);
  return null;
}

/** Dona el torn a qui toqui, o tanca la ronda si tots dos han passat. */
function advance(g: Game, justPlayed: PlayerIdx): void {
  const o = other(justPlayed);
  if (g.players[0].passed && g.players[1].passed) return endRound(g);
  g.active = g.players[o].passed ? justPlayed : o;
  settle(g);
}

/** Qui es queda sense cartes passa automàticament. */
function settle(g: Game): void {
  while (g.phase === 'play' && !g.players[g.active].passed && g.players[g.active].hand.length === 0) {
    const p = g.active;
    g.players[p].passed = true;
    g.log.push(who(p, 'No et queden cartes: passes.', 'El rival no té cartes i passa.'));
    if (g.players[other(p)].passed) return endRound(g);
    g.active = other(p);
  }
}

function endRound(g: Game): void {
  const scores: [number, number] = [total(g, 0), total(g, 1)];
  const winner: PlayerIdx | null = scores[0] === scores[1] ? null : scores[0] > scores[1] ? 0 : 1;
  g.lastRound = { round: g.round, scores, winner };
  if (winner === null) { g.players[0].lives--; g.players[1].lives--; }
  else g.players[other(winner)].lives--;
  g.log.push(`Ronda ${g.round}: ${scores[0]} a ${scores[1]}. ` + (winner === null ? 'Empat: tots dos perdeu un Seny.' : who(winner, 'Te l’endús tu.', 'Se l’endú el rival.')));

  // Es buida la taula, tret dels resistents.
  for (const pl of g.players) {
    for (const row of ROW_ORDER) {
      const stay = pl.rows[row].filter((u) => defOf(u).resilient);
      for (const u of pl.rows[row]) {
        if (stay.includes(u) || defOf(u).token) continue;
        if (defOf(u).returns) {
          g.players[u.owner].hand.push({ uid: g.nextUid++, cardId: u.cardId });
          g.log.push(`${q(defOf(u))} torna rebotat a la mà.`);
        } else pl.discard.push(u.cardId);
      }
      pl.rows[row] = stay;
    }
    pl.passed = false;
  }
  g.crises = noCrises();

  const [a, b] = [g.players[0].lives, g.players[1].lives];
  if (a <= 0 || b <= 0) {
    g.phase = 'over';
    g.winner = a <= 0 && b <= 0 ? 'draw' : a <= 0 ? 1 : 0;
    g.log.push(g.winner === 'draw' ? '🤝 Empat final.' : who(g.winner, '🏆 Has guanyat la partida!', '💀 Has perdut la partida.'));
    return;
  }
  g.round++;
  g.log.push(`— Ronda ${g.round} —`);
  for (const p of [0, 1] as PlayerIdx[]) for (let i = 0; i < (ROUND_DRAW[g.round] ?? 0); i++) drawCard(g, p, p === 1);
  // Qui ha guanyat la ronda obre la següent.
  if (winner !== null) g.active = winner;
  settle(g);
}

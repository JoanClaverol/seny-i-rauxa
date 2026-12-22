// IA: simula cada jugada possible sobre una còpia de la partida i tria la que deixa millor el marcador.
// A part, decideix quan val més passar i guardar cartes per a la ronda següent.
import { defOf, pass, playCard, total, validTargets, whyNotPlayable, type Game, type PlayerIdx, type PlayerState } from './engine';

/** Nivell del rival: com de bé tria la carta i com de bé sap quan plantar-se. */
export type Level = 'facil' | 'normal' | 'dificil';
export const LEVELS: Record<Level, { name: string; emoji: string; text: string }> = {
  facil: { name: 'Becari', emoji: '🐣', text: 'Sap jugar, però sovint tria malament i crema cartes de més.' },
  normal: { name: 'Tertulià', emoji: '🎙️', text: 'Juga sempre la millor carta del moment i sap plantar-se.' },
  dificil: { name: 'Fons Voltor', emoji: '🦅', text: 'Pensa la partida sencera: et fa gastar cartes i et remata a l’última ronda.' },
};

export type Move = { type: 'pass' } | { type: 'play'; handUid: number; targetUid?: number };

/** Valor aproximat d'una carta a la mà, en punts de força. */
const CARD_VALUE = 4.5;

const foeOf = (p: PlayerIdx): PlayerIdx => (p === 0 ? 1 : 0);
const lead = (g: Game, p: PlayerIdx) => total(g, p) - total(g, foeOf(p));
/** Còpia ràpida de la partida per simular (l'estat és petit i pla; és molt més ràpid que structuredClone). */
function clone(g: Game): Game {
  const pl = (s: PlayerState): PlayerState => ({
    deck: s.deck.slice(),
    hand: s.hand.map((h) => ({ uid: h.uid, cardId: h.cardId })),
    rows: { carrer: s.rows.carrer.map((u) => ({ ...u })), despatx: s.rows.despatx.map((u) => ({ ...u })), xarxes: s.rows.xarxes.map((u) => ({ ...u })) },
    discard: s.discard.slice(),
    passed: s.passed,
    lives: s.lives,
  });
  return { ...g, players: [pl(g.players[0]), pl(g.players[1])], crises: { ...g.crises }, lastRound: g.lastRound && { ...g.lastRound, scores: [g.lastRound.scores[0], g.lastRound.scores[1]] }, log: [], events: [], record: false };
}

type Option = { move: Move & { type: 'play' }; gain: number };

/** Atzar reproduïble: depèn només de l'estat de la partida, així una simulació sempre dona el mateix. */
function roll(g: Game, p: PlayerIdx, salt: number): number {
  let x = (g.seed ^ Math.imul(g.nextUid + 1, 2654435761) ^ Math.imul(g.players[p].hand.length + 7 * g.round + salt, 40503)) >>> 0;
  x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0;
  return x / 4294967296;
}

/** Totes les jugades possibles, de millor a pitjor. */
function options(g: Game, p: PlayerIdx): Option[] {
  const foe = foeOf(p);
  const deckLeft = g.players[p].deck.length;
  const before = lead(g, p);
  const all: Option[] = [];
  for (const hc of g.players[p].hand) {
    if (whyNotPlayable(g, p, hc.uid)) continue;
    const targets = validTargets(g, p, defOf(hc));
    for (const targetUid of targets.length ? targets : [undefined]) {
      const sim = clone(g);
      const handBefore = sim.players[p].hand.length;
      if (playCard(sim, p, hc.uid, targetUid)) continue;
      // Si la jugada tanca la ronda, la taula es buida i el marcador no diu res: es compta a part.
      const swing = sim.round === g.round && sim.phase === 'play' ? lead(sim, p) - before : (sim.lastRound!.scores[p] - sim.lastRound!.scores[foe]) - before;
      const drawn = Math.min(deckLeft, Math.max(0, sim.players[p].hand.length - (handBefore - 1)));
      // Les cartes que fa robar al rival resten.
      const given = sim.round === g.round ? Math.max(0, sim.players[foe].hand.length - g.players[foe].hand.length) : 0;
      const gain = swing + (drawn - given) * CARD_VALUE;
      all.push({ move: { type: 'play', handUid: hc.uid, targetUid }, gain });
    }
  }
  return all.sort((a, b) => b.gain - a.gain);
}

const bestPlay = (g: Game, p: PlayerIdx): Option | null => options(g, p)[0] ?? null;

/** Quantes cartes caldrien per superar un rival que ja ha passat (Infinity si no s'hi arriba). */
function cardsToOvertake(g: Game, p: PlayerIdx): number {
  const sim = clone(g);
  const round = sim.round;
  for (let n = 0; n <= 12; n++) {
    if (sim.round !== round || sim.phase === 'over') return sim.lastRound!.winner === p ? n : Infinity;
    if (lead(sim, p) > 0) return n;
    const b = bestPlay(sim, p);
    if (!b || b.move.type !== 'play') return Infinity;
    playCard(sim, p, b.move.handUid, b.move.targetUid);
  }
  return Infinity;
}

/** Rival de manual: la millor carta del moment i regles fixes per plantar-se. `sloppy` el fa equivocar-se. */
function heuristicMove(g: Game, p: PlayerIdx, sloppy: boolean): Move {
  const me = g.players[p];
  const foe = g.players[foeOf(p)];
  const opts = options(g, p);
  if (opts.length === 0) return { type: 'pass' };
  // El Becari juga a l'atzar la meitat de les vegades, i s'engresca: li costa plantar-se a temps.
  const play = sloppy && roll(g, p, 4) < 0.5 ? opts[Math.floor(roll(g, p, 5) * opts.length)] : opts[0];
  const ahead = lead(g, p);
  const mustWin = me.lives === 1; // perdre aquesta ronda és perdre la partida
  const winEndsGame = foe.lives === 1;

  if (foe.passed) {
    // El Becari vol guanyar amb marge i no sap donar una ronda per perduda: hi crema cartes de més.
    if (sloppy) return ahead >= 6 ? { type: 'pass' } : play.move;
    if (ahead > 0) return { type: 'pass' };
    const need = cardsToOvertake(g, p);
    if (mustWin || winEndsGame) return need === Infinity && !mustWin ? { type: 'pass' } : play.move;
    return need <= 2 ? play.move : { type: 'pass' };
  }

  if (sloppy && !mustWin) return ahead >= 14 || me.hand.length <= 1 ? { type: 'pass' } : play.move;
  if (mustWin && winEndsGame) return play.move; // ronda decisiva: tot a taula
  if (mustWin) return ahead >= 10 && me.hand.length <= foe.hand.length ? { type: 'pass' } : play.move;
  if (winEndsGame) {
    // Es pot permetre perdre aquesta ronda: fa gastar cartes al rival sense cremar les seves.
    if (ahead >= 6 || me.hand.length <= 3) return { type: 'pass' };
    return play.move;
  }
  // Primera ronda: no hi deixa més de mitja mà.
  if (ahead >= 8 || me.hand.length <= 5 || (ahead > 0 && me.hand.length <= 6)) return { type: 'pass' };
  return play.move;
}

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(a: T[], rnd: () => number): void {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
}

/**
 * Sense trampes: el Fons Voltor no veu la teva mà ni l'ordre dels malls. A cada simulació
 * es reparteix a l'atzar el que no pot saber (les teves cartes surten del que et queda per jugar).
 */
function hideUnknown(sim: Game, p: PlayerIdx, rnd: () => number): void {
  const foe = sim.players[foeOf(p)];
  const pool = [...foe.hand.map((h) => h.cardId), ...foe.deck];
  shuffle(pool, rnd);
  foe.hand.forEach((h, i) => (h.cardId = pool[i]));
  foe.deck = pool.slice(foe.hand.length);
  shuffle(sim.players[p].deck, rnd);
}

const ROLLOUTS = 14;
const CANDIDATES = 5;

/**
 * Fons Voltor: per a cada jugada candidata (i per a plantar-se) juga la partida sencera moltes
 * vegades fins al final i es queda amb la que guanya més sovint. Així aprèn sol el que fa un bon
 * jugador: no cremar la mà a la primera ronda, deixar perdre una ronda cara i guardar el millor pel final.
 */
function expertMove(g: Game, p: PlayerIdx): Move {
  const opts = options(g, p);
  if (opts.length === 0) return { type: 'pass' };
  const fallback = heuristicMove(g, p, false);
  const cands: Move[] = [{ type: 'pass' }, ...opts.slice(0, CANDIDATES).map((o) => o.move)];
  const score = cands.map(() => 0);
  const base = (g.seed ^ Math.imul(g.nextUid + 31 * g.round + g.players[p].hand.length, 2654435761)) >>> 0;
  for (let r = 0; r < ROLLOUTS; r++) {
    cands.forEach((m, i) => {
      // Totes les candidates es proven contra els mateixos repartiments, perquè la comparació sigui justa.
      const sim = clone(g);
      hideUnknown(sim, p, mulberry(base + r * 7919));
      applyMove(sim, p, m);
      for (let n = 0; sim.phase !== 'over' && n < 120; n++) applyMove(sim, sim.active, heuristicMove(sim, sim.active, false));
      score[i] += sim.winner === p ? 1 : sim.winner === 'draw' || sim.winner === null ? 0.5 : 0;
    });
  }
  const same = (a: Move, b: Move) => a.type === b.type && (a.type === 'pass' || (b.type === 'play' && a.handUid === b.handUid && a.targetUid === b.targetUid));
  let best = 0;
  cands.forEach((m, i) => {
    // En cas d'empat, es fia de la jugada de manual.
    if (score[i] > score[best] || (score[i] === score[best] && same(m, fallback))) best = i;
  });
  return cands[best];
}

export function aiMove(g: Game, p: PlayerIdx, level: Level = 'normal'): Move {
  return level === 'dificil' ? expertMove(g, p) : heuristicMove(g, p, level === 'facil');
}

/** Quines cartes canvia la IA abans de començar: figurants, especials si en té massa, i unitats fluixes sense efecte. */
export function aiMulligan(g: Game, p: PlayerIdx): number[] {
  const hand = g.players[p].hand;
  const specials = hand.filter((h) => defOf(h).type === 'especial').length;
  const badness = (h: (typeof hand)[number]): number => {
    const d = defOf(h);
    if (d.id === 'figurant') return 10;
    if (d.type === 'especial') return specials > 3 ? 6 : 0;
    return !d.effects?.length && !d.hero && !d.special && (d.forca ?? 0) <= 3 ? 5 - (d.forca ?? 0) : 0;
  };
  return hand.filter((h) => badness(h) > 0).sort((a, b) => badness(b) - badness(a)).slice(0, 2).map((h) => h.uid);
}

/** Aplica una jugada de la IA (útil per a tests i simulacions). */
export function applyMove(g: Game, p: PlayerIdx, m: Move): void {
  if (m.type === 'pass') pass(g, p);
  else playCard(g, p, m.handUid, m.targetUid);
}

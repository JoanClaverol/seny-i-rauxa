// Mode Torneig: una escala de vuit rivals que canvia a cada torneig. Comences amb un mall fluix
// d'una facció, cada victòria et dona a triar una carta entre tres, i tens tres vides per arribar
// a la final. Aquí només hi ha les regles (sense pantalla), perquè es puguin provar i simular.
import { ALL_CARDS, CARDS, FACTIONS, type CardDef, type Faction, type Row } from './cards';
import { aiMulligan, type Level } from './ai';
import { addToHand, mulberry, mulligan, newGame, sample, type Game, type Weight } from './engine';

export interface Rival {
  id: string;
  name: string;
  emoji: string;
  factions: Faction[];
  taunt: string;
  /** Què diu quan el guanyes. */
  beaten: string;
}

/** Les vuit fases. A cada fase hi pot tocar qualsevol dels rivals del seu grup. */
export const STAGES: { name: string; level: Level; strip: number; pool: Rival[] }[] = [
  {
    name: 'Torneig de la Festa Major', level: 'facil', strip: 3, pool: [
      { id: 'guiri', name: 'Guiri Perdut', emoji: '🩴', factions: ['turisme'], taunt: 'Sorry, is this the queue for the Sagrada Família?', beaten: 'Se’n va content: es pensa que ha guanyat.' },
      { id: 'caganer', name: 'Caganer del Pessebre', emoji: '💩', factions: ['mitologia'], taunt: 'No em miris, que estic concentrat.', beaten: 'Diu que perdre també porta bona sort.' },
      { id: 'culer', name: 'Culer Patidor', emoji: '😰', factions: ['futbol'], taunt: 'Segur que perdo. Sempre perdem. Ja ho veuràs.', beaten: 'Ho sabia. Ho ha dit des del principi.' },
    ],
  },
  {
    name: 'Lliga de Bar', level: 'facil', strip: 2, pool: [
      { id: 'guia', name: 'Guia de Free Tour', emoji: '☂️', factions: ['napols'], taunt: 'Aquesta partida és molt antiga. Quant? Molt.', beaten: 'Et demana propina igualment.' },
      { id: 'becari', name: 'Becari d’Startup', emoji: '🧑‍💻', factions: ['tecno'], taunt: 'Jugo a canvi d’experiència i fruita els dijous.', beaten: 'Li renoven les pràctiques sis mesos més.' },
      { id: 'cupaire', name: 'Cupaire en Assemblea', emoji: '✊', factions: ['politica'], taunt: 'Abans de jugar cal votar si juguem.', beaten: 'L’assemblea ha empatat sobre si ha perdut.' },
    ],
  },
  {
    name: 'Campionat Comarcal', level: 'normal', strip: 4, pool: [
      { id: 'cunyat', name: 'Cunyat de Nadal', emoji: '🦃', factions: ['espanya'], taunt: 'Això t’ho arreglo jo en dos minuts. Jo, de tu, hauria jugat una altra cosa.', beaten: 'Diu que t’ha deixat guanyar perquè és Nadal.' },
      { id: 'nonna', name: 'La Nonna', emoji: '🩴', factions: ['napols'], taunt: 'Has menjat? Seu, que et guanyo i després sopes.', beaten: 'T’ha posat un altre plat. No pots dir que no.' },
      { id: 'delegat', name: 'Delegat a Davos', emoji: '⛷️', factions: ['mon'], taunt: 'He vingut en jet privat a guanyar-te de manera sostenible.', beaten: 'Convoca una cimera per analitzar la derrota.' },
    ],
  },
  {
    name: 'Open de Startups', level: 'normal', strip: 2, pool: [
      { id: 'tecnobro', name: 'Tecnobro de Dubai', emoji: '🤖', factions: ['tecno'], taunt: 'Les cartes són el passat. Jo ja ho tinc tot tokenitzat.', beaten: 'Ha pivotat: ara diu que perdre era el pla.' },
      { id: 'onta', name: 'L’Onta', emoji: '🪙', factions: ['mqmf'], taunt: 'Baixa’t l’app i juguem. Jo hi guanyo, eh.', beaten: 'Diu que en realitat hi ha guanyat.' },
      { id: 'pisos', name: 'Amo de Pisos Turístics', emoji: '🔑', factions: ['turisme'], taunt: 'Aquesta taula ara és un apartament. Són 140 la nit.', beaten: 'Et cobra la neteja final.' },
    ],
  },
  {
    name: 'Vuitens de final', level: 'normal', strip: 7, pool: [
      { id: 'tertulia', name: 'Tertulià de Guàrdia', emoji: '🎙️', factions: ['politica', 'futbol'], taunt: 'Jo d’això no en sé, però deixa’m que t’ho expliqui.', beaten: 'Demà dirà a la ràdio que ja ho havia avisat.' },
      { id: 'influencer', name: 'Influencer de Viatges', emoji: '🤳', factions: ['turisme', 'napols'], taunt: 'Un moment, que ho gravo. Fes veure que perds.', beaten: 'Puja un vídeo: «El que ningú t’explica de perdre».' },
      { id: 'drac', name: 'Colla de Diables', emoji: '😈', factions: ['mitologia', 'mqmf'], taunt: 'Portem pólvora i no tenim permís.', beaten: 'Se’n van a sopar. Tu no hi estàs convidat.' },
    ],
  },
  {
    name: 'Quarts de final', level: 'normal', strip: 7, pool: [
      { id: 'trampa', name: 'Donald Trampa', emoji: '🍊', factions: ['mon', 'espanya'], taunt: 'Ningú juga a cartes millor que jo. Tothom ho diu.', beaten: 'Denuncia frau i exigeix un recompte.' },
      { id: 'florenti', name: 'Florentí del Palco', emoji: '🏟️', factions: ['espanya', 'futbol'], taunt: 'Aquesta partida es juga a la meva llotja i amb el meu àrbitre.', beaten: 'Anuncia una Superlliga on només juga ell.' },
      { id: 'elon', name: 'Elon Fum', emoji: '🚀', factions: ['mon', 'tecno'], taunt: 'He comprat el torneig. Ara es diu X.', beaten: 'Promet la revenja a Mart, l’any que ve.' },
    ],
  },
  {
    name: 'Semifinal', level: 'dificil', strip: 9, pool: [
      { id: 'voltor', name: 'Fons Voltor', emoji: '🦅', factions: ['turisme', 'tecno'], taunt: 'M’agrada el teu mall. Me’l quedo i te’l llogo.', beaten: 'Ven la derrota a un altre fons i hi guanya diners.' },
      { id: 'puigdamunt', name: 'Carles Puigdamunt', emoji: '✈️', factions: ['politica', 'mon'], taunt: 'Juguem, però jo des de Waterloo.', beaten: 'Diu que tornarà. Aviat. Ho té a tocar.' },
      { id: 'canyuso', name: 'Isabel Díaz Canyuso', emoji: '🍺', factions: ['espanya', 'napols'], taunt: 'Aquí es ve a guanyar i a fer canyes. Llibertat!', beaten: 'Diu que perdre és cosa del comunisme.' },
    ],
  },
  {
    name: 'Gran Final', level: 'dificil', strip: 6, pool: [
      { id: 'colla', name: 'La Colla MQMF', emoji: '🍻', factions: ['mqmf', 'mitologia'], taunt: 'Hem quedat a les nou. Som aquí des de les onze.', beaten: 'Paguen ells la ronda. Bé, la paga el Clave.' },
      { id: 'altmant', name: 'Sam Altmant', emoji: '🧠', factions: ['tecno', 'mon'], taunt: 'He simulat aquesta partida set bilions de vegades. Necessito més finançament.', beaten: 'Anuncia que la derrota és un pas cap a la superintel·ligència.' },
      { id: 'genial', name: 'Lamine Genial', emoji: '⚡', factions: ['futbol', 'napols'], taunt: 'Tinc dinou anys i ja t’he guanyat. Encara no hem començat.', beaten: 'Et signa la carta. Demà valdrà més que el teu mall.' },
    ],
  },
];
export const STAGE_COUNT = STAGES.length;

/** El que passa a la taula aquell dia: canvia cada partida. */
export interface Condition { id: string; name: string; emoji: string; text: string }
export const CONDITIONS: Condition[] = [
  { id: 'cap', name: 'Dia tranquil', emoji: '🌤️', text: 'No passa res d’especial. Aprofita-ho.' },
  { id: 'vaga', name: 'Vaga de Rodalies', emoji: '🚆', text: 'La primera ronda comença amb crisi al Carrer.' },
  { id: 'campanya', name: 'Campanya electoral', emoji: '📮', text: 'La primera ronda comença amb crisi als Despatxos.' },
  { id: 'caiguda', name: 'Caiguda de les xarxes', emoji: '🔌', text: 'La primera ronda comença amb crisi a les Xarxes.' },
  { id: 'public', name: 'Juga a casa', emoji: '📣', text: 'El públic va amb el rival: comença amb una carta més.' },
  { id: 'ressaca', name: 'Ressaca de Festa Major', emoji: '🥴', text: 'Tots dos comenceu amb dues cartes menys.' },
  { id: 'tramuntana', name: 'Tramuntana', emoji: '🌬️', text: 'El vent porta cartes: tots dos en robeu una de més.' },
  { id: 'sort', name: 'Has trobat un bitllet', emoji: '🍀', text: 'Comences amb una carta més.' },
];
const CRISIS_ROW: Record<string, Row> = { vaga: 'carrer', campanya: 'despatx', caiguda: 'xarxes' };

export const START_LIVES = 3;
/** Després de guanyar aquesta fase (comptant des d'1) es recupera una vida. */
export const REST_AFTER = 4;
const NEUTRALS = ALL_CARDS.filter((c) => c.faction === 'neutral' && !c.token).map((c) => c.id);
const MIN_DECK = 14;

/** Valor aproximat d'una carta, per ordenar-les de fluixa a forta. */
export function power(c: CardDef): number {
  let v = c.type === 'unitat' ? c.forca! : 4;
  if (c.hero) v += 3;
  if (c.spy) v = 7; // regala força al rival, però dona cartes
  if (c.effects?.length) v += 2;
  if (c.resilient || c.fleeting || c.returns || c.magnet || c.special) v += 1;
  return v;
}

const factionCards = (fs: Faction[]) => ALL_CARDS.filter((c) => !c.token && c.faction !== 'neutral' && fs.includes(c.faction)).sort((a, b) => power(a) - power(b));
const pad = (deck: string[]) => [...deck, ...Array<string>(Math.max(0, MIN_DECK - deck.length)).fill('figurant')];

/**
 * Mall inicial, diferent a cada torneig: 5 de les 7 cartes més fluixes de la facció, 4 convidades
 * fluixes d'altres faccions, 3 neutrals i 4 figurants.
 */
export function starterDeck(f: Faction, rnd: () => number, weight?: Weight): string[] {
  const own = factionCards([f]).slice(0, 7).map((c) => c.id);
  const guests = (Object.keys(FACTIONS) as Faction[]).filter((x) => x !== f).flatMap((x) => factionCards([x]).slice(0, 4).map((c) => c.id));
  return [...sample(own, 5, rnd, weight), ...sample(guests, 4, rnd, weight), ...sample(NEUTRALS, 3, rnd, weight), ...Array<string>(4).fill('figurant')];
}

export interface Run {
  /** Versió del format desat: un torneig desat amb un format antic es descarta. */
  v: 2;
  faction: Faction;
  deck: string[];
  /** Quants rivals has guanyat (és també l'índex de la fase següent). */
  stage: number;
  lives: number;
  /** Cartes a triar després d'una victòria; null si no n'hi ha cap de pendent. */
  offer: string[] | null;
  /** Quin rival de cada grup t'ha tocat en aquest torneig. */
  rivals: string[];
  /** Quantes partides has jugat: fa que cada intent tingui una condició i un mall rival diferents. */
  games: number;
  seed: number;
}

function rng(run: Run): number {
  run.seed = (run.seed + 0x6d2b79f5) >>> 0;
  return mulberry(run.seed)();
}

export function newRun(faction: Faction, seed: number = Math.floor(Math.random() * 2 ** 31), weight?: Weight): Run {
  const run: Run = { v: 2, faction, deck: starterDeck(faction, mulberry(seed ^ 0x5bd1e995), weight), stage: 0, lives: START_LIVES, offer: null, rivals: [], games: 0, seed };
  run.rivals = STAGES.map((s) => s.pool[Math.floor(rng(run) * s.pool.length)].id);
  return run;
}

export const isValidRun = (r: unknown): r is Run => !!r && (r as Run).v === 2 && Array.isArray((r as Run).rivals) && (r as Run).rivals.length === STAGE_COUNT;
export const rivalAt = (run: Run, stage: number): Rival => STAGES[stage].pool.find((r) => r.id === run.rivals[stage]) ?? STAGES[stage].pool[0];
const matchSeed = (run: Run) => (run.seed ^ Math.imul(run.games + 1, 2654435761) ^ Math.imul(run.stage + 1, 40503)) >>> 0;

/** La condició de la partida que toca ara. La primera fase sempre és un dia tranquil. */
export function conditionOf(run: Run): Condition {
  if (run.stage === 0) return CONDITIONS[0];
  const r = mulberry(matchSeed(run) + 17)();
  // Un de cada quatre dies no passa res.
  return r < 0.25 ? CONDITIONS[0] : CONDITIONS[1 + Math.floor(((r - 0.25) / 0.75) * (CONDITIONS.length - 1))];
}

/** El mall del rival: de les seves faccions en deixa `strip` cartes a casa, a l'atzar però mai les més fluixes. */
export function rivalDeck(run: Run, stage: number = run.stage): string[] {
  const rnd = mulberry(matchSeed(run) + 91);
  const cards = factionCards(rivalAt(run, stage).factions);
  const keepWeak = Math.ceil(cards.length * 0.3);
  const rest = cards.slice(keepWeak);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return pad([...cards.slice(0, keepWeak), ...rest.slice(Math.min(rest.length, STAGES[stage].strip))].map((c) => c.id).concat(NEUTRALS));
}

/** Prepara la partida que toca: barreja, aplica la condició del dia i el rival fa el seu canvi de cartes. */
export function setupMatch(run: Run, stale: readonly string[] = []): Game {
  const cond = conditionOf(run);
  const g = newGame(run.deck, rivalDeck(run), matchSeed(run), undefined, stale);
  const drop = (p: 0 | 1, n: number) => { for (let i = 0; i < n; i++) { const h = g.players[p].hand.pop(); if (h) g.players[p].deck.push(h.cardId); } };
  const extra = (p: 0 | 1) => { const id = g.players[p].deck.shift(); if (id) addToHand(g, p, id); };
  if (CRISIS_ROW[cond.id]) g.crises[CRISIS_ROW[cond.id]] = true;
  if (cond.id === 'public') extra(1);
  if (cond.id === 'sort') extra(0);
  if (cond.id === 'tramuntana') { extra(0); extra(1); }
  if (cond.id === 'ressaca') { drop(0, 2); drop(1, 2); }
  if (cond.id !== 'cap') g.log.push(`${cond.emoji} ${cond.name}: ${cond.text}`);
  if (STAGES[run.stage].level !== 'facil') mulligan(g, 1, aiMulligan(g, 1));
  run.games++;
  return g;
}

/**
 * Tres cartes a triar: com més amunt de l'escala, millors. Els Intocables no surten fins a
 * mitja escala, i una de les tres és sempre del rival que acabes de guanyar.
 */
export function makeOffer(run: Run, beaten: Rival, weight?: Weight): string[] {
  const wins = run.stage; // ja compta la victòria
  const pool = ALL_CARDS.filter((c) => !c.token && c.faction !== 'neutral' && !run.deck.includes(c.id) && (wins >= 4 || !c.hero) && (wins >= 6 || power(c) <= 6 + wins) && power(c) >= 2 + wins / 2);
  const offer: string[] = [];
  const take = (from: CardDef[]): string | undefined => {
    const left = from.filter((c) => !offer.includes(c.id));
    return sample(left.map((c) => c.id), 1, () => rng(run), weight)[0];
  };
  const trophy = take(pool.filter((c) => beaten.factions.includes(c.faction as Faction)));
  if (trophy) offer.push(trophy);
  while (offer.length < 3) {
    const id = take(pool);
    if (!id) break;
    offer.push(id);
  }
  return offer;
}

export type Outcome = 'win' | 'loss' | 'draw';
export const isChampion = (run: Run) => run.stage >= STAGE_COUNT;
export const isOut = (run: Run) => run.lives <= 0;

/** Apunta el resultat d'una partida. L'empat no compta: es repeteix. Retorna true si s'ha recuperat una vida. */
export function record(run: Run, outcome: Outcome, weight?: Weight): boolean {
  if (outcome === 'loss') run.lives--;
  if (outcome !== 'win') return false;
  const beaten = rivalAt(run, run.stage);
  run.stage++;
  run.offer = isChampion(run) ? null : makeOffer(run, beaten, weight);
  const rest = run.stage === REST_AFTER && run.lives < START_LIVES;
  if (rest) run.lives++;
  return rest;
}

/** Afegeix la carta triada. Mentre quedin figurants, en substitueix un; després el mall creix. */
export function pick(run: Run, cardId: string): void {
  if (!run.offer?.includes(cardId) || !CARDS[cardId]) return;
  const i = run.deck.indexOf('figurant');
  if (i >= 0) run.deck[i] = cardId; else run.deck.push(cardId);
  run.offer = null;
}

export interface Trophy { date: string; faction: Faction; lives: number; deck: number }

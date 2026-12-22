// Mesura quant guanya qui té cada carta: 50% és el normal. Serveix per trobar cartes massa fortes o massa fluixes.
// Ús: npm run impact [-- segons llavor]
import { CARDS, FACTIONS, type Faction } from '../src/cards';
import { mulberry, newGame, randomDeck, sample } from '../src/engine';
import { aiMove, applyMove } from '../src/ai';

declare const process: { argv: string[] };
const seconds = Number(process.argv[2] ?? 45);
const facs = Object.keys(FACTIONS) as Faction[];
const c: Record<string, [number, number]> = {};
const t0 = Date.now();
let n = 0;
for (let s = Number(process.argv[3] ?? 0); Date.now() - t0 < seconds * 1000; s++) {
  const r = mulberry(s);
  const f = sample(facs, 4, r) as Faction[];
  const g = newGame(randomDeck([f[0], f[1]], r), randomDeck([f[2], f[3]], r), s);
  const seen = g.players.map((p) => [...p.hand.map((h) => h.cardId), ...p.deck.slice(0, 3)]);
  for (let i = 0; g.phase !== 'over' && i < 200; i++) applyMove(g, g.active, aiMove(g, g.active));
  n++;
  for (const p of [0, 1] as const) for (const id of seen[p]) { const x = (c[id] ??= [0, 0]); x[0]++; x[1] += g.winner === p ? 1 : g.winner === 'draw' ? 0.5 : 0; }
}
if (process.argv[4] === 'json') console.log(JSON.stringify({ n, c }));
else {
  console.log(`${n} partides`);
  for (const [id, [a, b]] of Object.entries(c).sort((x, y) => y[1][1] / y[1][0] - x[1][1] / x[1][0])) console.log(`${((100 * b) / a).toFixed(1)}%  ${CARDS[id].name}`);
}

// Simula partides IA contra IA amb totes les combinacions de faccions i mostra el % de victòries.
// Ús: npm run balance
import { FACTIONS, type Faction } from '../src/cards';
import { mulberry, newGame, randomDeck } from '../src/engine';
import { aiMove, applyMove } from '../src/ai';

const facs = Object.keys(FACTIONS) as Faction[];
const pairs: [Faction, Faction][] = [];
for (let i = 0; i < facs.length; i++) for (let j = i + 1; j < facs.length; j++) pairs.push([facs[i], facs[j]]);

const wins: Record<string, number> = {};
const games: Record<string, number> = {};
let total = 0, rounds = 0, draws = 0;
const GAMES_PER_MATCH = 8;
for (const a of pairs) for (const b of pairs) {
  if (a.some((f) => b.includes(f))) continue;
  for (let s = 0; s < GAMES_PER_MATCH; s++) {
    const rnd = mulberry(s * 7919 + total);
    const g = newGame(randomDeck(a, rnd), randomDeck(b, rnd), s * 7919 + 13, (s % 2) as 0 | 1);
    for (let steps = 0; g.phase !== 'over' && steps < 200; steps++) applyMove(g, g.active, aiMove(g, g.active));
    total++; rounds += g.lastRound?.round ?? 0;
    if (g.winner === 'draw' || g.winner === null) draws++;
    for (const f of a) { games[f] = (games[f] ?? 0) + 1; if (g.winner === 0) wins[f] = (wins[f] ?? 0) + 1; }
    for (const f of b) { games[f] = (games[f] ?? 0) + 1; if (g.winner === 1) wins[f] = (wins[f] ?? 0) + 1; }
  }
}
console.log(`${total} partides, ${(rounds / total).toFixed(2)} rondes de mitjana, ${draws} empats`);
for (const f of facs) console.log(`${FACTIONS[f].name.padEnd(26)} ${(100 * (wins[f] ?? 0) / games[f]).toFixed(1)}%`);

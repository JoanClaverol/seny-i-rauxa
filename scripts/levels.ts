// Mesura els nivells del rival: cada nivell juga contra el Tertulià (normal) amb malls a l'atzar.
// Ús: npm run levels
import { FACTIONS, type Faction } from '../src/cards';
import { mulberry, newGame, randomDeck } from '../src/engine';
import { aiMove, applyMove, LEVELS, type Level } from '../src/ai';

const facs = Object.keys(FACTIONS) as Faction[];
declare const process: { argv: string[] };
const N = Number(process.argv[2] ?? 300);
const t0 = Date.now();
for (const lv of Object.keys(LEVELS) as Level[]) {
  let wins = 0, draws = 0;
  for (let s = 0; s < N; s++) {
    const a: Faction[] = [facs[s % 6], facs[(s + 1 + (s >> 3) % 5) % 6]];
    const rest = facs.filter((f) => !a.includes(f));
    const b: Faction[] = [rest[s % 4], rest[(s + 1 + (s >> 2) % 3) % 4]];
    // El nivell mesurat és el jugador 1, com el rival a la partida de debò.
    const rnd = mulberry(s * 7919 + 1);
    const g = newGame(randomDeck(a, rnd), randomDeck(b, rnd), s * 7919 + 13, (s % 2) as 0 | 1);
    for (let i = 0; g.phase !== 'over' && i < 200; i++) applyMove(g, g.active, aiMove(g, g.active, g.active === 1 ? lv : 'normal'));
    if (g.winner === 1) wins++; else if (g.winner !== 0) draws++;
  }
  console.log(`${LEVELS[lv].name.padEnd(12)} guanya ${(100 * wins / N).toFixed(1)}% contra el Tertulià (${draws} empats)`);
}
console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s`);

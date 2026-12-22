// Simula tornejos sencers per veure com de dura és l'escala.
// El "jugador" és una IA del nivell indicat que tria sempre la carta més forta de les tres.
// Ús: npm run tourney            (jugadors de nivell normal)
//     npm run tourney -- dificil 16   (nivell i nombre de tornejos; el difícil és lent)
//     npm run tourney -- normal 60 120  (el tercer número és el primer torneig: permet repartir-ho en processos)
import { CARDS, FACTIONS, type Faction } from '../src/cards';
import { mulligan } from '../src/engine';
import { aiMove, aiMulligan, applyMove, type Level } from '../src/ai';
import { isChampion, isOut, newRun, pick, power, record, setupMatch, STAGES } from '../src/tourney';

declare const process: { argv: string[] };
const who = (process.argv[2] ?? 'normal') as Level;
const N = Number(process.argv[3] ?? (who === 'dificil' ? 16 : 240));
const FROM = Number(process.argv[4] ?? 0);
const facs = Object.keys(FACTIONS) as Faction[];
const tries = STAGES.map(() => 0), wins = STAGES.map(() => 0);
let champs = 0;
for (let s = FROM; s < FROM + N; s++) {
  const run = newRun(facs[s % facs.length], s * 104729 + 7);
  for (let n = 0; !isChampion(run) && !isOut(run) && n < 60; n++) {
    const st = run.stage;
    const g = setupMatch(run);
    mulligan(g, 0, aiMulligan(g, 0));
    for (let i = 0; g.phase !== 'over' && i < 200; i++) applyMove(g, g.active, aiMove(g, g.active, g.active === 0 ? who : STAGES[st].level));
    tries[st]++;
    if (g.winner === 0) wins[st]++;
    record(run, g.winner === 0 ? 'win' : g.winner === 1 ? 'loss' : 'draw');
    if (run.offer) pick(run, [...run.offer].sort((a, b) => power(CARDS[b]) - power(CARDS[a]))[0]);
  }
  if (isChampion(run)) champs++;
}
console.log(`Jugador de nivell «${who}» (${N} tornejos): ${(100 * champs / N).toFixed(0)}% guanyen la copa`);
STAGES.forEach((r, i) => console.log(`  ${String(i + 1)}. ${r.name.padEnd(26)} ${tries[i] ? (100 * wins[i] / tries[i]).toFixed(0).padStart(3) : '  -'}% de victòries (${tries[i]} partides)`));

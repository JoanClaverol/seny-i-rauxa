import { describe, expect, it } from 'vitest';
import { ALL_CARDS, CARDS, FACTIONS, type Faction } from '../src/cards';
import { addToHand, buildDeck, freshness, type Memory, MAX_REPEATS, mulberry, mulligan, randomDeck, newGame, pass, playCard, spawn, strength, total, unitsOf, START_HAND, type Game } from '../src/engine';
import { aiMove, applyMove } from '../src/ai';

const fresh = (first: 0 | 1 = 0): Game => newGame(buildDeck(['politica', 'turisme']), buildDeck(['futbol', 'mitologia']), 7, first);
const F = (id: string) => CARDS[id].forca!;
const play = (g: Game, p: 0 | 1, id: string, target?: number) => playCard(g, p, addToHand(g, p, id).uid, target);

describe('cartes', () => {
  it('cada facció té 10 cartes i les dades són coherents', () => {
    for (const f of Object.keys(FACTIONS) as Faction[]) expect(ALL_CARDS.filter((c) => c.faction === f && !c.token)).toHaveLength(10);
    for (const c of ALL_CARDS) {
      expect(c.flavor.length).toBeGreaterThan(10);
      if (c.type === 'unitat') { expect(c.forca).toBeGreaterThan(0); expect(c.row).toBeDefined(); }
      for (const e of c.effects ?? []) if (e.k === 'summon') expect(CARDS[e.card].type).toBe('unitat');
    }
  });
  it('el mall té 20 cartes de facció més 4 neutrals, i cap fitxa', () => {
    const deck = buildDeck(['futbol', 'espanya']);
    expect(deck).toHaveLength(24);
    expect(deck.filter((id) => CARDS[id].faction === 'neutral').sort()).toEqual(['apagada', 'eleccions', 'pont', 'rodalies']);
    expect(deck.some((id) => CARDS[id].token)).toBe(false);
  });
});

describe('rondes', () => {
  it('es comença amb 10 cartes i es juga una carta per torn', () => {
    const g = fresh(0);
    expect(g.players[0].hand).toHaveLength(START_HAND);
    expect(play(g, 0, 'comiat')).toBeNull();
    expect(total(g, 0)).toBe(F('comiat'));
    expect(g.active).toBe(1);
    expect(play(g, 0, 'guiri')).not.toBeNull(); // no és el teu torn
  });
  it('qui passa no juga més, i guanya la ronda qui suma més', () => {
    const g = fresh(0);
    play(g, 0, 'guiri');
    play(g, 1, 'culer');
    pass(g, 0);
    expect(g.active).toBe(1);
    play(g, 1, 'tamarro'); // el rival continua jugant sol
    expect(g.active).toBe(1);
    pass(g, 1);
    expect(g.lastRound).toEqual({ round: 1, scores: [F('guiri'), F('culer') + F('tamarro')], winner: 1 });
    expect(g.players[0].lives).toBe(1);
    expect(g.round).toBe(2);
    expect(unitsOf(g, 0)).toHaveLength(0); // la taula es buida
    expect(g.players[0].hand).toHaveLength(START_HAND + 2); // es roben 2 cartes a la ronda 2
    expect(g.active).toBe(1); // obre qui ha guanyat
  });
  it('perdre dues rondes és perdre la partida, i l’empat costa un Seny a tots dos', () => {
    const g = fresh(0);
    pass(g, 0); pass(g, 1); // 0 a 0
    expect([g.players[0].lives, g.players[1].lives]).toEqual([1, 1]);
    play(g, g.active, 'guiri');
    pass(g, g.active); pass(g, g.active);
    expect(g.phase).toBe('over');
    expect(g.winner === 0 || g.winner === 1).toBe(true);
  });
});

describe('efectes', () => {
  it('el mal mata i els intocables no es poden triar', () => {
    const g = fresh(0);
    const guiri = spawn(g, 1, 'guiri', 2);
    const drac = spawn(g, 1, 'drac');
    expect(play(g, 0, 'tertulia', drac.uid)).toMatch(/objectiu/);
    expect(play(g, 0, 'tertulia', guiri.uid)).toBeNull();
    expect(unitsOf(g, 1).map((u) => u.cardId)).toEqual(['drac']);
  });
  it('la colla creix amb la fila i la crisi ho deixa tot a 1, tret dels intocables', () => {
    const g = fresh(0);
    const colla = spawn(g, 0, 'colla');
    spawn(g, 0, 'guiri'); spawn(g, 0, 'gegant');
    const heroi = spawn(g, 0, 'president_exili');
    expect(strength(g, colla)).toBe(F('colla') + 3); // +1 per cada company de fila
    const sencer = F('colla') + 3 + F('guiri') + F('gegant') + F('president_exili');
    expect(total(g, 0)).toBe(sencer);
    g.active = 1;
    play(g, 1, 'rodalies');
    expect(strength(g, colla)).toBe(1);
    expect(strength(g, heroi)).toBe(F('president_exili'));
    expect(total(g, 0)).toBe(3 + F('president_exili'));
    play(g, 0, 'dona_aigua'); // s'acaba la crisi
    expect(total(g, 0)).toBe(sencer + F('dona_aigua'));
  });
  it('un infiltrat va al bàndol rival i fa robar 2 cartes', () => {
    const g = fresh(0);
    const hand = g.players[0].hand.length;
    play(g, 0, 'nomada');
    expect(total(g, 1)).toBe(F('nomada'));
    expect(total(g, 0)).toBe(0);
    expect(g.players[0].hand).toHaveLength(hand + 2);
  });
  it('drenar, encallar, creditors i el gol tardà', () => {
    const g = fresh(0);
    const gegant = spawn(g, 1, 'gegant');
    play(g, 0, 'llotja'); // pren 3 al gegant
    expect(strength(g, gegant)).toBe(F('gegant') - 3);
    expect(total(g, 0)).toBe(F('llotja') + 3);
    g.active = 0;
    play(g, 0, 'comissio', gegant.uid);
    expect(strength(g, gegant)).toBe(1);
    g.active = 0;
    play(g, 0, 'galactic');
    expect(unitsOf(g, 1).some((u) => u.cardId === 'creditor')).toBe(true);
    g.active = 1;
    pass(g, 1);
    const abans = total(g, 0);
    play(g, 0, 'gol_93');
    expect(total(g, 0)).toBe(abans + 8); // el rival ja havia passat
  });
  it('el resistent es queda a taula en acabar la ronda', () => {
    const g = fresh(0);
    play(g, 0, 'funcionari');
    pass(g, 1); pass(g, 0);
    expect(g.round).toBe(2);
    expect(unitsOf(g, 0).map((u) => u.cardId)).toEqual(['funcionari']);
  });
});

describe('tres files i crisis', () => {
  it('cada crisi afecta només la seva fila, a tots dos bàndols, i el Pont Festiu les acaba', () => {
    const g = fresh(0);
    spawn(g, 0, 'gegant'); spawn(g, 0, 'comte_arnau'); spawn(g, 0, 'culer'); // carrer, despatxos, xarxes
    spawn(g, 1, 'onta'); // xarxes
    const net = F('gegant') + F('comte_arnau') + F('culer');
    expect(total(g, 0)).toBe(net);
    play(g, 0, 'apagada');
    expect(total(g, 0)).toBe(F('gegant') + F('comte_arnau') + 1);
    expect(total(g, 1)).toBe(1);
    play(g, 1, 'eleccions');
    expect(total(g, 0)).toBe(F('gegant') + 1 + 1);
    play(g, 0, 'pont');
    expect(total(g, 0)).toBe(net);
    expect(total(g, 1)).toBe(F('onta'));
  });
  it('la Llei d’Amnistia torna la unitat més forta del descart', () => {
    const g = fresh(0);
    g.players[0].discard.push('guiri', 'gegant', 'var');
    play(g, 0, 'amnistia');
    expect(unitsOf(g, 0).map((u) => u.cardId)).toEqual(['gegant']);
    expect(g.players[0].discard.includes('gegant')).toBe(false);
  });
});

describe('MQMF', () => {
  it('el Xavi embolica el Clave, i el Meca es desinfla sense barreta', () => {
    const g = fresh(0);
    play(g, 0, 'clave'); g.active = 0;
    play(g, 0, 'xavi');
    const de = (id: string) => unitsOf(g, 0).find((u) => u.cardId === id)!;
    expect(strength(g, de('clave'))).toBe(F('clave') - 2);
    expect(strength(g, de('xavi'))).toBe(F('xavi') + 3);
    expect(unitsOf(g, 0).filter((u) => u.cardId === 'iphone')).toHaveLength(2);
    g.active = 0;
    play(g, 0, 'meca');
    expect(strength(g, de('meca'))).toBe(F('meca') + 5);
    play(g, 1, 'var', de('barreta').uid); // adeu barreta
    expect(strength(g, de('meca'))).toBe(F('meca'));
  });
  it('el Tugas rep el que anava per als altres i el Rojas desapareix', () => {
    const g = fresh(0);
    play(g, 0, 'tugas'); g.active = 0;
    play(g, 0, 'rojas');
    const rojas = unitsOf(g, 0).find((u) => u.cardId === 'rojas')!;
    play(g, 1, 'var', rojas.uid); // apuntava al Rojas...
    expect(strength(g, unitsOf(g, 0).find((u) => u.cardId === 'tugas')!)).toBe(F('tugas') - 4);
    expect(strength(g, rojas)).toBe(F('rojas'));
    const ma = g.players[0].hand.length;
    play(g, 0, 'guiri'); // en jugar una altra carta, el Rojas fa fum
    expect(unitsOf(g, 0).some((u) => u.cardId === 'rojas')).toBe(false);
    expect(g.players[0].hand).toHaveLength(ma + 1);
  });
  it('el Cateura torna rebotat, l’Onta converteix i el Veguinyes no es mou', () => {
    const g = fresh(0);
    play(g, 0, 'cateura'); // va al bàndol rival
    expect(unitsOf(g, 1).map((u) => u.cardId)).toEqual(['cateura']);
    g.active = 0;
    play(g, 0, 'onta'); // el més fluix del rival és el mateix Cateura
    expect(unitsOf(g, 0).map((u) => u.cardId).sort()).toEqual(['cateura', 'onta']);
    g.active = 0;
    play(g, 0, 'carlos');
    pass(g, 1); pass(g, 0);
    expect(g.round).toBe(2);
    expect(unitsOf(g, 0).map((u) => u.cardId)).toEqual(['carlos']);
    expect(g.players[0].hand.some((h) => h.cardId === 'cateura')).toBe(true);
  });
});

describe('IA', () => {
  it('juga partides senceres contra ella mateixa sense encallar-se', () => {
    const facs = Object.keys(FACTIONS) as Faction[];
    for (let seed = 1; seed <= 30; seed++) {
      const k = seed % facs.length;
      const f = [...facs.slice(k), ...facs.slice(0, k)];
      const g = newGame(buildDeck([f[0], f[1]]), buildDeck([f[2], f[3]]), seed);
      let steps = 0;
      while (g.phase !== 'over' && steps++ < 200) applyMove(g, g.active, aiMove(g, g.active));
      expect(g.phase, `seed ${seed}`).toBe('over');
    }
  });
});

describe('torneig', () => {
  it('es comença amb un mall fluix, guanyar dona una carta a triar i tres derrotes eliminen', async () => {
    const t = await import('../src/tourney');
    const run = t.newRun('napols', 42);
    expect(run.deck).toHaveLength(16);
    expect(run.deck.filter((id) => id === 'figurant')).toHaveLength(4);
    expect(run.deck.some((id) => CARDS[id].hero)).toBe(false);
    t.record(run, 'draw');
    expect([run.stage, run.lives]).toEqual([0, 3]);
    t.record(run, 'win');
    expect(run.stage).toBe(1);
    expect(run.offer).toHaveLength(3);
    expect(new Set(run.offer).size).toBe(3);
    expect(run.offer!.some((id) => CARDS[id].hero)).toBe(false);
    const chosen = run.offer![0];
    t.pick(run, chosen);
    expect(run.deck).toContain(chosen);
    expect(run.deck).toHaveLength(16);
    expect(run.deck.filter((id) => id === 'figurant')).toHaveLength(3);
    for (let i = 0; i < 3; i++) t.record(run, 'loss');
    expect(t.isOut(run)).toBe(true);
    const champ = t.newRun('mon', 7);
    expect(champ.rivals).toHaveLength(t.STAGE_COUNT);
    for (let i = 0; i < t.STAGE_COUNT; i++) {
      expect(t.rivalDeck(champ, i).length).toBeGreaterThanOrEqual(14);
      const g = t.setupMatch(champ);
      expect(g.players[0].hand.length).toBeGreaterThanOrEqual(8);
      t.record(champ, 'win');
      if (champ.offer) t.pick(champ, champ.offer[0]);
    }
    expect(t.isChampion(champ)).toBe(true);
    expect(champ.deck.length).toBeGreaterThan(16);
  });
});

describe('canvi de cartes inicial', () => {
  it('torna fins a 2 cartes al mall i en roba les mateixes, sense perdre’n cap', () => {
    const g = newGame(buildDeck(['futbol', 'espanya']), buildDeck(['politica', 'turisme']), 5);
    const before = [...g.players[0].hand.map((h) => h.cardId), ...g.players[0].deck].sort();
    const out = g.players[0].hand.slice(0, 3).map((h) => h.uid);
    mulligan(g, 0, out);
    expect(g.players[0].hand).toHaveLength(10);
    expect(g.players[0].hand.filter((h) => out.includes(h.uid))).toHaveLength(1);
    expect([...g.players[0].hand.map((h) => h.cardId), ...g.players[0].deck].sort()).toEqual(before);
  });
});

describe('varietat dels malls', () => {
  it('el mall canvia a cada partida, sense cartes repetides, i la mà gairebé no repeteix l’anterior', () => {
    const rnd = mulberry(1);
    let stale: string[] = [];
    let prev = '';
    for (let s = 0; s < 300; s++) {
      const deck = randomDeck(['mqmf', 'futbol'], rnd, (id) => (stale.includes(id) ? 0.25 : 1));
      expect(deck).toHaveLength(24);
      expect(new Set(deck).size).toBe(24);
      expect([...deck].sort().join()).not.toBe(prev);
      prev = [...deck].sort().join();
      const g = newGame(deck, buildDeck(['politica', 'turisme']), s, undefined, stale);
      const hand = g.players[0].hand.map((h) => h.cardId);
      expect(hand.filter((id) => stale.includes(id)).length).toBeLessThanOrEqual(MAX_REPEATS);
      expect([...hand, ...g.players[0].deck].sort()).toEqual([...deck].sort());
      stale = [...hand, ...g.players[0].deck.slice(0, 3)];
    }
  });
});

describe('memòria llarga', () => {
  it('jugant sempre amb les mateixes faccions es veuen totes les cartes en poques partides', () => {
    const rnd = mulberry(5);
    const memory: Memory = { game: 0, last: {} };
    let stale: string[] = [];
    for (let s = 0; s < 30; s++) {
      const g = newGame(randomDeck(['mqmf', 'futbol'], rnd, freshness(memory)), buildDeck(['mon', 'tecno']), s, undefined, stale);
      memory.game++;
      stale = [...g.players[0].hand.map((h) => h.cardId), ...g.players[0].deck.slice(0, 3)];
      for (const id of stale) memory.last[id] = memory.game;
    }
    const missing = Object.values(CARDS).filter((c) => !c.token && memory.last[c.id] === undefined);
    expect(missing.length).toBeLessThanOrEqual(2);
  });

  it('Full de Ruta fa robar 2 cartes a qui la juga i 1 al rival', () => {
    const g = fresh();
    const [mine, theirs] = g.players.map((p) => p.hand.length);
    play(g, 0, 'full_ruta');
    expect(g.players[0].hand.length).toBe(mine + 2);
    expect(g.players[1].hand.length).toBe(theirs + 1);
  });
});

describe('partides que no s’encallen', () => {
  it('dues cartes de Fum no es poden alternar per sempre', () => {
    const g = newGame(buildDeck(['mqmf', 'mon']), buildDeck(['futbol', 'espanya']), 3, 1);
    pass(g, 1);
    g.players[0].hand = [];
    const a = addToHand(g, 0, 'rojas');
    const b = addToHand(g, 0, 'elon');
    expect(playCard(g, 0, a.uid)).toBeNull();
    expect(playCard(g, 0, b.uid)).toBeNull();
    expect(g.round).toBe(2);
  });
});

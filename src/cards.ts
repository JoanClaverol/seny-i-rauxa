// Totes les cartes del joc. Per afegir-ne una, només cal afegir una entrada aquí.

export type Faction = 'politica' | 'turisme' | 'futbol' | 'mitologia' | 'espanya' | 'mqmf' | 'mon' | 'napols' | 'tecno';
export type Row = 'carrer' | 'despatx' | 'xarxes';

export type Effect =
  | { k: 'damage'; n: number } // a una unitat enemiga triada
  | { k: 'weaken' } // una unitat enemiga triada passa a força 1
  | { k: 'destroyStrongest' } // la unitat enemiga més forta
  | { k: 'draw'; n: number; toRival?: boolean }
  | { k: 'summon'; card: string; n: number; toRival?: boolean }
  | { k: 'buffRow'; row: Row; n: number; others?: boolean }
  | { k: 'buffAll'; n: number }
  | { k: 'damageEnemies'; n: number; row?: Row }
  | { k: 'drain'; n: number }
  | { k: 'crisis'; row: Row }
  | { k: 'clear' }
  | { k: 'lateGoal'; n: number; late: number }
  | { k: 'scam' } // el Xavi Marín embolica el Clave
  | { k: 'stink' } // -1 a la resta de la seva fila, a tots dos bàndols
  | { k: 'convert' }
  | { k: 'revive' }; // torna a taula la unitat més forta del descart // la unitat enemiga més fluixa canvia de bàndol

export interface CardDef {
  id: string;
  name: string;
  /** 'neutral': no és de cap facció i pot sortir a qualsevol mall. */
  faction: Faction | 'neutral';
  type: 'unitat' | 'especial';
  forca?: number;
  row?: Row;
  /** Intocable: cap efecte ni crisi l'afecta. */
  hero?: boolean;
  /** Infiltrat: es juga al bàndol rival. */
  spy?: boolean;
  /** Resistent: es queda a taula en acabar la ronda. */
  resilient?: boolean;
  /** Colla: +1 per cada altra unitat a la mateixa fila. */
  special?: 'colla' | 'meca';
  /** Rebotat: en acabar la ronda torna a la mà de qui l'ha jugat. */
  returns?: boolean;
  /** Fum: torna a la mà quan el seu amo juga una altra carta. */
  fleeting?: boolean;
  /** Imant: rep el mal i els encallaments apuntats a les unitats del seu bàndol. */
  magnet?: boolean;
  /** Fitxa: la creen altres cartes, no va al mall. */
  token?: boolean;
  /** Per a especials: efecte en jugar-la. Per a unitats: efecte en entrar. */
  effects?: Effect[];
  emoji: string;
  text: string;
  flavor: string;
}

export const ROWS: Record<Row, { name: string; emoji: string }> = {
  carrer: { name: 'El Carrer', emoji: '🏙️' },
  despatx: { name: 'Els Despatxos', emoji: '🏛️' },
  xarxes: { name: 'Les Xarxes', emoji: '📡' },
};

export const FACTIONS: Record<Faction, { name: string; emoji: string; motto: string }> = {
  politica: { name: 'Política i Procés', emoji: '🏛️', motto: 'Encallar, adormir i convocar eleccions. Ho tenim a tocar.' },
  turisme: { name: 'Turisme i Gentrificació', emoji: '🧳', motto: 'Molts, petits i amb xancletes. El barri ja no és teu.' },
  futbol: { name: 'Futbol', emoji: '⚽', motto: 'Cracs enormes i palanques. El creditor ja trucarà.' },
  mitologia: { name: 'Mitologia i Tradició', emoji: '🐉', motto: 'Bèsties grosses i fer pinya. Com s’ha fet tota la vida.' },
  espanya: { name: 'La Villa y Corte', emoji: '🐂', motto: 'Tot passa per Madrid. Sobretot els teus diners.' },
  mqmf: { name: 'MQMF', emoji: '🍻', motto: 'La colla. Per separat no valen gaire; junts tampoc, però riuen més.' },
  mon: { name: 'Ordre Mundial', emoji: '🌍', motto: 'Aranzels, sancions i cimeres. El món és un grup de WhatsApp mal avingut.' },
  napols: { name: 'Nàpols', emoji: '🍕', motto: 'Pizza, caos i un guia que s’ho inventa tot. Vedi Napoli e poi paghi.' },
  tecno: { name: 'Tecnobros i IA', emoji: '🤖', motto: 'Disrupció, rondes de finançament i un xatbot que s’ho inventa.' },
};

export const TRAITS = {
  hero: { name: 'Intocable', help: 'Cap efecte, mal ni crisi l’afecta.' },
  spy: { name: 'Infiltrat', help: 'Es juga al bàndol del rival i li suma la força a ell.' },
  resilient: { name: 'Resistent', help: 'Es queda a taula quan s’acaba la ronda.' },
  colla: { name: 'Colla', help: 'Té +1 de força per cada altra unitat a la seva fila.' },
  returns: { name: 'Rebotat', help: 'En acabar la ronda torna a la mà de qui l’ha jugat.' },
  fleeting: { name: 'Fum', help: 'Quan jugues una altra carta, desapareix sense dir res i torna a la teva mà. Una altra carta de Fum no el fa fora.' },
  magnet: { name: 'Imant', help: 'Tot el mal i els encallaments que el rival apunta a les teves unitats els rep ell.' },
} as const;

const list: CardDef[] = [
  // ───────────── POLÍTICA I PROCÉS ─────────────
  {
    id: 'becari', name: 'Cupaire en Assemblea', faction: 'politica', type: 'unitat', forca: 2, row: 'carrer', special: 'colla', emoji: '✊',
    text: '',
    flavor: 'Per decidir si ataca cal convocar assemblea. De moment, empat a 1.515.',
  },
  {
    id: 'tertulia', name: 'Gabriel Rufiant', faction: 'politica', type: 'unitat', forca: 2, row: 'xarxes', emoji: '🎙️',
    effects: [{ k: 'damage', n: 2 }],
    text: 'Quan entra: fa 2 de mal a una unitat enemiga.',
    flavor: 'Va dir que plegava al cap de divuit mesos. D’això ja en fa uns quants divuit mesos.',
  },
  {
    id: 'assessor', name: 'Oriol Jonqueres', faction: 'politica', type: 'unitat', forca: 7, row: 'despatx', spy: true, emoji: '🫶',
    effects: [{ k: 'draw', n: 2 }],
    text: 'Robes 2 cartes.',
    flavor: 'T’estima a tu, estima el rival i estima moltíssim presidir el partit.',
  },
  {
    id: 'portaveu', name: 'Salvador Pastilla', faction: 'politica', type: 'unitat', forca: 2, row: 'despatx', emoji: '💊',
    effects: [{ k: 'weaken' }],
    text: 'Quan entra: adorm una unitat enemiga (la seva força passa a 1).',
    flavor: 'Indicat per a l’insomni: una roda de premsa seva abans d’anar a dormir. Sense recepta.',
  },
  {
    id: 'president_exili', name: 'Carles Puigdamunt', faction: 'politica', type: 'unitat', forca: 5, row: 'carrer', hero: true, emoji: '✈️',
    text: '',
    flavor: 'Nou anys per tornar a seure a l’escó i un matí per deixar-lo. «Necessito més carrer que escó.»',
  },
  {
    id: 'conseller', name: 'Sílvia Ripollols', faction: 'politica', type: 'unitat', forca: 3, row: 'xarxes', emoji: '🚪',
    effects: [{ k: 'damage', n: 2 }],
    text: 'Quan entra: fa 2 de mal a una unitat enemiga.',
    flavor: 'Té la solució a tots els problemes del país. Casualment, sempre és la mateixa.',
  },
  {
    id: 'comissio', name: 'Comissió d’Investigació', faction: 'politica', type: 'especial', emoji: '🗂️',
    effects: [{ k: 'weaken' }],
    text: 'Encalla una unitat enemiga: la seva força passa a 1.',
    flavor: 'Conclusions previstes per al 2047. Compareixents previstos: cap.',
  },
  {
    id: 'full_ruta', name: 'Full de Ruta', faction: 'politica', type: 'especial', emoji: '🗺️',
    effects: [{ k: 'draw', n: 2 }, { k: 'draw', n: 1, toRival: true }],
    text: 'Roba 2 cartes. El rival en roba 1.',
    flavor: 'Divuit mesos. Sempre són divuit mesos.',
  },
  {
    id: 'mocio', name: 'Moció de Censura', faction: 'politica', type: 'especial', emoji: '🗳️',
    effects: [{ k: 'destroyStrongest' }],
    text: 'Destrueix la unitat enemiga més forta.',
    flavor: 'Res personal. Bé, sí: és absolutament personal.',
  },

  {
    id: 'amnistia', name: 'Llei d’Amnistia', faction: 'politica', type: 'especial', emoji: '📜',
    effects: [{ k: 'revive' }],
    text: 'Torna a taula la unitat més forta del teu descart.',
    flavor: 'Tot perdonat i tothom a casa. L’aplicació pràctica, això sí, depèn del jutge que et toqui.',
  },
  // ───────────── TURISME I GENTRIFICACIÓ ─────────────
  {
    id: 'guiri', name: 'Guiri en Xancletes', faction: 'turisme', type: 'unitat', forca: 3, row: 'carrer', emoji: '🩴',
    text: '',
    flavor: 'Amb mitjons blancs. A l’agost. Vermell com una gamba de Palamós, però molt més barat.',
  },
  {
    id: 'patinet', name: 'Patinet de Lloguer', faction: 'turisme', type: 'unitat', forca: 5, row: 'carrer', emoji: '🛴',
    effects: [{ k: 'damage', n: 2 }],
    text: 'Quan entra: atropella una unitat enemiga (2 de mal).',
    flavor: 'Circula per la vorera, a contradirecció i per damunt de la teva iaia.',
  },
  {
    id: 'nomada', name: 'Nòmada Digital', faction: 'turisme', type: 'unitat', forca: 7, row: 'xarxes', spy: true, emoji: '💻',
    effects: [{ k: 'draw', n: 2 }],
    text: 'Robes 2 cartes.',
    flavor: 'Treballa des d’un cafè d’especialitat. El flat white val 5,50 i tu ja no pots viure al barri.',
  },
  {
    id: 'comiat', name: 'Comiat de Solter', faction: 'turisme', type: 'unitat', forca: 9, row: 'carrer', emoji: '🥳',
    text: '',
    flavor: 'Onze anglesos disfressats de penis inflable a les deu del matí. El nuvi és el que plora.',
  },
  {
    id: 'paella', name: 'Venedor de Paella Congelada', faction: 'turisme', type: 'unitat', forca: 6, row: 'carrer', emoji: '🥘',
    effects: [{ k: 'summon', card: 'guiri', n: 1 }],
    text: 'Quan entra: invoca un Guiri en Xancletes.',
    flavor: 'Paella i sangria per 24,90 €. L’arròs brilla a les fosques, però això no ho cobren.',
  },
  {
    id: 'free_tour', name: 'Guia de Free Tour', faction: 'turisme', type: 'unitat', forca: 5, row: 'carrer', emoji: '☂️',
    effects: [{ k: 'buffRow', row: 'carrer', n: 1, others: true }],
    text: 'Quan entra: les teves altres unitats del Carrer guanyen +1.',
    flavor: 'Explica que Gaudí va inventar les tapes i que la sardana és una dansa de guerra.',
  },
  {
    id: 'fons_voltor', name: 'Fons Voltor', faction: 'turisme', type: 'unitat', forca: 8, row: 'despatx', emoji: '🦅',
    effects: [{ k: 'damage', n: 2 }],
    text: 'Quan entra: fa 2 de mal a una unitat enemiga.',
    flavor: 'Ha comprat el teu bloc sencer. Tu hi venies de sèrie, però ja t’estan desinstal·lant.',
  },
  {
    id: 'pis_turistic', name: 'Pis Turístic', faction: 'turisme', type: 'especial', emoji: '🔑',
    effects: [{ k: 'damage', n: 4 }],
    text: 'Desnona una unitat enemiga: 4 de mal.',
    flavor: 'No t’han fet fora. Simplement no t’han renovat. És diferent, diu l’advocat.',
  },
  {
    id: 'happy_hour', name: 'Happy Hour de Sangria', faction: 'turisme', type: 'especial', emoji: '🍷',
    effects: [{ k: 'buffRow', row: 'carrer', n: 3 }],
    text: 'Les teves unitats del Carrer guanyen +3.',
    flavor: 'Un litre per 4 €. No porta vi, però tampoc ho ha preguntat ningú.',
  },
  {
    id: 'creuer', name: 'Creuer de 5.000 Places', faction: 'turisme', type: 'especial', emoji: '🚢',
    effects: [{ k: 'summon', card: 'guiri', n: 3 }],
    text: 'Invoca tres Guiris en Xancletes.',
    flavor: 'Baixen a les nou, compren un imant i tornen a pujar a les dotze. El fum es queda.',
  },

  // ───────────── FUTBOL ─────────────
  {
    id: 'culer', name: 'Culer Patidor', faction: 'futbol', type: 'unitat', forca: 5, row: 'xarxes', emoji: '😰',
    text: '',
    flavor: '«Ja ho veia venir.» Sempre ho veu venir. Anant guanyant 4 a 0 també.',
  },
  {
    id: 'periquito', name: 'Hansi Flic-Flac', faction: 'futbol', type: 'unitat', forca: 3, row: 'despatx', emoji: '🧢',
    effects: [{ k: 'buffRow', row: 'carrer', n: 1 }],
    text: 'Quan entra: les teves unitats del Carrer guanyen +1.',
    flavor: 'Renova any a any i sense presses. Al Barça, d’això ja en diuen planificació a llarg termini.',
  },
  {
    id: 'ultra_sofa', name: 'Pau Cubarsiu', faction: 'futbol', type: 'unitat', forca: 6, row: 'carrer', emoji: '🏅',
    text: '',
    flavor: 'Golden Boy 2026. El trofeu el va a recollir el president, que per a això sempre té forat a l’agenda.',
  },
  {
    id: 'masia', name: 'Lamine Genial', faction: 'futbol', type: 'unitat', forca: 7, row: 'carrer', hero: true, emoji: '⚡',
    text: '',
    flavor: 'El PSG n’oferia 250 milions. «No té preu», diu el president, que és el que diu sempre just abans de posar-ne un.',
  },
  {
    id: 'arbitre', name: 'Àrbitre Casolà', faction: 'futbol', type: 'unitat', forca: 5, row: 'despatx', emoji: '🟨',
    effects: [{ k: 'damage', n: 2 }],
    text: 'Quan entra: targeta a una unitat enemiga (2 de mal).',
    flavor: 'No ha vist res. No veurà res. Però ho ha apuntat tot.',
  },
  {
    id: 'galactic', name: 'Fitxatge Galàctic', faction: 'futbol', type: 'unitat', forca: 9, row: 'carrer', emoji: '🌟',
    effects: [{ k: 'summon', card: 'creditor', n: 1, toRival: true }],
    text: 'Quan entra: el rival rep un Creditor Impacient (força 3).',
    flavor: 'Presentat davant de 50.000 persones. Encara no l’han pogut inscriure.',
  },
  {
    id: 'president_club', name: 'Joan Lapalanca', faction: 'futbol', type: 'unitat', forca: 5, row: 'despatx', emoji: '🤵',
    effects: [{ k: 'draw', n: 1 }, { k: 'summon', card: 'creditor', n: 1, toRival: true }],
    text: 'Quan entra: robes 1 carta i el rival rep un Creditor Impacient (força 3).',
    flavor: 'Reelegit per golejada. «Els números surten.» No diu d’on surten, ni cap a on se’n van.',
  },
  {
    id: 'palanca', name: 'La Palanca', faction: 'futbol', type: 'especial', emoji: '🎰',
    effects: [{ k: 'draw', n: 2 }, { k: 'summon', card: 'creditor', n: 2, toRival: true }],
    text: 'Roba 2 cartes. El rival rep 2 Creditors Impacients (força 3).',
    flavor: 'Vens el futur per pagar el present. El futur, de fet, ja el vas vendre l’any passat.',
  },
  {
    id: 'var', name: 'Revisió del VAR', faction: 'futbol', type: 'especial', emoji: '📺',
    effects: [{ k: 'damage', n: 4 }],
    text: 'Fa 4 de mal a una unitat enemiga.',
    flavor: 'Després de sis minuts mirant la pantalla, decideixen el que ja havien decidit.',
  },
  {
    id: 'gol_93', name: 'Gol al Minut 93', faction: 'futbol', type: 'especial', emoji: '🥅',
    effects: [{ k: 'lateGoal', n: 3, late: 8 }],
    text: 'Marca un Gol de força 3. Si el rival ja ha passat, val 8.',
    flavor: 'Passa un cop cada deu anys. En parlaràs els altres nou.',
  },

  // ───────────── MITOLOGIA I TRADICIÓ ─────────────
  {
    id: 'caganer', name: 'El Caganer', faction: 'mitologia', type: 'unitat', forca: 1, row: 'carrer', emoji: '💩',
    effects: [{ k: 'draw', n: 1 }],
    text: 'Quan entra: porta sort, robes 1 carta.',
    flavor: 'Adoba la terra i porta bona sort. És l’únic del pessebre que fa feina de debò.',
  },
  {
    id: 'tamarro', name: 'Caçador de Tamarros', faction: 'mitologia', type: 'unitat', forca: 5, row: 'carrer', emoji: '🔦',
    text: '',
    flavor: 'Fa quaranta anys que el busca amb un sac i una llanterna. Diu que aquesta nit segur.',
  },
  {
    id: 'dona_aigua', name: 'Dona d’Aigua', faction: 'mitologia', type: 'unitat', forca: 4, row: 'despatx', emoji: '🧜‍♀️',
    effects: [{ k: 'clear' }],
    text: 'Quan entra: s’acaben totes les crisis.',
    flavor: 'Vivia en un gorg cristal·lí. Ara hi ha una urbanització amb piscina i ella paga comunitat.',
  },
  {
    id: 'colla', name: 'Colla Castellera', faction: 'mitologia', type: 'unitat', forca: 3, row: 'carrer', special: 'colla', emoji: '🏗️',
    text: '',
    flavor: 'Força, equilibri, valor i seny. I una mútua molt, molt bona.',
  },
  {
    id: 'diable', name: 'Diable de Correfoc', faction: 'mitologia', type: 'unitat', forca: 4, row: 'carrer', emoji: '😈',
    effects: [{ k: 'damageEnemies', n: 1, row: 'carrer' }],
    text: 'Quan entra: fa 1 de mal a totes les unitats enemigues del Carrer.',
    flavor: 'Normativa europea: espurnes a un màxim de 40 °C i amb full de reclamacions.',
  },
  {
    id: 'gegant', name: 'Gegant de Festa Major', faction: 'mitologia', type: 'unitat', forca: 9, row: 'carrer', emoji: '🗿',
    text: '',
    flavor: 'Balla lent, pesa cent quilos i a dins hi ha un noi de vint anys que no cobra.',
  },
  {
    id: 'comte_arnau', name: 'El Comte Arnau', faction: 'mitologia', type: 'unitat', forca: 8, row: 'despatx', emoji: '🐎',
    text: '',
    flavor: 'Condemnat a cavalcar eternament per no pagar els seus treballadors. Avui en diríem emprenedor.',
  },
  {
    id: 'drac', name: 'El Drac', faction: 'mitologia', type: 'unitat', forca: 9, row: 'carrer', hero: true, emoji: '🐉',
    effects: [{ k: 'damageEnemies', n: 1 }],
    text: 'Quan entra: fa 1 de mal a totes les unitats enemigues.',
    flavor: 'Sant Jordi el va matar. El consorci de turisme el va ressuscitar: ara surt en 4.000 imants.',
  },
  {
    id: 'tio', name: 'Tió de Nadal', faction: 'mitologia', type: 'especial', emoji: '🪵',
    effects: [{ k: 'draw', n: 1 }, { k: 'summon', card: 'regal', n: 1 }],
    text: 'Roba 1 carta i invoca un Regal del Tió (força 2).',
    flavor: 'L’alimentes, el tapes amb una manta i després l’apallisses perquè cagui regals. Tot normal.',
  },
  {
    id: 'calcotada', name: 'Calçotada Popular', faction: 'mitologia', type: 'especial', emoji: '🔥',
    effects: [{ k: 'buffAll', n: 2 }],
    text: 'Totes les teves unitats guanyen +2.',
    flavor: 'Tothom amb pitet. Ningú recorda com ha tornat a casa, però la salsa era casolana.',
  },

  // ───────────── LA VILLA Y CORTE ─────────────
  {
    id: 'funcionari', name: 'Perro Sanxe', faction: 'espanya', type: 'unitat', forca: 5, row: 'despatx', resilient: true, emoji: '🐕',
    text: '',
    flavor: 'Ha perdut les eleccions i encara és al despatx, en funcions. El manual de resistència tenia epíleg.',
  },
  {
    id: 'cunyat', name: 'Santiago Acaballo', faction: 'espanya', type: 'unitat', forca: 6, row: 'xarxes', emoji: '🏇',
    text: '',
    flavor: 'Ha pujat a 52 escons. Sense ell no hi ha govern; amb ell, tampoc gaire.',
  },
  {
    id: 'davanter', name: 'Vini Piscines Jr.', faction: 'espanya', type: 'unitat', forca: 7, row: 'carrer', emoji: '🤸',
    text: '',
    flavor: 'Cau a l’àrea si algú esternuda a la grada. El míster diu que és intocable. Els defenses juren que també.',
  },
  {
    id: 'inspector', name: 'Alberto Núñez Feijoada', faction: 'espanya', type: 'unitat', forca: 5, row: 'despatx', emoji: '🫘',
    effects: [{ k: 'drain', n: 2 }],
    text: 'Quan entra: pren 2 de força a la unitat enemiga més forta i se’ls queda.',
    flavor: 'Va guanyar el 29N. Per governar només li calen 52 favors d’un senyor a cavall.',
  },
  {
    id: 'jutge', name: 'Jutge Estrella', faction: 'espanya', type: 'unitat', forca: 3, row: 'despatx', emoji: '⚖️',
    effects: [{ k: 'weaken' }],
    text: 'Quan entra: encalla una unitat enemiga (la seva força passa a 1).',
    flavor: 'Primer obre la causa i després ja mirarà de què va. La sentència la filtra ell mateix.',
  },
  {
    id: 'monarca', name: 'Monarca Campechano', faction: 'espanya', type: 'unitat', forca: 8, row: 'despatx', hero: true, emoji: '👑',
    text: '',
    flavor: 'Viu en un país càlid per motius estrictament fiscals. Perdó: personals. Volíem dir personals.',
  },
  {
    id: 'toro', name: 'José Morinyo, The Tossut One', faction: 'espanya', type: 'unitat', forca: 6, row: 'xarxes', emoji: '😤',
    effects: [{ k: 'damage', n: 3 }],
    text: 'Quan entra: roda de premsa contra una unitat enemiga (3 de mal).',
    flavor: '«Tenia dos jugadors que no es parlaven i vam guanyar.» Ara en té tres i una roda de premsa cada tres dies.',
  },
  {
    id: 'llotja', name: 'Florentí del Palco', faction: 'espanya', type: 'unitat', forca: 6, row: 'despatx', emoji: '🏟️',
    effects: [{ k: 'drain', n: 3 }],
    text: 'Quan entra: pren 3 de força a la unitat enemiga més forta i se’ls queda.',
    flavor: 'A la seva llotja s’hi decideix tot: autopistes, fusions, ministres. Algun dia, fins i tot futbol.',
  },
  {
    id: 'deficit', name: 'Dèficit Fiscal', faction: 'espanya', type: 'especial', emoji: '💸',
    effects: [{ k: 'drain', n: 5 }],
    text: 'Pren 5 de força a la unitat enemiga més forta i dona’ls a la teva més forta.',
    flavor: 'En diuen solidaritat interterritorial. La part solidària sempre et toca a tu.',
  },

  {
    id: 'canyuso', name: 'Isabel Díaz Canyuso', faction: 'espanya', type: 'unitat', forca: 5, row: 'xarxes', emoji: '🍻',
    text: '',
    flavor: 'Llibertat és fer una canya a les quatre de la tarda. El compte ja el pagarà algú altre.',
  },
  // ───────────── MQMF (la colla) ─────────────
  {
    id: 'xavi', name: 'Xavi Marín', faction: 'mqmf', type: 'unitat', forca: 4, row: 'xarxes', emoji: '📱',
    effects: [{ k: 'summon', card: 'iphone', n: 2 }, { k: 'scam' }],
    text: 'Quan entra: invoca 2 iPhones Piramidals (força 1). Si el Clave és a taula, li pren 2 de força i ell en guanya 3.',
    flavor: 'Li van prometre que amb tres iPhones i cinc amics seria ric. Els iPhones ja els té. Ara busca els amics.',
  },
  {
    id: 'clave', name: 'El Clave', faction: 'mqmf', type: 'unitat', forca: 7, row: 'carrer', emoji: '🤝',
    effects: [{ k: 'scam' }],
    text: 'Si coincideix a taula amb el Xavi Marín, perd 2 de força i el Xavi en guanya 3.',
    flavor: '«Aquest cop és diferent», li diu el Xavi. I aquest cop, com sempre, és exactament igual.',
  },
  {
    id: 'cateura', name: 'Sergi Cateura', faction: 'mqmf', type: 'unitat', forca: 3, row: 'despatx', spy: true, returns: true, emoji: '🥨',
    effects: [{ k: 'draw', n: 1 }],
    text: 'Robes 1 carta.',
    flavor: 'La feina el va enviar a Alemanya. Alemanya el va tornar amb el tiquet de devolució.',
  },
  {
    id: 'meca', name: 'Andreu Meca', faction: 'mqmf', type: 'unitat', forca: 3, row: 'carrer', special: 'meca', emoji: '💪',
    effects: [{ k: 'summon', card: 'barreta', n: 1 }],
    text: 'Quan entra: invoca una Barreta Proteica (força 1). Mentre en tinguis una a taula, té +5. Sense barreta, es desinfla.',
    flavor: 'Vint grams de proteïna cada tres hores o el sistema s’apaga.',
  },
  {
    id: 'gullon', name: 'Gullón, el Cagón', faction: 'mqmf', type: 'unitat', forca: 6, row: 'carrer', emoji: '🚽',
    effects: [{ k: 'stink' }],
    text: 'Quan entra: totes les altres unitats del Carrer, teves i del rival, perden 1 de força.',
    flavor: 'Enginyer de camins, canals i ports. Els canals, sobretot, els té molt treballats.',
  },
  {
    id: 'carlos', name: 'Veguinyes', faction: 'mqmf', type: 'unitat', forca: 2, row: 'despatx', hero: true, resilient: true, emoji: '🏔️',
    text: '',
    flavor: 'Viu a dalt d’una muntanya amb l’hort i les gallines. Ni el GPS ni les crisis hi arriben.',
  },
  {
    id: 'onta', name: 'L’Onta', faction: 'mqmf', type: 'unitat', forca: 3, row: 'xarxes', emoji: '🪙',
    effects: [{ k: 'convert' }],
    text: 'Quan entra: converteix la unitat enemiga més fluixa, que passa al teu bàndol.',
    flavor: '«Jo ja hi he guanyat molt.» No ensenya mai quant, però tu baixa’t l’app, que és el moment d’entrar.',
  },
  {
    id: 'jesus', name: 'El Jesus', faction: 'mqmf', type: 'unitat', forca: 6, row: 'despatx', emoji: '🔌',
    text: 'Quan entra: no passa res.',
    flavor: 'Electricista. Ha instal·lat milers d’endolls i encara no ha trobat on s’endolla l’espurna.',
  },
  {
    id: 'rojas', name: 'El Rojas', faction: 'mqmf', type: 'unitat', forca: 6, row: 'xarxes', fleeting: true, emoji: '💨',
    text: '',
    flavor: 'Últim missatge al xat: fa tres setmanes. Estat: en línia.',
  },
  {
    id: 'tugas', name: 'El Tugas', faction: 'mqmf', type: 'unitat', forca: 5, row: 'carrer', magnet: true, emoji: '🍺',
    text: '',
    flavor: 'Li van tirar una Xibeca al cap. Des de llavors, tot el que vola per l’aire va cap a ell.',
  },

  // ───────────── ORDRE MUNDIAL ─────────────
  {
    id: 'trampa', name: 'Donald Trampa', faction: 'mon', type: 'unitat', forca: 3, row: 'despatx', emoji: '🍊',
    effects: [{ k: 'damageEnemies', n: 1 }],
    text: 'Quan entra: aranzels. Fa 1 de mal a totes les unitats enemigues.',
    flavor: 'Ha posat un aranzel del 200% a aquesta carta. Diu que la paguen els altres. La pagues tu.',
  },
  {
    id: 'elon', name: 'Elon Fum', faction: 'mon', type: 'unitat', forca: 5, row: 'xarxes', fleeting: true, emoji: '🚀',
    text: '',
    flavor: 'L’any que ve arribem a Mart. Ho diu cada any, i cada any és l’any que ve.',
  },
  {
    id: 'putxi', name: 'Vladímir Putxinel·li', faction: 'mon', type: 'unitat', forca: 3, row: 'carrer', emoji: '🪆',
    effects: [{ k: 'damage', n: 3 }],
    text: 'Quan entra: operació especial. Fa 3 de mal a una unitat enemiga.',
    flavor: 'Havia de durar tres dies. A la taula del fons encara l’esperen, a vint metres de distància.',
  },
  {
    id: 'xi', name: 'Xi Ping-Pong', faction: 'mon', type: 'unitat', forca: 7, row: 'despatx', hero: true, emoji: '🏓',
    text: '',
    flavor: 'No ha dit res en tota la cimera. Ha guanyat la cimera.',
  },
  {
    id: 'ursula', name: 'Ursula von der Lenta', faction: 'mon', type: 'unitat', forca: 4, row: 'despatx', resilient: true, emoji: '🇪🇺',
    text: '',
    flavor: 'Expressa una profunda preocupació. Ronda rere ronda, continua profundament preocupada.',
  },
  {
    id: 'motoserra', name: 'Javier Motoserra', faction: 'mon', type: 'unitat', forca: 2, row: 'carrer', emoji: '🪚',
    effects: [{ k: 'destroyStrongest' }],
    text: 'Quan entra: retalla. Destrueix la unitat enemiga més forta.',
    flavor: 'Ministeri de Cultura: fora! Ministeri d’aquesta carta: fora!',
  },
  {
    id: 'kim', name: 'Kim Jong-Bum', faction: 'mon', type: 'unitat', forca: 3, row: 'carrer', emoji: '🎆',
    effects: [{ k: 'damageEnemies', n: 2, row: 'carrer' }],
    text: 'Quan entra: prova un míssil. Fa 2 de mal a les unitats enemigues del Carrer.',
    flavor: 'El llançament ha estat un èxit rotund, segons l’única televisió que hi ha.',
  },
  {
    id: 'davos', name: 'Delegat a Davos', faction: 'mon', type: 'unitat', forca: 7, row: 'despatx', spy: true, emoji: '⛷️',
    effects: [{ k: 'draw', n: 2 }],
    text: 'Robes 2 cartes.',
    flavor: 'Ha vingut en jet privat a parlar de sostenibilitat. El canapè era de proximitat.',
  },
  {
    id: 'cimera', name: 'Cimera del Clima', faction: 'mon', type: 'especial', emoji: '🌡️',
    effects: [{ k: 'buffAll', n: 1 }],
    text: 'Foto de família: totes les teves unitats guanyen +1.',
    flavor: 'S’acorda per unanimitat tornar-se a reunir l’any que ve, en un lloc amb més bon temps.',
  },
  {
    id: 'sancions', name: 'Sancions Internacionals', faction: 'mon', type: 'especial', emoji: '🚫',
    effects: [{ k: 'weaken' }],
    text: 'Encalla una unitat enemiga: la seva força passa a 1.',
    flavor: 'Aquest cop van de debò. Com les onze vegades anteriors.',
  },
  // ───────────── NÀPOLS ─────────────
  {
    id: 'pizza', name: 'Pizza Margherita Autèntica', faction: 'napols', type: 'unitat', forca: 3, row: 'carrer', emoji: '🍕',
    effects: [{ k: 'buffRow', row: 'carrer', n: 1, others: true }],
    text: 'Quan entra: les altres unitats teves del Carrer guanyen +1.',
    flavor: 'Tomàquet, mozzarella i alfàbrega. Qualsevol altra cosa és un problema d’ordre públic.',
  },
  {
    id: 'guia', name: 'Guia de Free Tour Horrorós', faction: 'napols', type: 'unitat', forca: 2, row: 'carrer', emoji: '☂️',
    effects: [{ k: 'draw', n: 1 }, { k: 'summon', card: 'turista', n: 1 }],
    text: 'Quan entra: robes 1 carta i invoca un Turista amb Audioguia (força 1).',
    flavor: '«Això és molt antic.» Quant? «Molt.» I qui ho va fer? «Els antics.» La propina és voluntària, mínim deu euros.',
  },
  {
    id: 'motorino', name: 'Motorino amb Tres Passatgers', faction: 'napols', type: 'unitat', forca: 3, row: 'carrer', special: 'colla', emoji: '🛵',
    text: '',
    flavor: 'Tres persones, un gos, una nevera i cap casc. El semàfor en vermell era una opinió.',
  },
  {
    id: 'nonna', name: 'Nonna amb l’Espardenya', faction: 'napols', type: 'unitat', forca: 2, row: 'despatx', emoji: '🩴',
    effects: [{ k: 'damage', n: 3 }],
    text: 'Quan entra: llança l’espardenya. Fa 3 de mal a una unitat enemiga.',
    flavor: 'No falla mai, ni de cantonada. I després et pregunta si has menjat.',
  },
  {
    id: 'gennaro', name: 'Miracle de San Gennaro', faction: 'napols', type: 'especial', emoji: '🩸',
    effects: [{ k: 'revive' }],
    text: 'Torna a taula la teva unitat més forta del descart.',
    flavor: 'La sang s’ha liquat. Si no s’hagués liquat, hauria estat culpa teva.',
  },
  {
    id: 'diego', name: 'Sant Diego del Mural', faction: 'napols', type: 'unitat', forca: 7, row: 'carrer', hero: true, emoji: '🔟',
    text: '',
    flavor: 'Al barri hi ha més altars seus que semàfors. I se’ls respecta més.',
  },
  {
    id: 'vesuvi', name: 'El Vesuvi es Desperta', faction: 'napols', type: 'especial', emoji: '🌋',
    effects: [{ k: 'damageEnemies', n: 1 }],
    text: 'Fa 1 de mal a totes les unitats enemigues.',
    flavor: 'Fa segles que avisa. Hi han construït sis-centes mil cases al damunt, per si de cas.',
  },
  {
    id: 'pinya', name: 'Pizza amb Pinya', faction: 'napols', type: 'unitat', forca: 5, row: 'xarxes', emoji: '🍍',
    effects: [{ k: 'stink' }],
    text: 'Quan entra: ofèn tothom. Fa 1 de mal a la resta de la seva fila, a tots dos bàndols.',
    flavor: 'El pizzaiolo l’ha fet plorant. Després ha trucat a la seva mare per demanar perdó.',
  },
  {
    id: 'cafe', name: 'Caffè Sospeso', faction: 'napols', type: 'unitat', forca: 1, row: 'despatx', emoji: '☕',
    effects: [{ k: 'draw', n: 1 }],
    text: 'Quan entra: robes 1 carta.',
    flavor: 'Algú te l’ha deixat pagat. És l’única cosa gratis que trobaràs en tot el viatge.',
  },
  {
    id: 'carterista', name: 'Carterista de la Circumvesuviana', faction: 'napols', type: 'unitat', forca: 3, row: 'xarxes', emoji: '👛',
    effects: [{ k: 'drain', n: 2 }],
    text: 'Quan entra: pren 2 de força a la unitat enemiga més forta i se’ls queda.',
    flavor: 'T’ha robat la cartera, el mòbil i t’ha indicat molt amablement on és la comissaria.',
  },
  // ───────────── TECNOBROS I IA ─────────────
  {
    id: 'guru', name: 'Guru de la IA', faction: 'tecno', type: 'unitat', forca: 3, row: 'xarxes', emoji: '🧘',
    effects: [{ k: 'buffRow', row: 'xarxes', n: 1, others: true }],
    text: 'Quan entra: les altres unitats teves de les Xarxes guanyen +1.',
    flavor: 'Fa sis mesos era expert en criptomonedes. En fa dotze, en metavers. Ven un curs de 997 euros.',
  },
  {
    id: 'xatbot', name: 'Xatbot que Al·lucina', faction: 'tecno', type: 'unitat', forca: 8, row: 'xarxes', emoji: '🤖',
    effects: [{ k: 'summon', card: 'dada', n: 1, toRival: true }],
    text: 'Quan entra: el rival rep una Dada Inventada (força 2).',
    flavor: 'Tens tota la raó, m’he equivocat. Aquí tens una altra resposta igual de falsa, però amb més seguretat.',
  },
  {
    id: 'criptobro', name: 'Criptobro de Dubai', faction: 'tecno', type: 'unitat', forca: 3, row: 'despatx', emoji: '🪙',
    effects: [{ k: 'drain', n: 2 }],
    text: 'Quan entra: pren 2 de força a la unitat enemiga més forta i se’ls queda.',
    flavor: 'No és una estafa, és una comunitat. Els que hi van entrar tard són la comunitat.',
  },
  {
    id: 'altmant', name: 'Sam Altmant', faction: 'tecno', type: 'unitat', forca: 7, row: 'xarxes', hero: true, emoji: '🧠',
    text: '',
    flavor: 'Diu que el que està fent pot acabar amb la humanitat. Necessita set bilions més per acabar-ho.',
  },
  {
    id: 'unicorn', name: 'Unicorn sense Beneficis', faction: 'tecno', type: 'unitat', forca: 2, row: 'despatx', special: 'colla', emoji: '🦄',
    text: '',
    flavor: 'Val deu mil milions i perd diners amb cada client. El pla és tenir més clients.',
  },
  {
    id: 'zuckerbot', name: 'Mark Zuckerbot', faction: 'tecno', type: 'unitat', forca: 3, row: 'xarxes', emoji: '👓',
    effects: [{ k: 'convert' }],
    text: 'Quan entra: la unitat enemiga més fluixa accepta les condicions d’ús i canvia de bàndol.',
    flavor: 'Somriu com li han explicat que somriuen els humans.',
  },
  {
    id: 'prompt', name: 'Enginyer de Prompts', faction: 'tecno', type: 'unitat', forca: 6, row: 'xarxes', spy: true, emoji: '⌨️',
    effects: [{ k: 'draw', n: 2 }],
    text: 'Robes 2 cartes.',
    flavor: 'La seva feina és demanar les coses si us plau a una màquina. Cobra més que tu.',
  },
  {
    id: 'datacenter', name: 'Centre de Dades', faction: 'tecno', type: 'unitat', forca: 4, row: 'despatx', resilient: true, emoji: '🗄️',
    text: '',
    flavor: 'Es beu l’aigua de tot un poble per dibuixar-te un gat amb barret.',
  },
  {
    id: 'actualitzacio', name: 'Actualització Obligatòria', faction: 'tecno', type: 'especial', emoji: '🔄',
    effects: [{ k: 'weaken' }],
    text: 'Encalla una unitat enemiga: la seva força passa a 1.',
    flavor: 'No apaguis l’equip. Queden 4 minuts. Queden 2 hores. Queden 4 minuts.',
  },
  {
    id: 'ronda', name: 'Ronda de Finançament', faction: 'tecno', type: 'especial', emoji: '💰',
    effects: [{ k: 'summon', card: 'intern', n: 3 }],
    text: 'Invoca 3 Becaris d’Startup (força 2).',
    flavor: 'Hem aixecat vint milions. Ens els gastarem en un futbolí, dessuaderes i acomiadar tothom d’aquí a un any.',
  },

  // ───────────── CRISIS (neutrals: poden sortir a qualsevol mall) ─────────────
  {
    id: 'rodalies', name: 'Incidència a Rodalies', faction: 'neutral', type: 'especial', emoji: '🚆',
    effects: [{ k: 'crisis', row: 'carrer' }],
    text: 'Crisi al Carrer: totes les unitats d’aquesta fila, de tots dos bàndols, valen 1 fins al final de la ronda.',
    flavor: '«El tren amb destinació a enlloc circula amb un retard indeterminat. Disculpin les molèsties.»',
  },
  {
    id: 'eleccions', name: 'Eleccions Anticipades', faction: 'neutral', type: 'especial', emoji: '📮',
    effects: [{ k: 'crisis', row: 'despatx' }],
    text: 'Crisi als Despatxos: totes les unitats d’aquesta fila, de tots dos bàndols, valen 1 fins al final de la ronda.',
    flavor: 'Les del 29N ho havien de canviar tot. Han canviat els cartells i qui seu al cotxe oficial.',
  },
  {
    id: 'apagada', name: 'Apagada General', faction: 'neutral', type: 'especial', emoji: '🔌',
    effects: [{ k: 'crisis', row: 'xarxes' }],
    text: 'Crisi a les Xarxes: totes les unitats d’aquesta fila, de tots dos bàndols, valen 1 fins al final de la ronda.',
    flavor: 'Sense llum ni cobertura. La gent es mira a la cara, s’espanta i baixa a comprar un transistor.',
  },
  {
    id: 'pont', name: 'Pont Festiu', faction: 'neutral', type: 'especial', emoji: '🌤️',
    effects: [{ k: 'clear' }],
    text: 'S’acaben totes les crisis.',
    flavor: 'Tothom ha marxat de pont. No queda ningú per indignar-se fins dilluns.',
  },

  // ───────────── FITXES (no van al mall) ─────────────
  {
    id: 'creditor', name: 'Creditor Impacient', faction: 'futbol', type: 'unitat', forca: 3, row: 'despatx', token: true, emoji: '🧮',
    text: '',
    flavor: 'No vol saber res de palanques. Vol saber quan cobra.',
  },
  {
    id: 'gol', name: 'Gol', faction: 'futbol', type: 'unitat', forca: 3, row: 'carrer', token: true, emoji: '🥅',
    text: '',
    flavor: 'Ha pujat al marcador. De moment.',
  },
  {
    id: 'regal', name: 'Regal del Tió', faction: 'mitologia', type: 'unitat', forca: 2, row: 'despatx', token: true, emoji: '🎁',
    text: '',
    flavor: 'Uns mitjons. Com cada any.',
  },
  {
    id: 'iphone', name: 'iPhone Piramidal', faction: 'mqmf', type: 'unitat', forca: 1, row: 'xarxes', token: true, emoji: '📲',
    text: '',
    flavor: 'Nou de trinca, sense caixa, sense factura i sense preguntes.',
  },
  {
    id: 'barreta', name: 'Barreta Proteica', faction: 'mqmf', type: 'unitat', forca: 1, row: 'despatx', token: true, emoji: '🍫',
    text: '',
    flavor: 'Gust de xocolata, textura de guix. Imprescindible.',
  },
  {
    id: 'turista', name: 'Turista amb Audioguia', faction: 'napols', type: 'unitat', forca: 1, row: 'carrer', token: true, emoji: '🎧',
    text: '',
    flavor: 'Segueix el paraigua. No sap on va, però ja ha fet quatre-centes fotos.',
  },
  {
    id: 'dada', name: 'Dada Inventada', faction: 'tecno', type: 'unitat', forca: 2, row: 'xarxes', token: true, emoji: '📊',
    text: '',
    flavor: 'Segons un estudi de la Universitat de Harvard del 2031 que no existeix.',
  },
  {
    id: 'intern', name: 'Becari d’Startup', faction: 'tecno', type: 'unitat', forca: 2, row: 'despatx', token: true, emoji: '🧑‍💻',
    text: '',
    flavor: 'Cobra en accions, fruita els dijous i la promesa que això serà enorme.',
  },
  {
    id: 'figurant', name: 'Figurant', faction: 'neutral', type: 'unitat', forca: 2, row: 'carrer', token: true, emoji: '🧍',
    text: '',
    flavor: 'Fa bulto. Al torneig, les primeres cartes que guanyis el substituiran.',
  },
];

export const CARDS: Record<string, CardDef> = Object.fromEntries(list.map((c) => [c.id, c]));
export const ALL_CARDS = list;

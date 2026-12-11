// Tempo igre: JEDINO mesto gde se odredjuje koliko je igra brza, za sve modove.
// Simulacija meri vreme u sekundama igre (hladjenja, brzine, talasi, tajmeri u sadrzaju; `s.t`), a siegeTick ih pusta
// TEMPO puta brze od sata. Korak simulacije (DT, u sekundama igre) se ne menja, pa tempo ne utice ni na balans ni na
// determinizam: ista partija se odigra korak po korak, samo za TEMPO puta krace vreme.
export const TEMPO = 1.25;

// Sekunde igre -> prave sekunde, za sve sto igrac cita kao vreme (odbrojavanja, hladjenja, sat partije).
export const realSec = t => t / TEMPO;

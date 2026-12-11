// Bot igrac za testove balansa: mozak je u engine-u (public/engine/sim/bot.js), isti koji igra u pregledacu
// (partija botova za gledaoce). Ovde se samo ponovo izvozi, da testovi ne menjaju putanje.
export { createBots, botsThink, playMatch, botPlan } from '../../public/engine/sim/bot.js';

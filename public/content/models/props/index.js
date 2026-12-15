// Registar: svaki fajl iz ovog foldera se uvozi ovde i dodaje u niz (vidi docs/ENGINE.md).
// Strukture i predmeti mape: kasarna zla, ledena kula, Bunar dobrih zelja, prodavnica, portal, fenjer; nivo:
// drvece, ukrasi tla, kuce, selo i predstraze (selo.js), rusevine, tabor, zamak (kapija, kule), kule-prodavnice, most, teleport, orijentiri,
// kule TD rezima (td-kule.js).
import barracks from './barracks.js';
import icetower from './icetower.js';
import well from './well.js';
import shop from './shop.js';
import portal from './portal.js';
import fenjer from './fenjer.js';
import * as drvece from './drvece.js';
import * as dekor from './dekor.js';
import * as kuce from './kuce.js';
import * as selo from './selo.js';
import * as rusevine from './rusevine.js';
import * as tabor from './tabor.js';
import * as zamak from './zamak.js';
import * as prodavnice from './prodavnice.js';
import * as ostalo from './ostalo.js';
import * as tdKule from './td-kule.js';
import { tdKule2 } from './td-kule-2.js';

const all = mod => Object.values(mod).filter(md => md && md.parts);

export default [
  barracks,
  icetower,
  well,
  shop,
  portal,
  fenjer,
  ...all(drvece),
  ...all(dekor),
  ...all(kuce),
  ...all(selo),
  ...all(rusevine),
  ...all(tabor),
  ...all(zamak),
  ...all(prodavnice),
  ...all(ostalo),
  ...all(tdKule),
  ...tdKule2,
];

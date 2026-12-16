// Registar: svaki fajl iz ovog foldera se uvozi ovde i dodaje u niz (vidi docs/ENGINE.md).
// Hero Siege igra na 'dolina-osam', TD mod na 'td-centar'; 'td-hodnici' (zone po igracu) je iskljucena opcija.
import dolinaOsam from './dolina-osam.js';
import tdCentar from './td-centar.js';
import tdHodnici from './td-hodnici.js';

export default [dolinaOsam, tdCentar, tdHodnici];

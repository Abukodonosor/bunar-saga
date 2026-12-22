// Izbori koje igrac vidi (odluka korisnika 2026-12-22). Stil modela (Pixel / WC3, dugme uz zvuk, F4, V) i graficke
// opcije (kvacice Grafike, Efekti puni/manje, Grafika na telefonu) su SAKRIVENI: igra uvek crta WC3 modele sa svim
// efektima, a zapamceni izbori igraca se ne citaju. Kod tih izbora ostaje u igri i radi: true ovde ih vraca.
// Automatski kvalitet (engine/render/autoquality.js) i dalje spusta nivo na slabom uredjaju; nivo 'tda.gfx' koji
// postavljaju alati za merenje (tools/perf-check.cjs, three-shots.cjs) i dalje vazi.
export const PLAYER_CHOICES = Object.freeze({ modelStyle: false, graphics: false });
export const FIXED_MODEL_STYLE = 'wc3';

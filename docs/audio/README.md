# Muzika: probni snimci (WAV)

Sva muzika je sintetizovana u WebAudio (`public/audio/`), bez ijednog snimka. Ovi fajlovi su render pravog audio
motora u headless Chrome-u (OfflineAudioContext, nemi Chrome), da se muzika čuje bez pokretanja igre.
Format: mono, 22 050 Hz, 16 bit (~43 KB po sekundi).

Napravi ih (ili osveži posle izmene muzike):

```sh
node tools/render-music.cjs            # svi snimci ispod + merenje nivoa
node tools/render-music.cjs --layers   # jačina svakog sloja svake teme posebno (balans miksa)
```

| Fajl                    | Trajanje | Šta pokazuje                                                                                     |
| ----------------------- | -------- | ------------------------------------------------------------------------------------------------ |
| `metal-refren.wav`      | 22 s     | „Pesma o bunaru", refren: distorzirane gitare, dupli pedal, bas, hor, solo gitara (tema `napad`) |
| `lobby-mirna.wav`       | 18 s     | predvorje: ista melodija refrena na fruli, čista gitara u arpeđu, bez duplog pedala              |
| `boss.wav`              | 9 s      | tema bosa (drop-D frigijski dominantni), strofa sa „chug" ritmom i guslama                       |
| `staze-tiho.wav`        | 7 s      | staze na niskoj jačini borbe: burdon, pad, retke gusle                                           |
| `staze-zestoko.wav`     | 7 s      | iste staze na najvećoj jačini: tapan u 7/8, frula, hor, limeni udari                             |
| `pobeda.wav`            | 8 s      | pobeda: miksolidijski hor, zvona, frula                                                          |
| `poraz.wav`             | 8 s      | poraz: gusle nad burdonom, daleko zvono                                                          |
| `miks-napad-magije.wav` | 12 s     | napad + efekti (potpis faze, grom, ult, munja, bos): muzika se kratko utiša da se magije čuju    |

Ukupno ~4 MB. Ako snimci pređu ~4 MB, drže se van gita (`docs/audio/*.wav` u `.gitignore`).

# Sopstvena muzika (opciono)

Igra ima svu muziku sintetizovanu (`public/audio/`). Ako želiš svoju muziku — samo fajlove na koje **imaš prava** —
stavi ih u ovaj folder i igra će ih svirati umesto sintetizovane teme za taj deo igre. Fajlovi iz ovog foldera se
**ne čuvaju u gitu** (`.gitignore`: `public/music/*`, osim ovog README-a).

## Imena fajlova (slotovi)

| Slot     | Kada svira                        | Tema koju zamenjuje |
| -------- | --------------------------------- | ------------------- |
| `lobby`  | predvorje (izbor junaka)          | `lobby`             |
| `staze`  | rane staze i farma                | `staze`             |
| `borba`  | napad (kule, finale, arene, lov…) | `napad`             |
| `boss`   | dok je bos živ                    | `boss`              |
| `pobeda` | ekran pobede                      | `pobeda`            |
| `poraz`  | ekran poraza                      | `poraz`             |

Dva načina:

1. **Poznata imena**: `lobby.ogg` ili `lobby.mp3`, `borba.ogg`/`borba.mp3`, … (prvo se traži `.ogg`, pa `.mp3`).
2. **`music.json`** (ako postoji, važi samo on — poznata imena se tada ne traže):

   ```json
   { "lobby": "moja-tema.ogg", "borba": "bitka.mp3", "boss": "bos.opus" }
   ```

   Dozvoljena su samo obična imena fajlova iz ovog foldera (bez putanja i `..`), ekstenzije: ogg, mp3, opus, m4a,
   webm, wav.

## Kako se ponaša

- Fajl svira u petlji kroz istu muzičku magistralu kao sintetizovana muzika: važe klizač „Muzika", taster M (nemo)
  i kratko utišavanje muzike pri velikim magijama.
- Slojevi po jačini borbe i muzički potpisi faza važe samo za sintetizovanu muziku.
- Prazan folder, 404, pokvaren fajl ili format koji browser ne zna: tiho svira sintetizovana tema. Ništa ne puca.
- Fajl se strimuje (`<audio>` element), ne dekodira se ceo u memoriju.

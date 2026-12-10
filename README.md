# Tower Defense Alliance

Kooperativni tower defense za jedan veliki ekran i više telefona. Čuvari grade lavirint od kula oko **Bunara dobrih
želja** i ne daju čudovištima da ga zapuše. Sve radi u browseru, bez instalacije i naloga.

## Pokretanje

```bash
npm ci
npm start            # veliki ekran: http://localhost:8080/host/
```

Potreban je Node 20 ili noviji i browser sa WebGL2 (svaki noviji Chrome, Firefox, Safari).

## Razvoj

```bash
npm test             # node:test (čista logika: mreža, matrice, oblici)
npm run check        # eslint + prettier + testovi (mora da prođe pre commita)
```

## Struktura

```
server.cjs        statički server (kasnije i WebSocket relej za telefone)
public/logic/     čista logika igre (bez DOM-a i WebGL-a), testira se u node-u
public/render/    vlastiti mali WebGL2 renderer (instancirani low-poly oblici, blob senke, sprite-ovi)
public/host/      veliki ekran
test/             node:test
docs/             PLAN.md (dizajn i arhitektura), TICKETS.md (redosled rada)
```

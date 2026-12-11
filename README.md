# Tower Defense Alliance

Kooperativni tower defense za jedan veliki ekran i više telefona. Čuvari grade lavirint od kula oko **Bunara dobrih
želja** i ne daju čudovištima da ga zapuše. Sve radi u browseru, bez instalacije i naloga.

## Pokretanje

```bash
npm ci
npm start            # veliki ekran: http://localhost:8080/host/   telefoni: http://<ip-racunara>:8080/pad/
```

Potreban je Node 20 ili noviji i browser sa WebGL2 na velikom ekranu (svaki noviji Chrome, Firefox, Safari).
Server sobe drži u memoriji i ništa ne piše na disk. Port se menja sa `PORT=5566 npm start`.

## Kako igrati

1. Na računaru otvori `/host/`. Pojavi se soba sa QR kodom i kodom od 4 slova.
2. Telefoni skeniraju QR (ili otvore `/pad/` i upišu kod), upišu nadimak, izaberu čuvara i pritisnu **SPREMAN**.
   Kad su svi spremni, za 3 sekunde se prelazi na **livadu** (ili domaćin pritisne Enter).
3. **Livada (hub):** šetaj svog čuvara. Stani na kameno postolje da promeniš čuvara. Kad **svi** stanu na istu kapiju
   zone, kreće odbrojavanje i partija. Dolina je slobodna igra (10 talasa); Močvara, Šuma i Planina se otključavaju
   redom i završavaju se bosom (Kraljica Žabokrečina, Stari Panj, Gromoorao). Napredak pamti računar.
4. **Partija:** svaki igrač ima kursor u svojoj boji. Gradi kule tako da čudovišta idu što dužim putem do bunara. Put se
   nikad ne može potpuno zatvoriti; leteća čudovišta lete pravo. Svaki čuvar ima **moć** (Ježa: bodlje, Roda: kap
   vode za bunar, Lija: zlatni rep za želje, Meda: rika koja zaustavlja čudovišta).
5. Čistoća bunara je život. Posle pobede ili poraza KRENI na telefonu (ili Enter) vraća sve na livadu.

**Tastatura na velikom ekranu** (domaćin igra i sam; `T` u lobiju uključuje/isključuje): strelice pomeraju čuvara ili
kursor, `1` Praćka, `2` Kamenomet, `3` Ledeni izvor, `X` prodaj, `Q` moć, `Enter` pokreni talas odmah, `M` zvuk,
`Esc` sa livade nazad u sobu. U lobiju ←/→ menjaju čuvara.

**Telefon:** strelice (drži za ponavljanje), tri dugmeta za kule (sivo = nema želja ili polje nije dozvoljeno),
PRODAJ, KRENI, MOĆ. Telefon koji izgubi vezu (zaključan ekran) vraća se na isto mesto.

## Razvoj

```bash
npm test             # node:test: logika igre, mreža, sobe, server, prevod
npm run check        # eslint + prettier + testovi (mora da prođe pre commita)
npm run smoke        # headless Chrome: lobby -> igra -> gradnja sa telefona -> kraj (treba Chrome; CHROME=putanja)
```

Logika igre je čist JS (`public/logic/`), deterministička i testira se u node-u; render samo čita stanje. Test-bot
(`test/bot.js`) mora da pobedi svaku zonu sa 1, 2 i 4 igrača (provera balansa). Zvuk je sintetizovan u browseru
(WebAudio), bez fajlova.

## Struktura

```
server.cjs, rooms.cjs   statički server, /qr, /info, /health i WebSocket relej (sobe preuzete iz Adventure Pack-a)
public/logic/           čista logika: mreža i put, čudovišta, kule, talasi, zone, bosovi, moći, hub, kampanja,
                        partija, lobby, poruke, prevod
public/render/          vlastiti mali WebGL2 renderer: instancirani low-poly oblici, blob senke, pixel sprite-ovi
public/net/             mrežni klijenti (domaćin, telefon) i QR adresa
public/host/            veliki ekran: lobby, igra, HUD
public/audio/           zvuk velikog ekrana: WebAudio efekti i generativna muzika po zoni, bez fajlova
public/pad/             telefon kontroler
test/                   node:test          tools/   dim-test u browseru
docs/                   PLAN.md (dizajn, arhitektura, protokol), TICKETS.md (redosled rada)
```

## Dijagnostika veze

Server upisuje svako zatvaranje veze sa razlogom, npr.:

```
[veza] zatvoreno uloga=phone soba=ABCD pid=1 razlog=nema-odgovora-na-ping kod=1006 trajanje=812.4s
```

Razlozi: `klijent` (browser je sam zatvorio vezu: osvežena stranica, zatvoren tab, zaključan telefon),
`nema-odgovora-na-ping` (mrtva veza, provera na 15 s), `preplavljivanje` (trajno preterivanje porukama),
`prevelika-poruka`, `drugi-ekran-preuzeo` (isti host otvoren u drugom tabu, npr. duplirani tab), `zamenjena-novom-vezom`
(telefon se vratio), `igrac-napustio`, `izbacen`, `domacin-zatvorio-sobu`, `soba-istekla`, `server-se-gasi`.

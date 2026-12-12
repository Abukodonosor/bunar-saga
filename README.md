# Bunar Saga

Kooperativna igra za 1-8 igrača u browseru, bez instalacije i naloga. Junaci iz predanja brane **Bunar dobrih želja** od
čudovišta. Svako može da igra sa svog uređaja: računar (tastatura i miš), telefon (dodir), ili svi gledaju jedan veliki
ekran, a telefoni su kontroleri.

Dva moda: **Hero Siege** (zamak, staze, bosovi) i **Odbrana kulama** (lavirint od kula, 20 talasa). 20 junaka, težine
1-10, talent stabla, botovi.

## Pokretanje

```bash
npm ci
make dev             # server na portu 5577, ispiše adrese i QR kod
```

`make` ispisuje sve komande. Treba Node 20+ i browser sa WebGL2. Server drži sobe samo u memoriji i ništa ne piše na disk.

| Komanda                                 | Šta radi                                                                 |
| --------------------------------------- | ------------------------------------------------------------------------ |
| `make start` / `make dev` / `make stop` | pokreni, pokreni uz adrese i QR, ugasi (`PORT=5577`)                     |
| `make status`                           | grana, izmene, commiti, da li server radi                                |
| `make check`                            | sve provere pre commita; `make test`, `make lint`, `make format` posebno |
| `make sim N=4 T=1`                      | partija botova bez ekrana: trajanje i ishod (`MOD=td`, `SEME=3`)         |
| `make soak`                             | proba izdržljivosti veze                                                 |
| `make shots`, `make smoke`              | slike i dim-test u headless Chrome-u; ne dok neko igra                   |
| `make clean-chrome`                     | ispiše stare testne profile i pita pre brisanja                          |
| `make build`, `make run`                | produkcijska slika i proba na ovom računaru                              |
| `make deploy`, `make rollback`          | postavljanje na server, vidi [deploy/README.md](deploy/README.md)        |

## Kako se igra

1. Otvori adresu servera i upiši **nadimak** (2-16 znakova). Dva ista nadimka u sobi dobijaju broj (Ana, Ana 2).
2. **Svet lobi** pokazuje otvorene igre na tom serveru: ime, mod, težina, broj igrača i da li je u toku. Može da se uđe i
   usred partije.
3. **Napravi igru**: ti si domaćin, igra radi u tvom browseru. Ne zatvaraj taj tab; dok je u pozadini, igra ide dalje.
   - **Javna** se vidi na listi.
   - **Privatna** se ne vidi. Ulazi se kodom od 4 slova ili linkom, uz PIN (4-8 cifara) ako ga postaviš.
   - U sobi domaćin može da promeni javno/privatno, zaključa sobu, izbaci igrača i kopira link ili pokaže QR.
4. **Veliki ekran** (`/siege/`): TV ili računar pokazuje igru, a telefoni skeniraju QR i služe kao kontroleri.

Lista pokazuje samo javne igre **istog servera**: ljudi na tvojoj mreži ako ga pokrećeš kod kuće, ili svi koji dođu na
adresu na kojoj je postavljen.

### Tastatura i miš

| Taster        | Radnja                                                                   |
| ------------- | ------------------------------------------------------------------------ |
| W A S D       | hodanje; desni taster miša nišani, levi bira metu                        |
| 1 2 3 4       | magije (4 je ultimate), u smeru miša                                     |
| Z X C V B N   | predmeti iz torbe, mesta 1-6                                             |
| E, F, T, R, G | prodavnica, torba, talenti, povratak do bunara, gradnja (Odbrana kulama) |
| 7 8 9, Enter  | izbor želje, prve magije i poboljšanja                                   |
| F2, P, M, O   | Auto, pauza, zvuk, igram/gledam (P i O samo domaćin)                     |

Cela mapa i komande telefona: [docs/KONTROLE.md](docs/KONTROLE.md).

## Privatnost i bezbednost

- Server prosleđuje poruke između igrača iste sobe; pravila igre su u browseru domaćina. Adrese igrača se nikad ne šalju
  drugima, a PIN ne ulazi u adresu stranice ni u dnevnik.
- Nadimci i imena soba se čiste (bez HTML-a i ružnih reči) i na serveru i u browseru.
- Pogađanje koda i PIN-a, pravljenje soba, osvežavanje liste i broj poruka su ograničeni po adresi.

## Razvoj

```
server.cjs, rooms.cjs   statički server, /rooms, /qr, /health i WebSocket relej (sobe su čista logika)
public/lobby/           početna strana (Svet lobi)
public/siege/           domaćin i veliki ekran       public/phone/   telefon i računar u tuđoj igri
public/engine/          simulacija, svet, render, mreža: ne zna nijedan sadržaj po imenu
public/content/         junaci, talenti, čudovišta, bosovi, predmeti, mape, modovi, težine
test/  tools/  deploy/  testovi, alati i merenja, postavljanje
```

Simulacija je deterministička i testira se u node-u. Stanje i merenja su u [docs/STATUS.md](docs/STATUS.md), ugovori
engine-a u [docs/ENGINE.md](docs/ENGINE.md), a dodavanje sadržaja u [docs/KAKO-DODATI.md](docs/KAKO-DODATI.md).

## Dijagnostika veze

Server upisuje svako zatvaranje veze sa razlogom, npr.:

```
[veza] zatvoreno uloga=phone soba=ABCD pid=1 razlog=nema-odgovora-na-ping kod=1006 trajanje=812.4s
```

Razlozi: `klijent` (browser je sam zatvorio vezu), `nema-odgovora-na-ping` (mrtva veza), `preplavljivanje`,
`prevelika-poruka`, `drugi-ekran-preuzeo`, `zamenjena-novom-vezom`, `ulazak-odbijen` (puna, zaključana ili nepostojeća
soba, previše pogrešnih PIN-ova), `bez-pina`, `igrac-napustio`, `izbacen`, `domacin-zatvorio-sobu`, `soba-istekla`,
`server-se-gasi`.

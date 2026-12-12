# Bunar Saga na serveru / on a server

[Srpski](#srpski) · [English](#english)

Jedna komanda postavlja igru na server; HTTPS i domen drži tvoj postojeći proxy. / One command installs the game; your
existing proxy handles HTTPS and the domain.

```
internet → 443 tvoj Caddy / your Caddy (bilo gde / anywhere) → <server>:8845 igra / game
```

---

## Srpski

### Postavljanje

1. `ssh root@server` (radi i običan korisnik). Ako fale: `apt install -y podman git make`
2. ```bash
   git clone https://github.com/Abukodonosor/bunar-saga.git && cd bunar-saga && make server-up
   ```
3. Na kraju piše `Igra radi na http://<ip>:8845` i **Caddy blok** sa pravom adresom. Nalepi ga u Caddyfile tamo gde je
   tvoj proxy, pa `caddy reload`. Drugi domen: `make server-up DOMAIN=igra.primer.com`. Ponovo ga ispiše
   `make server-caddy`.
4. DNS za domen pokazuje na mašinu sa proxy-jem.
5. Provera: `curl https://bunar-saga.game.energma.co/health` vraća `{"ok":true,...}`, pa odigraj partiju.

Ako nešto **obavezno** fali, skripta stane pre instalacije i ispiše tačnu komandu. Upozorenja (npr. DNS) ne zaustavljaju
ništa. Portove 80 i 443 ne dira, tuđe servise nikad ne gasi.

**Nova verzija**: opet `make server-up`. Preuzme kod, napravi sliku i pokrene je; ako ne proradi, sama vrati staru. Bez
novog koda ništa se ne prekida. Nova verzija prekida partije u toku (sobe su u memoriji).

**Igra je već pokrenuta ručno** (`podman run`)? `make server-up` kaže koji kontejner drži port. Ukloni ga ispisanom
komandom, pa ponovi.

### Ko sme do porta 8845

Igra sluša na `0.0.0.0` jer proxy može da bude na drugoj mašini. Veruje adresi igrača koju javi proxy (`TRUST_PROXY=1`),
pa onaj ko dođe pravo na 8845 može da je izmisli i zaobiđe ograničenja brzine. Zato u firewall-u provajdera pusti 8845 samo
sa adrese proxy-ja. `ufw` na serveru nije dovoljan: Podman kao root portove otvara mimo njega.

Proxy je na istoj mašini: `make server-up BIND_ADDR=127.0.0.1`, i port se spolja ne vidi.

### Prazan server, bez proxy-ja

```bash
make server-up CADDY_MODE=bundled
```

Tada je i Caddy u istom podu: drži 80 i 443 i sam uzima sertifikat, a igra je samo na `127.0.0.1`. Portovi 80 i 443
moraju da budu slobodni i otvoreni, a DNS da pokazuje na ovaj server. Običnom korisniku treba i jedno sistemsko
podešavanje, koje `make server-check CADDY_MODE=bundled` ispiše. Nazad: `make server-up CADDY_MODE=external`.

### Ostale komande (nisu obavezne)

| Komanda                               | Radnja                                                   |
| ------------------------------------- | -------------------------------------------------------- |
| `make server-check`                   | preduslovi, i ko drži port                               |
| `make server-status`                  | stanje, verzija, memorija, javna adresa                  |
| `make server-logs`                    | dnevnik uživo                                            |
| `make server-caddy`                   | Caddy blok za tvoj proxy                                 |
| `make server-rollback`                | prethodna verzija; ponovljen vraća nazad                 |
| `make server-update`                  | samo nova verzija, bez provere preduslova                |
| `make server-restart` / `server-stop` | restart / gašenje; posle restarta mašine igra kreće sama |
| `make server-uninstall`               | ukloni servis i slike (pita pre toga)                    |

Podešavanja se zadaju jednom i pamte: `make server-up PORT=9000 MEMORY=512m DOMAIN=... BIND_ADDR=...`. Sve je kod
korisnika koji pokreće skriptu, i kad je to root: servis u `~/.config/containers/systemd/`, ostalo u
`~/.config/bunar-saga/`. Okruženje igre je tamo u fajlu `env`; posle izmene `make server-up`. Treba Podman 4.5 ili
noviji (Ubuntu 24.04 ima 4.9).

### Ako ne uspe

| Šta vidiš                  | Uradi                                                                           |
| -------------------------- | ------------------------------------------------------------------------------- |
| `OBAVEZNO popraviti`       | pokreni ispisanu komandu, pa opet `make server-up`                              |
| proxy vraća 502            | sa mašine proxy-ja: `curl http://<ip>:8845/health`; ako ne radi, to je firewall |
| `git pull nije uspeo`      | neko je menjao fajlove na serveru: `git status`, pa `git checkout -- .`         |
| nova verzija ne radi       | stara je već vraćena; pošalji ispisani dnevnik                                  |
| `systemctl --user ne radi` | prijavi se direktno preko ssh, ne preko `su`                                    |

Nginx umesto Caddy-ja: prosledi na istu adresu, uz `proxy_http_version 1.1`, zaglavlja `Upgrade`, `Connection upgrade`,
`Host` i `X-Forwarded-For $remote_addr`, i `proxy_read_timeout 1h`.

Rezervna kopija nije potrebna: server ne čuva ništa, a napredak igrača je u njihovom browseru.

---

## English

### Setup

1. `ssh root@server` (a normal user works too). If missing: `apt install -y podman git make`
2. ```bash
   git clone https://github.com/Abukodonosor/bunar-saga.git && cd bunar-saga && make server-up
   ```
3. It ends with `Igra radi na http://<ip>:8845` (the game runs at) and a **Caddy block** with the real address. Paste it
   into the Caddyfile where your proxy runs, then `caddy reload`. Another domain: `make server-up DOMAIN=game.example.com`.
   `make server-caddy` prints it again.
4. DNS for the domain points to the machine with the proxy.
5. Check: `curl https://bunar-saga.game.energma.co/health` returns `{"ok":true,...}`, then play a match.

If something **required** is missing it stops before installing and prints the exact command. Warnings (like DNS) stop
nothing. It does not touch ports 80 and 443 and never stops other services.

**New version**: run `make server-up` again. It pulls, builds and starts it, and restores the old one if it does not work.
Without new code nothing is interrupted. A new version ends running matches.

**Game already started by hand** (`podman run`)? `make server-up` names the container holding the port. Remove it with the
printed command and run again.

### Who can reach port 8845

The game listens on `0.0.0.0` because the proxy may be on another machine. It trusts the player address the proxy reports
(`TRUST_PROXY=1`), so anyone reaching 8845 directly can fake it and get around the rate limits. Allow 8845 only from the
proxy's address in the provider's firewall; `ufw` on the server is not enough, because rootful Podman opens ports past it. If the
proxy is on the same machine: `make server-up BIND_ADDR=127.0.0.1`.

### Empty server, no proxy

`make server-up CADDY_MODE=bundled` adds Caddy to the same pod: it takes 80 and 443 and gets the certificate itself, and the
game listens only on `127.0.0.1`. Ports 80 and 443 must be free and open, and DNS must point to this server. Back:
`CADDY_MODE=external`.

### Other commands (optional)

`make server-check`, `server-status`, `server-logs`, `server-caddy`, `server-rollback` (again to go forward),
`server-update`, `server-restart`, `server-stop`, `server-uninstall`. Settings are given once and remembered:
`make server-up PORT=9000 MEMORY=512m DOMAIN=... BIND_ADDR=...`. Everything lives with the user who runs it, root included:
`~/.config/containers/systemd/` and `~/.config/bunar-saga/` (game environment: the `env` file, then `make server-up`).
Podman 4.5 or newer.

### If it fails

- `OBAVEZNO popraviti` (required): run the printed command, then `make server-up`.
- The proxy returns 502: from the proxy machine run `curl http://<ip>:8845/health`; if that fails, it is the firewall.
- `git pull` failed: files were edited on the server; `git status`, then `git checkout -- .`.
- `systemctl --user` does not work: log in directly over ssh, not through `su`.

No backup is needed: the server stores nothing, players' progress lives in their browsers.

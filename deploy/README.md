# Bunar Saga na serveru / on a server

[Srpski](#srpski) · [English](#english)

Adresa / address: **https://bunar-saga.game.energma.co** → Caddy (443) → `127.0.0.1:8845` → igra u podman kontejneru.

---

## Srpski

### Postavljanje

1. `ssh korisnik@server` (običan korisnik, ne root; prijavi se direktno, ne preko `su`).
2. ```bash
   git clone https://github.com/Abukodonosor/bunar-saga.git && cd bunar-saga && make server-up
   ```
   Proveri šta fali, napravi sliku, pokrene igru i sačeka da proradi. Ako nešto fali, stane i napiše tačnu komandu za
   popravku; posle nje ponovi `make server-up`.
3. Na kraju, u istaknutom okviru, stoje komande koje traže `sudo` (Caddy). Kopiraj ih i pokreni.
4. DNS: A zapis `bunar-saga.game.energma.co` pokazuje na javnu adresu servera, a portovi 80 i 443 su otvoreni.
5. Provera: `curl https://bunar-saga.game.energma.co/health` vraća `{"ok":true,...}`.
6. Otvori https://bunar-saga.game.energma.co i odigraj partiju: računar i telefon zajedno.

**Nova verzija**: u istom folderu opet `make server-up`. Preuzme kod, napravi novu sliku i pokrene je; ako ne proradi za
60 s, sama vrati staru. Bez novog koda ništa se ne prekida. Nova verzija prekida partije u toku (sobe su u memoriji).

### Caddy

`make server-caddy` ispiše blok, proveri ga (`caddy validate`) i kaže gde ide. Isti blok je u [Caddyfile](Caddyfile):

```
bunar-saga.game.energma.co {
	reverse_proxy 127.0.0.1:8845 {
		flush_interval -1
		stream_close_delay 10m
	}
	...kompresija, zaglavlja i dnevnik
}
```

- WebSocket (`/ws`) prolazi kroz isti `reverse_proxy`, bez posebnog pravila.
- Dodaje se **ili** kao `/etc/caddy/conf.d/bunar-saga.caddy` (glavni Caddyfile tada ima `import /etc/caddy/conf.d/*.caddy`),
  **ili** nalepljen na kraj `/etc/caddy/Caddyfile`. Ne na oba mesta. Posle toga `sudo systemctl reload caddy`.
- Ako tvoj korisnik sme da piše u taj folder: `make server-caddy CADDY_CONF_DIR=/etc/caddy/conf.d` ga postavi sam.
- Caddy u kontejneru ne vidi `127.0.0.1` servera; tada mora da radi na mreži servera (`--network=host`).

### Ostale komande (nisu obavezne)

| Komanda                                 | Radnja                                                    |
| --------------------------------------- | --------------------------------------------------------- |
| `make server-check`                     | šta fali i kako se popravlja                              |
| `make server-status`                    | da li radi, verzija, port, memorija, javna adresa         |
| `make server-logs`                      | dnevnik uživo                                             |
| `make server-rollback`                  | prethodna verzija; ponovljen vraća nazad                  |
| `make server-update` / `server-install` | samo ažuriranje / samo slika i servis, bez Caddy koraka   |
| `make server-restart` / `server-stop`   | restart / gašenje (posle restarta mašine igra krene sama) |
| `make server-uninstall`                 | ukloni servis i slike (pita)                              |

Podešavanja se zadaju jednom i pamte: `make server-up PORT=9000 MEMORY=512m DOMAIN=...`. Podrazumevano: port **8845**,
256 MB. Promenu porta ponovi i u Caddy-ju (`make server-caddy`). Okruženje igre (`TRUST_PROXY`, protok) je u
`~/.config/bunar-saga/env`; posle izmene `make server-restart`. `TRUST_PROXY=1` je ispravno iza Caddy-ja.

### Ako ne uspe

| Šta vidiš                                   | Uradi                                                                   |
| ------------------------------------------- | ----------------------------------------------------------------------- |
| `FALI` u proveri                            | pokreni ispisanu popravku, pa `make server-up`                          |
| `systemctl --user ne radi`                  | prijavi se direktno preko ssh, ne preko `su` ili `sudo -i`              |
| port 8845 je zauzet                         | `ss -ltnp` pokaže ko ga drži; ili `make server-up PORT=...`             |
| `git pull nije uspeo`                       | neko je menjao fajlove na serveru: `git status`, pa `git checkout -- .` |
| nova verzija ne radi                        | stara je već vraćena; pošalji ispisani dnevnik                          |
| `make server-status`: zdravlje ok, javno ne | DNS, portovi 80/443 ili Caddy: `sudo journalctl -u caddy -n 50`         |
| sajt se otvori, a „server se ne javlja“     | Caddy šalje na pogrešan port; uporedi sa `make server-status`           |
| igra stane kad se odjaviš                   | `sudo loginctl enable-linger $USER`                                     |

Rezervna kopija nije potrebna: server ne čuva ništa, a napredak igrača je u njihovom browseru.

---

## English

### Setup

1. `ssh user@server` (a normal user, not root; log in directly, not through `su`).
2. ```bash
   git clone https://github.com/Abukodonosor/bunar-saga.git && cd bunar-saga && make server-up
   ```
   Checks what is missing, builds the image, starts the game and waits until it answers. If something is missing it stops
   and prints the exact fix; run that, then `make server-up` again.
3. At the end a highlighted box lists the commands that need `sudo` (Caddy). Copy and run them.
4. DNS: an A record for `bunar-saga.game.energma.co` points to the server, ports 80 and 443 are open.
5. Check: `curl https://bunar-saga.game.energma.co/health` returns `{"ok":true,...}`.
6. Open https://bunar-saga.game.energma.co and play a match, computer and phone together.

**New version**: run `make server-up` again in the same folder. It pulls the code, builds and starts it; if it does not
answer within 60 s the old version comes back. Without new code nothing is interrupted. A new version ends running matches.

### Caddy

`make server-caddy` prints the block, validates it and says where it goes. The same block is in [Caddyfile](Caddyfile).
Add it **either** as `/etc/caddy/conf.d/bunar-saga.caddy` (the main Caddyfile then has `import /etc/caddy/conf.d/*.caddy`)
**or** at the end of `/etc/caddy/Caddyfile`, not both, then `sudo systemctl reload caddy`. WebSocket (`/ws`) needs no extra
rule. If your user may write there, `make server-caddy CADDY_CONF_DIR=/etc/caddy/conf.d` installs it. A Caddy running in a
container needs `--network=host` to reach `127.0.0.1:8845`.

### Other commands (optional)

`make server-check`, `server-status`, `server-logs`, `server-rollback` (again to go forward), `server-update`,
`server-install`, `server-restart`, `server-stop`, `server-uninstall`. Settings are given once and remembered:
`make server-up PORT=9000 MEMORY=512m DOMAIN=...` (defaults: port **8845**, 256 MB; after a port change run
`make server-caddy` again). Game environment: `~/.config/bunar-saga/env`, then `make server-restart`.

### If it fails

- `FALI` in the check: run the printed fix, then `make server-up`.
- `systemctl --user` does not work: log in directly over ssh, not with `su` or `sudo -i`.
- Port 8845 is taken: `ss -ltnp` shows by whom, or `make server-up PORT=...`.
- `git pull` failed: files were edited on the server; `git status`, then `git checkout -- .`.
- Health is fine but the public address is not: DNS, ports 80/443 or Caddy (`sudo journalctl -u caddy -n 50`).
- The game stops when you log out: `sudo loginctl enable-linger $USER`.

No backup is needed: the server stores nothing, players' progress lives in their browsers.

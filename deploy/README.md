# Bunar Saga: postavljanje / deploy

[Srpski](#srpski) · [English](#english)

Adresa / address: **bunar-saga.game.energma.co**. Cilj / target: sandbox.

| Fajl / file                 | Čemu služi / purpose                                                          |
| --------------------------- | ----------------------------------------------------------------------------- |
| `../Containerfile`          | slika: node:22-alpine, korisnik `node`, HEALTHCHECK, uredno gašenje / image   |
| `bunar-saga.container`      | Quadlet (systemd) jedinica / unit                                             |
| `bunar-saga.env.example`    | okruženje kontejnera: `TRUST_PROXY`, `PORT`... / container environment        |
| `Caddyfile`                 | HTTPS, WebSocket `/ws`, kompresija, bezbednosna zaglavlja / reverse proxy     |
| `compose.yaml`              | alternativa Quadlet-u / alternative to Quadlet                                |
| `deploy.sh`, `.env.example` | ono što pokreće `make deploy` i njegova podešavanja / script and its settings |

Ništa se ne postavlja samo od sebe: `make deploy` i `make rollback` uvek prvo pitaju.
Nothing runs on its own: `make deploy` and `make rollback` always ask first.

---

## Srpski

Igra je jedan Node proces: statičke stranice i WebSocket na `/ws`. Sobe su u memoriji, baze nema, na disk se ne piše.
Spolja se ulazi samo kroz Caddy (443); kontejner sluša na `127.0.0.1:DEPLOY_PORT`.

### Šta treba odlučiti pre prvog postavljanja

Ovo nije u repou i skripta ne pogađa: `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_PORT` i `DEPLOY_PORT` (bilo koji slobodan
port na toj mašini, 1024-65535).

### Prvi put

1. **DNS**: `bunar-saga.game.energma.co` mora da pokazuje na tu mašinu (A, i AAAA ako ima IPv6). Portovi 80 i 443 otvoreni.
2. **Na serveru**: `podman` 4.4+ i `caddy`. Korisnik igre bez sudo prava, sa tvojim SSH ključem, i
   `sudo loginctl enable-linger KORISNIK` (da igra radi i posle odjave i restarta mašine).
3. **Kod tebe**: `cp deploy/.env.example deploy/.env` i popuni. Fajl nije u git-u. Prijava ide SSH ključem; lozinki nema.
4. **Proba na svom računaru**: `make run`, otvori `http://127.0.0.1:5578/`, pa `make run-stop`.
5. **Postavljanje**: `make deploy`. Napravi sliku, prenese je preko SSH-a, postavi Quadlet i okruženje, pokrene i čeka
   zdravlje. Ako nova verzija nije zdrava za 60 s, vrati prethodnu i javi grešku.
6. **Caddy** (na serveru, sudo): dodaj blok iz `deploy/Caddyfile` u `/etc/caddy/Caddyfile`, zameni `__DEPLOY_PORT__`, pa
   `sudo caddy validate --config /etc/caddy/Caddyfile && sudo systemctl reload caddy`. Sertifikat uzima sam.
7. Provera: `curl https://bunar-saga.game.energma.co/health` vraća `{"ok":true,...}`, pa odigraj partiju telefon + računar.

### Svakodnevno

| Komanda                               | Radnja                                                                                         |
| ------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `make deploy`                         | nova verzija; partije u toku se prekidaju (sobe su u memoriji), pa postavljaj kad niko ne igra |
| `make rollback`                       | prethodna verzija; ponovljen vraća nazad                                                       |
| `make logs` / `make deploy-status`    | dnevnik i stanje                                                                               |
| `systemctl --user restart bunar-saga` | restart, na serveru                                                                            |
| `systemctl --user stop bunar-saga`    | gašenje, na serveru                                                                            |

Igrači pri restartu dobiju poruku da se server restartuje i treba da naprave novu sobu.

### Podešavanja

Na serveru su u `~/.config/bunar-saga/env` (prvi `make deploy` ga napravi, kasniji ga ne menjaju). Posle izmene: restart.

- **`TRUST_PROXY=1`** samo iza Caddy-ja. Tada se ograničenja brzine računaju po pravoj adresi igrača. Bez proxy-ja mora `0`,
  jer bi svako mogao da izmisli zaglavlje. Iza proxy-ja sa `0` svi igrači dele jedno ograničenje.
- **`PORT`** je port u kontejneru (8080) i ne treba ga menjati; spoljni je `DEPLOY_PORT` u `deploy/.env`.
- **Memorija**: 256 MB (`PodmanArgs` u `bunar-saga.container`). Server samo prosleđuje poruke; partija se računa kod
  domaćina. Ako server ne da korisniku ograničenje memorije (cgroups), skloni `--memory` i `--pids-limit`.
- **Protok** je ono što prvo ponestane: soba sa 8 igrača u 3D prikazu troši do oko 1 MB/s ka igračima (`ROOM_BW_KBPS`).

### Kad nešto ne radi

- **Igra se otvori, ali „server se ne javlja“**: WebSocket ne prolazi. Proveri `handle /ws` i port u Caddyfile-u.
- **QR vodi na pogrešnu adresu**: veliki ekran otvori preko domena, ne preko IP-a ili `localhost`.
- **Posle restarta mašine ne radi**: nije uključen `enable-linger`.
- **Port zauzet**: `ss -ltnp | grep PORT`, izaberi drugi `DEPLOY_PORT` i promeni ga i u Caddyfile-u.

Rezervna kopija nije potrebna: napredak igrača je u njihovom browseru. Sačuvaj `deploy/.env`, Caddyfile i `env` sa servera.

---

## English

One Node process: static pages plus a WebSocket on `/ws`. Rooms live in memory, there is no database and nothing is
written to disk. The outside world only reaches Caddy (443); the container listens on `127.0.0.1:DEPLOY_PORT`.

### Decide before the first deploy

Not in the repository and never guessed: `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_PORT` and `DEPLOY_PORT` (any free port
on that machine, 1024-65535).

### First time

1. **DNS**: `bunar-saga.game.energma.co` points to the machine (A, plus AAAA with IPv6). Ports 80 and 443 open.
2. **On the server**: `podman` 4.4+ and `caddy`. A game user without sudo, with your SSH key, and
   `sudo loginctl enable-linger USER` so the game survives logout and reboot.
3. **On your computer**: `cp deploy/.env.example deploy/.env` and fill it in. It is not in git. SSH key login, no passwords.
4. **Local try**: `make run`, open `http://127.0.0.1:5578/`, then `make run-stop`.
5. **Deploy**: `make deploy` builds the image, copies it over SSH, installs the Quadlet unit and environment, starts it and
   waits for health. If it is not healthy within 60 s the previous version comes back and the command fails.
6. **Caddy** (on the server, sudo): add the block from `deploy/Caddyfile`, replace `__DEPLOY_PORT__`, then
   `sudo caddy validate --config /etc/caddy/Caddyfile && sudo systemctl reload caddy`. Certificates are automatic.
7. Check: `curl https://bunar-saga.game.energma.co/health` returns `{"ok":true,...}`, then play a match phone + computer.

### Day to day

`make deploy` (ends running matches, rooms are in memory), `make rollback` (run again to go forward), `make logs`,
`make deploy-status`. On the server: `systemctl --user restart|stop bunar-saga`.

### Settings

On the server in `~/.config/bunar-saga/env`, created by the first deploy and never overwritten. Restart after a change.

- **`TRUST_PROXY=1`** only behind Caddy, so rate limits use the player's real address. Without a proxy it must be `0`,
  otherwise anyone can fake the header.
- **`PORT`** is the port inside the container (8080), leave it; the outer one is `DEPLOY_PORT` in `deploy/.env`.
- **Memory**: 256 MB. The server only relays messages, the match is computed by the host's browser. If the user has no
  cgroup limits, remove `--memory` and `--pids-limit` from `bunar-saga.container`.
- **Bandwidth** runs out first: a room with 8 players in the 3D view sends up to about 1 MB/s (`ROOM_BW_KBPS`).

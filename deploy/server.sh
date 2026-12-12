#!/usr/bin/env bash
# Bunar Saga na serveru: sve se radi NA toj masini. Igra je podman pod koji vodi systemd (Quadlet) korisnika koji
# pokrece skriptu: ~/.config/containers/systemd i `systemctl --user`. Isto vazi i za root (njemu ne treba nista dodatno).
# Dva rezima:
#   CADDY_MODE=external  (podrazumevano) samo igra, na BIND_ADDR:PORT; HTTPS i domen drzi tvoj proxy, ovde ili na drugoj masini
#   CADDY_MODE=bundled   za prazan server: u podu je i Caddy, koji drzi 80/443 i sam uzima sertifikat
# Zovu ga ciljevi `make server-*`; svaka komanda sme da se ponovi. Uputstvo: deploy/README.md
#
# Podesavanja (make server-up PORT=9000 ...) se pamte u ~/.config/bunar-saga/server.conf, pa ih server-update i
# ostale komande znaju bez ponavljanja. Redosled: komanda, pa zapamceno, pa podrazumevano.
set -euo pipefail

root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
cd "$root"

# drugo ime = jos jedna, potpuno odvojena igra na istoj masini (proba): make server-up SERVICE=bunar-proba PORT=8099
NAME=${SERVICE:-bunar-saga}
if (($(id -u) == 0)); then ROOT=1 SU="" MODE="root"; else ROOT=0 SU="sudo " MODE="obican korisnik $(id -un), rootless"; fi
CONF_DIR=${CONF_DIR:-${XDG_CONFIG_HOME:-$HOME/.config}/$NAME}
sctl() { systemctl --user "$@"; }
CONF=$CONF_DIR/server.conf

saved() { [[ -f $CONF ]] && sed -n "s/^$1=//p" "$CONF" | tail -1 || true; }
PORT=${PORT:-$(saved PORT)}
PORT_SAVED=$(saved PORT)
PORT=${PORT:-8845}
MEMORY=${MEMORY:-$(saved MEMORY)}
MEMORY=${MEMORY:-256m}
DOMAIN=${DOMAIN:-$(saved DOMAIN)}
DOMAIN=${DOMAIN:-bunar-saga.game.energma.co}
QUADLET_DIR=${QUADLET_DIR:-$(saved QUADLET_DIR)}
QUADLET_DIR=${QUADLET_DIR:-${XDG_CONFIG_HOME:-$HOME/.config}/containers/systemd}
HEALTH_TIMEOUT=${HEALTH_TIMEOUT:-60}
CADDY_MODE=${CADDY_MODE:-$(saved CADDY_MODE)}
CADDY_MODE=${CADDY_MODE:-external}
# adresa na kojoj se igra vidi: 0.0.0.0 jer proxy moze da bude na drugoj masini; 127.0.0.1 kad je proxy ovde
if [[ $CADDY_MODE == bundled ]]; then BIND_ADDR=${BIND_ADDR:-127.0.0.1}; else BIND_ADDR=${BIND_ADDR:-$(saved BIND_ADDR)}; fi
BIND_ADDR=${BIND_ADDR:-0.0.0.0}
CADDY_IMAGE=${CADDY_IMAGE:-docker.io/library/caddy:2.11.4-alpine}
HTTP_PORT=${HTTP_PORT:-$(saved HTTP_PORT)}
HTTP_PORT=${HTTP_PORT:-80}
HTTPS_PORT=${HTTPS_PORT:-$(saved HTTPS_PORT)}
HTTPS_PORT=${HTTPS_PORT:-443}
# samo za external, kad je Caddy na ovoj istoj masini:
CADDY_CONF_DIR=${CADDY_CONF_DIR:-}           # npr. /etc/caddy/conf.d; prazno = samo ispisi blok
CADDY_MAIN=${CADDY_MAIN:-/etc/caddy/Caddyfile}
IMAGE=localhost/$NAME
UNIT=$QUADLET_DIR/$NAME.kube
YAML=$CONF_DIR/$NAME.yaml
CADDYFILE=$CONF_DIR/Caddyfile
ENV_FILE=$CONF_DIR/env
VERSION=${VERSION:-$(git describe --tags --always --dirty 2>/dev/null || date +%Y%m%d%H%M)}

# posle `su` ili `sudo -iu` ove promenljive nema, a systemctl --user bez nje ne radi
if [[ -z ${XDG_RUNTIME_DIR:-} && -d /run/user/$(id -u) ]]; then XDG_RUNTIME_DIR=/run/user/$(id -u); fi
export XDG_RUNTIME_DIR=${XDG_RUNTIME_DIR:-}

say() { printf '\033[1m==> %s\033[0m\n' "$*"; }
die() {
  printf '\033[31mGRESKA: %s\033[0m\n' "$*" >&2
  exit 1
}
has() { command -v "$1" >/dev/null 2>&1; }

validate() {
  [[ $NAME =~ ^[a-z0-9][a-z0-9-]{0,40}$ ]] || die "SERVICE sme da ima mala slova, cifre i crticu (sada: $NAME)"
  [[ $PORT =~ ^[0-9]{4,5}$ ]] && ((PORT >= 1024 && PORT <= 65535)) || die "PORT mora biti 1024-65535 (sada: $PORT)"
  [[ $MEMORY =~ ^[0-9]+[mg]$ ]] || die "MEMORY je npr. 256m ili 1g (sada: $MEMORY)"
  [[ $DOMAIN =~ ^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$ ]] || die "DOMAIN nije ispravan (sada: $DOMAIN)"
  [[ $BIND_ADDR =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ ]] || die "BIND_ADDR je IPv4 adresa, npr. 0.0.0.0 ili 127.0.0.1 (sada: $BIND_ADDR)"
  [[ $CADDY_MODE == bundled || $CADDY_MODE == external ]] || die "CADDY_MODE je bundled ili external (sada: $CADDY_MODE)"
  [[ $HTTP_PORT =~ ^[0-9]{2,5}$ && $HTTPS_PORT =~ ^[0-9]{2,5}$ ]] || die "HTTP_PORT i HTTPS_PORT su brojevi"
  [[ $CADDY_IMAGE =~ ^[A-Za-z0-9./:@_-]+$ ]] || die "CADDY_IMAGE nije ispravan"
  [[ $HEALTH_TIMEOUT =~ ^[0-9]+$ ]] || die "HEALTH_TIMEOUT je broj sekundi"
  [[ $VERSION =~ ^[A-Za-z0-9._-]+$ ]] || die "VERSION nije ispravan (sada: $VERSION)"
}

# ---------------------------------------------------------------- stanje
bundled() { [[ $CADDY_MODE == bundled ]]; }
busy() { # neko slusa na tom portu (na bilo kojoj adresi)
  if has ss; then [[ -n $(ss -Hltn "sport = :$1" 2>/dev/null) ]]; else (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; fi
}
local_addr() { if [[ $BIND_ADDR == 0.0.0.0 ]]; then echo 127.0.0.1; else echo "$BIND_ADDR"; fi; }
# adresa na kojoj proxy nalazi igru: zadata, ili prva javna adresa servera
server_ip() {
  local ip=$BIND_ADDR
  [[ $ip != 0.0.0.0 ]] || ip=$(my_ips | tr -d '()' | awk '{print $1}')
  [[ -n $ip ]] || ip=$(ip -4 route get 1.1.1.1 2>/dev/null | sed -n 's/.* src \([0-9.]*\).*/\1/p' || true)
  echo "${ip:-127.0.0.1}"
}
running() { sctl is-active --quiet "$NAME.service" 2>/dev/null; }
image_id() { podman image inspect -f '{{.Id}}' "$1" 2>/dev/null || true; }
health_once() {
  if has curl; then
    curl -fsS --max-time 3 "http://$(local_addr):$PORT/health" 2>/dev/null
  else
    podman exec "$NAME-igra" wget -qO - http://127.0.0.1:8845/health 2>/dev/null
  fi
}
# Caddy radi kad odgovara na HTTP portu (preusmerava na HTTPS); sertifikat stize posebno, cim DNS proradi
caddy_ok() {
  bundled || return 0
  # igra mora da se vidi i iz Caddy kontejnera, ne samo spolja
  podman exec "$NAME-caddy" wget -qO /dev/null http://127.0.0.1:8845/health 2>/dev/null || return 1
  has curl || return 0
  [[ $(curl -s -o /dev/null -w '%{http_code}' --max-time 3 -H "Host: $DOMAIN" "http://127.0.0.1:$HTTP_PORT/") == 30? ]]
}
all_ok() { running && health_once >/dev/null && caddy_ok; }
cert_ok() { curl -sS --max-time 5 --resolve "$DOMAIN:$HTTPS_PORT:127.0.0.1" "https://$DOMAIN:$HTTPS_PORT/health" >/dev/null 2>&1; }
wait_health() {
  local end=$((SECONDS + HEALTH_TIMEOUT))
  while ((SECONDS < end)); do
    all_ok && return 0
    sleep 1
  done
  return 1
}
controllers() { ((ROOT)) && { echo memory; return; }; cat "/sys/fs/cgroup/user.slice/user-$(id -u).slice/user@$(id -u).service/cgroup.controllers" 2>/dev/null || true; }

# ---------------------------------------------------------------- server-check
bad=0
must="" warn="" collect=0 # tokom provere se skupljaju, pa se obavezno i upozorenja ispisu odvojeno
ok() { printf '  \033[32mu redu\033[0m   %s\n' "$1"; }
miss() { # obavezno: bez ovoga instalacija ne ide dalje
  must+=$(printf '  \033[31mFALI\033[0m     %s\n' "$1" && printf '             popravka: %s\n' "${@:2}")$'\n'
  bad=1
}
note() { # upozorenje: instalacija ide dalje
  local t
  t=$(printf '  \033[33mpaznja\033[0m   %s\n' "$1"; (($# < 2)) || printf '             %s\n' "${@:2}")
  if ((collect)); then warn+=$t$'\n'; else printf '%s\n' "$t"; fi
}
installer() { # komanda za instalaciju paketa na ovoj distribuciji
  if has apt-get; then echo "${SU}apt install -y $*"
  elif has dnf; then echo "${SU}dnf install -y $*"
  elif has pacman; then echo "${SU}pacman -S --needed $*"
  else echo "instaliraj paket: $*"; fi
}

check() {
  say "Preduslovi za $NAME (rezim: $MODE)"
  collect=1
  if has git; then ok "git"; else miss "git" "$(installer git)"; fi
  if has podman; then
    local v
    v=$(podman --version | grep -oE '[0-9]+\.[0-9]+' | head -1)
    if ((${v%.*} > 4 || (${v%.*} == 4 && ${v#*.} >= 5))); then ok "podman $v"; else
      miss "podman $v je prestar, treba 4.5 ili noviji (Quadlet)" \
        "noviji sistem: Ubuntu 24.04 ima podman 4.9, Debian 13 ima 5.x"
    fi
    if ((!ROOT)) && ! grep -q "^$(id -un):" /etc/subuid 2>/dev/null; then
      miss "korisnik nema opseg za rootless kontejnere (/etc/subuid)" \
        "sudo usermod --add-subuids 100000-165535 --add-subgids 100000-165535 $(id -un) && podman system migrate"
    fi
  else miss "podman" "$(installer podman)"; fi
  # pod bez ovoga ne moze da krene; na Ubuntu/Debian-u je samo preporucen uz podman, pa ume da izostane
  if has podman && ! has catatonit && ! ls /usr/lib*/podman/catatonit >/dev/null 2>&1; then
    miss "catatonit (treba podman-u za pod)" "$(installer catatonit)"
  fi
  if has curl; then ok "curl"; else note "nema curl-a, provera zdravlja ide kroz podman" "$(installer curl)"; fi

  if systemctl --user show-environment >/dev/null 2>&1; then
    ok "systemd --user"
    if [[ $(loginctl show-user "$(id -un)" -p Linger --value 2>/dev/null) == yes ]]; then ok "linger (radi i posle odjave i restarta)"; else
      note "linger nije ukljucen: bez njega igra staje kad se odjavis" \
        "server-install proba sam; ako ne uspe: ${SU}loginctl enable-linger $(id -un)"
    fi
  else
    miss "systemctl --user ne radi u ovoj prijavi" \
      "prijavi se direktno: ssh $(id -un)@server (ne preko su ili sudo)" \
      "ako i dalje ne radi: ${SU}loginctl enable-linger $(id -un), pa se prijavi ponovo"
  fi
  if [[ " $(controllers) " == *" memory "* ]]; then ok "ogranicenje memorije ($MEMORY)"; else
    note "sistem ne dozvoljava korisniku ogranicenje memorije; igra ce raditi bez njega"
  fi

  local clash=""
  # rucno pokrenut kontejner istog imena: podman ne dozvoljava da pod i kontejner dele ime
  if has podman && podman container exists "$NAME" 2>/dev/null; then
    clash=$NAME
    miss "vec postoji kontejner po imenu $NAME, pokrenut mimo ove skripte" "podman rm -f $NAME   (ako je to rucno pokrenuta igra)"
  fi
  if ! busy "$PORT"; then ok "port $PORT je slobodan"
  elif running && [[ $PORT == "$PORT_SAVED" ]]; then ok "port $PORT drzi ova igra"
  elif [[ -n $clash && $(holder) == "$clash" ]]; then : # vec receno: kad se taj kontejner ukloni, i port je slobodan
  else
    local who
    who=$(holder)
    if [[ -n $who ]]; then
      miss "port $PORT je zauzet (drzi ga kontejner $who)" "ako je to rucno pokrenuta igra: podman rm -f $who" \
        "ako nije: make server-up PORT=$(free_port || echo ...)   (Caddy blok ce dobiti isti port)"
    else miss "port $PORT je zauzet (ko ga drzi pise gore)" "make server-up PORT=$(free_port || echo ...)   (Caddy blok ce dobiti isti port)"; fi
  fi

  if bundled; then check_web; fi
  local dns
  dns=$(getent ahostsv4 "$DOMAIN" 2>/dev/null | awk '{print $1; exit}' || true)
  if [[ -z $dns ]]; then
    if bundled; then
      note "DNS: $DOMAIN jos ne postoji. Igra se postavlja i bez njega; HTTPS sertifikat stize sam posle DNS-a" "dodaj A zapis koji pokazuje na javnu adresu ovog servera$(my_ips)"
    else note "DNS: $DOMAIN jos ne postoji. Igra se postavlja i bez njega" "A zapis treba da pokazuje na masinu na kojoj je tvoj proxy"; fi
  elif ! bundled || [[ " $(all_ips | paste -sd' ') " == *" $dns "* || $dns == 127.* ]]; then ok "DNS: $DOMAIN -> $dns"; else
    note "DNS: $DOMAIN pokazuje na $dns, a to nije adresa ove masine$(my_ips)" "u redu je samo ako je server iza NAT-a"
  fi
  listening

  collect=0
  if [[ -n $warn ]]; then
    printf '\nUpozorenja (NE zaustavljaju instalaciju):\n%s' "$warn"
  fi
  if ((bad)); then
    printf '\nOBAVEZNO popraviti pre instalacije:\n%s' "$must"
    printf '\nPosle popravke ponovi: make server-up\n'
    return 1
  fi
  printf '\nSvi obavezni preduslovi su ispunjeni.\n'
}

all_ips() { # `hostname -I` ne postoji na svakoj distribuciji
  { hostname -I 2>/dev/null || ip -4 -o addr show scope global 2>/dev/null | awk '{ sub("/.*", "", $4); print $4 }'; } | tr ' ' '\n' | grep -E '^[0-9.]+$' || true
}
my_ips() {
  local ips
  ips=$(all_ips | grep -vE '^(10|127|169\.254|172\.(1[6-9]|2[0-9]|3[01])|192\.168|100\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7]))\.' | paste -sd' ' || true)
  [[ -n $ips ]] && echo " ($ips)" || true
}
# ko vec slusa na portovima koji trebaju igri; samo ispis, nista se ne gasi
listening() {
  has ss || return 0
  local out p ports="$PORT"
  bundled && ports="$HTTP_PORT $HTTPS_PORT $PORT"
  echo
  echo "Ko sada slusa na portovima ${ports// /, }:"
  for p in $ports; do
    out=$(ss -Hltnp "sport = :$p" 2>/dev/null | awk '{print $4, $6}' | sed -E 's/users:\(\("([^"]+)",pid=([0-9]+).*/\1 (pid \2)/')
    if [[ -n $out ]]; then sed 's/^/  /' <<<"$out"; else echo "  :$p  niko"; fi
  done
}
# sistemsko pravilo: od kog porta sme obican korisnik (menja se jednom, sudo)
check_low() {
  local low
  ((ROOT)) && { ok "root sme da otvori portove $HTTP_PORT i $HTTPS_PORT"; return 0; }
  low=$(cat /proc/sys/net/ipv4/ip_unprivileged_port_start 2>/dev/null || echo 1024)
  if ((HTTP_PORT < low || HTTPS_PORT < low)); then
    miss "obican korisnik ne sme da otvori portove $HTTP_PORT i $HTTPS_PORT (sistem dozvoljava od $low)" \
      "echo 'net.ipv4.ip_unprivileged_port_start=80' | sudo tee /etc/sysctl.d/90-bunar-saga.conf && sudo sysctl --system"
  else ok "dozvoljeni portovi $HTTP_PORT i $HTTPS_PORT"; fi
}
# 80 i 443 za Caddy u podu
check_web() {
  local p who x taken=0
  for p in "$HTTP_PORT" "$HTTPS_PORT"; do
    if ! busy "$p"; then ok "port $p je slobodan"
    elif running && grep -qs "hostPort: $p " "$YAML"; then ok "port $p drzi ova igra"
    else
      taken=1
      who=$(for x in caddy nginx apache2 httpd haproxy traefik; do pgrep -x "$x" >/dev/null 2>&1 && echo "$x"; done | paste -sd' ')
      miss "port $p je zauzet${who:+ (na serveru radi: $who)}" \
        "ako taj program treba da ostane: make server-up CADDY_MODE=external   (pod bez Caddy-ja, dobijas blok za njega)" \
        "ako ti taj program ne treba, ugasi ga sam (ja tudje servise ne diram), pa make server-up"
    fi
  done
  ((taken)) || check_low
  for x in ufw firewalld; do
    if systemctl is-active --quiet "$x" 2>/dev/null; then
      if [[ $x == ufw ]]; then note "firewall ufw radi: 80 i 443 moraju biti otvoreni" "${SU}ufw allow 80/tcp && ${SU}ufw allow 443"; else
        note "firewall firewalld radi: 80 i 443 moraju biti otvoreni" \
          "${SU}firewall-cmd --permanent --add-service=http --add-service=https --add-service=http3 && ${SU}firewall-cmd --reload"
      fi
    fi
  done
}

holder() { podman ps --format '{{.Names}} {{.Ports}}' 2>/dev/null | awk -v p=":$PORT->" 'index($0, p) { print $1; exit }' || true; }
free_port() {
  local p
  for p in $(seq 8846 8899); do busy "$p" || { echo "$p"; return 0; }; done
  return 1
}

# ---------------------------------------------------------------- slika i jedinica
build() {
  has podman || die "nema podman-a (make server-check)"
  say "pravim sliku $IMAGE:$VERSION (prvi put par minuta)"
  podman build -q --format docker --build-arg VERSION="$VERSION" -t "$IMAGE:$VERSION" -f Containerfile . >/dev/null ||
    die "slika nije napravljena (poruka je iznad). Stara verzija radi i dalje."
}

# env fajl (IME=vrednost) -> spisak za yaml; samo bezbedni znakovi, ostalo prekida
render_env() {
  local line k v src=$ENV_FILE
  [[ -f $src ]] || src=deploy/bunar-saga.env.example
  while IFS= read -r line || [[ -n $line ]]; do
    [[ -z ${line//[[:space:]]/} || $line == \#* ]] && continue
    k=${line%%=*} v=${line#*=}
    [[ $line == *=* && $k =~ ^[A-Z][A-Z0-9_]*$ && $v =~ ^[A-Za-z0-9._:/-]*$ ]] || die "neispravan red u $src: $line"
    [[ $k == PORT ]] && v=8845
    printf "        - { name: %s, value: '%s' }\n" "$k" "$v"
  done <"$src"
}
render_yaml() {
  local env bind="s/, hostIP: __BIND__ } #.*/, hostIP: $BIND_ADDR }/"
  # podman 4.9 (netavark): izricito hostIP 0.0.0.0 napravi pravilo samo za bas tu adresu i port ne radi; bez njega radi
  [[ $BIND_ADDR != 0.0.0.0 ]] || bind="s/, hostIP: __BIND__ } #.*/ }/"
  env=$(render_env)
  sed -e "s|__NAME__|$NAME|g" -e "s|__PORT__|$PORT|g" -e "$bind" -e "s|__MEMORY__|${MEMORY/%[mM]/Mi}|" -e "s|__CADDY_IMAGE__|$CADDY_IMAGE|" \
    -e "s|__HTTP_PORT__|$HTTP_PORT|g" -e "s|__HTTPS_PORT__|$HTTPS_PORT|g" -e "s|__CADDYFILE__|$CADDYFILE|" deploy/bunar-saga.yaml |
    { if bundled; then cat; else sed '/# caddy>/,/# <caddy/d'; fi; } |
    { [[ " $(controllers) " == *" memory "* ]] && cat || sed '/resources:/d; /limits: { memory/d'; } |
    awk -v env="$env" '$0 == "__ENV__" { print env; next } { print }'
}
render_unit() {
  local net=pasta
  # root: podrazumevana mreza podmana (netavark) prosledjuje portove u jezgru, pa je adresa igraca prava
  if ((ROOT)); then
    sed -e "s|__YAML__|$YAML|" -e '/^# pasta cuva/,/^Network=/d' deploy/bunar-saga.kube
    return
  fi
  # podman 4.x: pasta nije uvek instalirana; slirp4netns sa svojim prosledjivanjem isto cuva adresu igraca
  [[ $(podman --version | grep -oE '[0-9]+' | head -1) -lt 5 ]] && net=slirp4netns:port_handler=slirp4netns
  sed -e "s|__YAML__|$YAML|" -e "s|__NETWORK__|$net|" deploy/bunar-saga.kube
}
# sva tri fajla zajedno: da li se ista promenilo i za povratak na staro
files_now() { cat "$UNIT" "$YAML" "$CADDYFILE" 2>/dev/null || true; }
files_new() {
  render_unit
  render_yaml
  caddy_block
}
write_files() {
  mkdir -p "$QUADLET_DIR" "$CONF_DIR"
  render_unit >"$UNIT"
  render_yaml >"$YAML"
  caddy_block >"$CADDYFILE"
  # Fedora/RHEL: kontejner sme da cita samo fajlove sa ovom oznakom
  if has selinuxenabled && selinuxenabled; then chcon -t container_file_t "$CADDYFILE" 2>/dev/null || true; fi
}
save_conf() {
  mkdir -p "$CONF_DIR"
  printf '# pise make server-install; menja se ponovnim pokretanjem, npr. make server-install PORT=9000\n' >"$CONF"
  if ! bundled; then printf 'BIND_ADDR=%s\n' "$BIND_ADDR" >>"$CONF"; fi
  printf '%s=%s\n' PORT "$PORT" MEMORY "$MEMORY" DOMAIN "$DOMAIN" QUADLET_DIR "$QUADLET_DIR" \
    CADDY_MODE "$CADDY_MODE" HTTP_PORT "$HTTP_PORT" HTTPS_PORT "$HTTPS_PORT" >>"$CONF"
}
restart_unit() { sctl daemon-reload && sctl restart "$NAME.service"; }
show_log() {
  local c
  for c in igra caddy; do
    podman container exists "$NAME-$c" 2>/dev/null && { echo "--- $c"; podman logs --tail "${1:-30}" "$NAME-$c" 2>&1; }
  done
  echo "--- systemd"
  journalctl --user -u "$NAME" -n 15 -o cat --no-pager 2>&1 || true
}

# Stavi sliku $IMAGE:$VERSION i sveze fajlove u rad. Ako ne prodje proveru zdravlja, vrati prethodnu sliku i fajlove.
activate() {
  local new old tmp=""
  new=$(image_id "$IMAGE:$VERSION")
  old=$(image_id "$IMAGE:current")
  [[ -f $ENV_FILE ]] || { mkdir -p "$CONF_DIR" && cp deploy/bunar-saga.env.example "$ENV_FILE"; }
  render_env >/dev/null
  if [[ $new == "$old" && $(files_now) == "$(files_new)" ]] && all_ok; then
    save_conf
    say "vec radi ta verzija ($VERSION), nista nije menjano"
    return 0
  fi
  if bundled; then
    podman image exists "$CADDY_IMAGE" || { say "preuzimam $CADDY_IMAGE" && podman pull -q "$CADDY_IMAGE" >/dev/null; } ||
      die "Caddy slika nije preuzeta (mreza?). Stara verzija radi i dalje."
    caddy_block >"$CONF_DIR/Caddyfile.novi"
    caddy_run validate --config /c/Caddyfile.novi --adapter caddyfile >"$CONF_DIR/caddy.log" 2>&1 || {
      tail -5 "$CONF_DIR/caddy.log" >&2
      die "Caddyfile nije ispravan. Stara verzija radi i dalje."
    }
    rm -f "$CONF_DIR/Caddyfile.novi"
  fi
  if [[ -n $old && -f $UNIT ]]; then
    tmp=$(mktemp -d)
    cp "$UNIT" "$tmp/unit"
    cp "$YAML" "$tmp/yaml"
    cp "$CADDYFILE" "$tmp/caddy"
    [[ $old == "$new" ]] || podman tag "$old" "$IMAGE:previous"
  fi
  podman tag "$new" "$IMAGE:current"
  write_files
  say "pokrecem $VERSION (igra na $BIND_ADDR:$PORT$(bundled && echo ", Caddy na $HTTP_PORT i $HTTPS_PORT" || true))"
  if restart_unit && wait_health; then
    save_conf
    clean_images
    [[ -z $tmp ]] || rm -r "$tmp"
    say "radi: $VERSION, http://$(local_addr):$PORT/health -> $(health_once)"
    return 0
  fi
  echo "Nova verzija nije prosla proveru za ${HEALTH_TIMEOUT}s. Dnevnik:" >&2
  show_log 30 >&2
  if [[ -n $tmp ]]; then
    say "vracam prethodnu verziju"
    podman tag "$old" "$IMAGE:current"
    cp "$tmp/unit" "$UNIT"
    cp "$tmp/yaml" "$YAML"
    cp "$tmp/caddy" "$CADDYFILE"
    rm -r "$tmp"
    PORT=$(saved PORT) HTTP_PORT=$(saved HTTP_PORT) CADDY_MODE=$(saved CADDY_MODE)
    if bundled; then BIND_ADDR=127.0.0.1; else BIND_ADDR=$(saved BIND_ADDR); fi
    if restart_unit && wait_health; then die "nova verzija NE radi; prethodna je vracena i radi na portu $PORT"; fi
    die "ni prethodna verzija ne odgovara (make server-logs)"
  fi
  sctl stop "$NAME.service" 2>/dev/null || true
  die "prva verzija nije proradila; servis je zaustavljen, a dnevnik je iznad"
}
# caddy iz slike, bez mreze, samo za proveru fajlova u CONF_DIR
caddy_run() { podman run --rm --network=none --security-opt label=disable -v "$CONF_DIR:/c:ro" "$CADDY_IMAGE" caddy "$@"; }

# ostaju :current, :previous i oznaka te verzije; tudje slike se ne diraju
clean_images() {
  local ref cur prev id
  cur=$(image_id "$IMAGE:current")
  prev=$(image_id "$IMAGE:previous")
  while read -r ref; do
    [[ $ref == "$IMAGE:"* && $ref != *":current" && $ref != *":previous" ]] || continue
    id=$(image_id "$ref")
    [[ $id == "$cur" || $id == "$prev" ]] || podman rmi "$ref" >/dev/null 2>&1 || true
  done < <(podman images --filter "reference=$IMAGE" --format '{{.Repository}}:{{.Tag}}')
}

# ---------------------------------------------------------------- server-install / update / rollback
linger_on() { [[ $(loginctl show-user "$(id -un)" -p Linger --value 2>/dev/null) == yes ]]; }
# slika i linger; zajednicko za server-install i server-up
prepare() {
  build
  linger_on || loginctl enable-linger 2>/dev/null ||
    note "linger nije ukljucen: igra staje kad se odjavis" "pokreni: ${SU}loginctl enable-linger $(id -un)"
}
install() {
  check || die "preduslovi nisu ispunjeni"
  prepare
  activate
  echo
  echo "Igra radi na ovoj masini. Stanje: make server-status"
}

installed() { [[ -f $UNIT ]] || die "igra nije postavljena (make server-install)"; }

update() {
  installed
  local before
  before=$(git rev-parse --short HEAD)
  say "preuzimam novu verziju (git pull --ff-only)"
  git pull --ff-only || die "git pull nije uspeo: fajlovi su menjani na serveru ili nema mreze (git status). Stara verzija radi i dalje."
  echo "kod: $before -> $(git rev-parse --short HEAD)"
  unset VERSION
  exec "$root/deploy/server.sh" _apply # sveza skripta, jer je i ona mogla da se promeni
}
apply() {
  installed
  build
  activate
}

rollback() {
  installed
  local prev cur
  prev=$(image_id "$IMAGE:previous")
  cur=$(image_id "$IMAGE:current")
  [[ -n $prev ]] || die "nema prethodne verzije (nastaje tek posle prvog server-update)"
  podman tag "$prev" "$IMAGE:current"
  podman tag "$cur" "$IMAGE:previous" # ponovljen rollback vraca nazad
  say "vracam prethodnu verziju"
  if restart_unit && wait_health; then
    say "radi: $(podman image inspect -f '{{index .Config.Labels "org.opencontainers.image.version"}}' "$IMAGE:current")"
    echo "server-update ce ponovo postaviti najnoviju."
    return 0
  fi
  show_log 30 >&2
  die "prethodna verzija ne odgovara (make server-rollback vraca na onu pre ovoga)"
}

# ---------------------------------------------------------------- stanje, dnevnik, gasenje
status() {
  installed
  echo "servis:   $(sctl is-active "$NAME.service" || true)"
  echo "verzija:  $(podman image inspect -f '{{index .Config.Labels "org.opencontainers.image.version"}}' "$IMAGE:current" 2>/dev/null || echo '?')   (kod u folderu: $VERSION)"
  echo "adresa:   $BIND_ADDR:$PORT"
  echo "zdravlje: $(health_once || echo 'NE odgovara (make server-logs)')"
  local c
  for c in igra caddy; do
    podman container exists "$NAME-$c" 2>/dev/null &&
      printf '%-9s %s, memorija %s\n' "$c:" "$(podman inspect -f '{{.State.Status}}' "$NAME-$c")" \
        "$(podman stats --no-stream --format '{{.MemUsage}}' "$NAME-$c" 2>/dev/null || echo '?')"
  done
  if bundled; then
    caddy_ok || echo "caddy:    NE odgovara na portu $HTTP_PORT (make server-logs)"
    if has curl; then
      echo "HTTPS:    $(cert_ok && echo 'sertifikat je izdat' || echo 'sertifikat stize posle DNS-a (i otvorenih portova 80/443); Caddy ga uzima sam')"
    fi
  else echo "proxy:    tvoj (CADDY_MODE=external), blok: make server-caddy"; fi
  if [[ -n $(image_id "$IMAGE:previous") ]]; then echo "rollback: moguc"; else echo "rollback: jos nema prethodne verzije"; fi
  echo "rezim:    $MODE"
  echo "linger:   $(loginctl show-user "$(id -un)" -p Linger --value 2>/dev/null || echo '?')"
  if has curl; then echo "javno:    https://$DOMAIN/health -> $(curl -fsS --max-time 8 "https://$DOMAIN/health" 2>&1 | head -1 || true)"; fi
}
logs() {
  installed
  podman pod logs --names --tail 100 -f "$NAME"
}
stop() {
  installed
  sctl stop "$NAME.service"
  echo "Zaustavljeno. Ponovo: make server-restart. Posle restarta masine krece sama."
}
restart() {
  installed
  restart_unit && wait_health || { show_log 30 >&2; die "ne odgovara posle restarta"; }
  say "radi na $BIND_ADDR:$PORT"
}
uninstall() {
  [[ -f $UNIT ]] || { echo "Nije postavljena."; return 0; }
  if [[ ${DA:-} != 1 ]]; then
    local a=""
    read -r -p "Uklanjam servis i slike za $NAME (podesavanja u $CONF_DIR ostaju). Upisi 'da': " a || true
    [[ $a == da ]] || die "prekinuto, nista nije uklonjeno"
  fi
  sctl stop "$NAME.service" 2>/dev/null || true
  rm -f "$UNIT" "$YAML" "$CONF"
  sctl daemon-reload
  while read -r ref; do
    [[ $ref == "$IMAGE:"* ]] && podman rmi "$ref" >/dev/null 2>&1 || true
  done < <(podman images --filter "reference=$IMAGE" --format '{{.Repository}}:{{.Tag}}')
  echo "Uklonjeno. Okruzenje igre ostaje u $CONF_DIR/env."
  if podman volume exists "$NAME-caddy-data" 2>/dev/null; then
    echo "Ostali su i sertifikati; brisanje: podman volume rm $NAME-caddy-data $NAME-caddy-config"
  fi
}

# ---------------------------------------------------------------- server-caddy
caddy_block() { # u podu Caddy igru uvek nalazi na 127.0.0.1:8845; proxy van poda na adresi ovog servera
  local to=127.0.0.1:8845
  bundled || to=$(server_ip):$PORT
  sed -e '/^#/d' -e "s|bunar-saga\.game\.energma\.co|$DOMAIN|g" -e "s|127\.0\.0\.1:8845|$to|g" deploy/Caddyfile | sed '/./,$!d'
}
# poslednje sto server-up ispise: gde igra radi i sta ide u proxy
show_proxy() {
  printf '\n\033[1;32mIgra radi na http://%s:%s\033[0m ; Caddy blok za proksiranje (nalepi ga u Caddyfile tamo gde je tvoj proxy, pa: caddy reload):\n\n' "$(server_ip)" "$PORT"
  caddy_block
  printf '\nProvera posle toga: curl https://%s/health\n' "$DOMAIN"
  if [[ $BIND_ADDR == 0.0.0.0 ]]; then
    echo "Preporuka: u firewall-u provajdera port $PORT pusti samo sa adrese proxy-ja (zasto: deploy/README.md)."
  fi
}

# Sta korisnik jos treba sam da uradi (sudo, DNS); server-up ga ispise na kraju.
todo=()

# Caddy na ovoj masini i zadat CADDY_CONF_DIR: proveri blok i postavi ga. Sta ne sme ili ne moze, ide u `todo`.
caddy_step() {
  local file=$CONF_DIR/$NAME.caddy dir=${CADDY_CONF_DIR%/}
  has caddy || { todo+=("# na ovoj masini nema programa caddy, pa CADDY_CONF_DIR ne vazi; blok je ispisan gore"); return 0; }
  mkdir -p "$CONF_DIR"
  caddy_block >"$file"
  if ! caddy validate --adapter caddyfile --config "$file" >"$CONF_DIR/caddy.log" 2>&1; then
    tail -5 "$CONF_DIR/caddy.log" >&2
    echo "GRESKA: caddy validate kaze da blok $file nije ispravan" >&2
    return 1
  fi
  if cmp -s "$file" "$dir/$NAME.caddy" && imported "$dir"; then
    say "Caddy blok je vec postavljen ($dir/$NAME.caddy)"
    return 0
  fi
  if [[ -d $dir && -w $dir ]]; then
    caddy_install "$file" "$dir"
    return
  fi
  todo+=("${SU}mkdir -p $dir && ${SU}cp $file $dir/$NAME.caddy && ${SU}chmod 644 $dir/$NAME.caddy")
  imported "$dir" || todo+=("${SU}grep -qF 'import $dir/*.caddy' $CADDY_MAIN || echo 'import $dir/*.caddy' | ${SU}tee -a $CADDY_MAIN")
  todo+=("${SU}caddy validate --adapter caddyfile --config $CADDY_MAIN && ${SU}systemctl reload caddy")
}
imported() { grep -Eqs "^[[:space:]]*import[[:space:]]+[\"']?$1/" "$CADDY_MAIN"; }

show_todo() {
  ((${#todo[@]})) || return 0
  printf '\n\033[1;33m################ JOS TREBA DA URADIS (ovo ne mogu ja) ################\033[0m\n\n'
  printf '  %s\n' "${todo[@]}"
  printf '\n\033[1;33m######################################################################\033[0m\n'
}

caddy_cmd() {
  if bundled; then
    echo "Caddy je u istom podu kao igra i podesen je sam (make server-up); ovde nema sta da se radi."
    echo "Ova komanda je za server koji vec ima svoj Caddy: make server-up CADDY_MODE=external"
    return 0
  fi
  show_proxy
  if [[ -n $CADDY_CONF_DIR ]]; then caddy_step || exit 1; fi
  show_todo
}

# Samo kad je CADDY_CONF_DIR zadat i korisnik tu sme da pise. Neispravna celina vraca stari fajl.
# Vraca 1 kad ne moze, bez prekidanja (server-up tada samo ispise sta treba).
caddy_install() {
  local file=$1 dir=$2 dst=$2/$NAME.caddy old=""
  if ! imported "$dir"; then
    todo+=("${SU}grep -qF 'import $dir/*.caddy' $CADDY_MAIN || echo 'import $dir/*.caddy' | ${SU}tee -a $CADDY_MAIN")
  fi
  [[ -f $dst ]] && old=$(cat "$dst")
  cp "$file" "$dst"
  if [[ -r $CADDY_MAIN ]] && ! caddy validate --adapter caddyfile --config "$CADDY_MAIN" >"$CONF_DIR/caddy.log" 2>&1; then
    if [[ -n $old ]]; then printf '%s\n' "$old" >"$dst"; else rm -f "$dst"; fi
    tail -5 "$CONF_DIR/caddy.log" >&2
    echo "GRESKA: cela Caddy konfiguracija ne bi bila ispravna; $dst je vracen kako je bio" >&2
    return 1
  fi
  say "blok je kopiran u $dst"
  if ((${#todo[@]} == 0)) && [[ -r $CADDY_MAIN ]] &&
    caddy reload --adapter caddyfile --config "$CADDY_MAIN" >"$CONF_DIR/caddy.log" 2>&1; then
    say "Caddy je ucitao novu konfiguraciju"
  else
    todo+=("${SU}caddy validate --adapter caddyfile --config $CADDY_MAIN && ${SU}systemctl reload caddy")
  fi
}

# ---------------------------------------------------------------- server-up: sve odjednom
up() {
  if [[ -f $UNIT ]]; then
    local before
    before=$(git rev-parse --short HEAD)
    say "1/4 igra je vec postavljena, preuzimam novu verziju (git pull --ff-only)"
    git pull --ff-only || die "git pull nije uspeo: fajlovi su menjani na serveru ili nema mreze.
        Pogledaj: git status. Igra radi i dalje; bez preuzimanja koda: make server-install"
    echo "kod: $before -> $(git rev-parse --short HEAD)"
    unset VERSION
    exec "$root/deploy/server.sh" _up # sveza skripta
  fi
  say "1/4 nova instalacija ($VERSION)"
  up_rest
}
up_rest() {
  say "2/4 preduslovi"
  check || die "stao sam pre instalacije; nista nije menjano"
  say "3/4 igra"
  prepare
  activate
  if bundled; then
    say "4/4 HTTPS sertifikat"
    if has curl && getent hosts "$DOMAIN" >/dev/null 2>&1; then
      for _ in $(seq 20); do cert_ok && break || sleep 2; done
    fi
    if cert_ok; then say "sertifikat je izdat"; else
      todo+=("# Sertifikat stize posle DNS-a: dodaj A zapis za $DOMAIN na javnu adresu ovog servera$(my_ips) i otvori portove 80 i 443. Caddy ga uzima sam, ne treba nista ponavljati.")
    fi
  else
    say "4/4 proxy: tvoj (blok je na kraju)"
    if [[ -n $CADDY_CONF_DIR ]]; then caddy_step || todo+=("# Caddy blok nije postavljen; posle popravke: make server-caddy"); fi
  fi
  linger_on || todo+=("${SU}loginctl enable-linger $(id -un)")
  echo
  say "Sazetak"
  status
  echo "dnevnik:  make server-logs   (journalctl --user -u $NAME)"
  echo "ponovo:   make server-up     (preuzme novu verziju; ako ne radi, vrati staru)"
  show_todo
  bundled || show_proxy
}

main() {
  validate
  case ${1:-} in
    check) check || exit 1 ;; # kao i u server-up: jedna neuspela provera ne sme da prekine ostale
    up) up ;;
    _up) up_rest ;;
    install) install ;;
    update) update ;;
    _apply) apply ;;
    rollback) rollback ;;
    status) status ;;
    logs) logs ;;
    stop) stop ;;
    restart) restart ;;
    caddy) caddy_cmd ;;
    uninstall) uninstall ;;
    *) die "nepoznata komanda '${1:-}' (vidi: make help)" ;;
  esac
}
main "$@"
exit $?

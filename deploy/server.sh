#!/usr/bin/env bash
# Bunar Saga na serveru: sve se radi NA toj masini, bez SSH-a i bez sudo (rootless podman + Quadlet).
# Zovu ga ciljevi `make server-*`; svaka komanda sme da se ponovi. Uputstvo: deploy/README.md
#
# Podesavanja (make server-up PORT=9000 ...) se pamte u ~/.config/bunar-saga/server.conf, pa ih server-update i
# ostale komande znaju bez ponavljanja. Redosled: komanda, pa zapamceno, pa podrazumevano.
set -euo pipefail

root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
cd "$root"

# drugo ime = jos jedna, potpuno odvojena igra na istoj masini (proba): make server-up SERVICE=bunar-proba PORT=8099
NAME=${SERVICE:-bunar-saga}
CONF_DIR=${CONF_DIR:-${XDG_CONFIG_HOME:-$HOME/.config}/$NAME}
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
CADDY_CONF_DIR=${CADDY_CONF_DIR:-}           # npr. /etc/caddy/conf.d; prazno = samo ispisi komande
CADDY_MAIN=${CADDY_MAIN:-/etc/caddy/Caddyfile}
IMAGE=localhost/$NAME
UNIT=$QUADLET_DIR/$NAME.container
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
  [[ $HEALTH_TIMEOUT =~ ^[0-9]+$ ]] || die "HEALTH_TIMEOUT je broj sekundi"
  [[ $VERSION =~ ^[A-Za-z0-9._-]+$ ]] || die "VERSION nije ispravan (sada: $VERSION)"
}

# ---------------------------------------------------------------- stanje
busy() { (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; } # neko slusa na tom portu
running() { systemctl --user is-active --quiet "$NAME.service" 2>/dev/null; }
image_id() { podman image inspect -f '{{.Id}}' "$1" 2>/dev/null || true; }
health_once() {
  if has curl; then
    curl -fsS --max-time 3 "http://127.0.0.1:$PORT/health" 2>/dev/null
  else
    podman healthcheck run "$NAME" >/dev/null 2>&1
  fi
}
wait_health() {
  local end=$((SECONDS + HEALTH_TIMEOUT))
  while ((SECONDS < end)); do
    running && health_once >/dev/null && return 0
    sleep 1
  done
  return 1
}
controllers() { cat "/sys/fs/cgroup/user.slice/user-$(id -u).slice/user@$(id -u).service/cgroup.controllers" 2>/dev/null || true; }

# ---------------------------------------------------------------- server-check
bad=0
ok() { printf '  \033[32mu redu\033[0m   %s\n' "$1"; }
miss() {
  printf '  \033[31mFALI\033[0m     %s\n' "$1"
  printf '             popravka: %s\n' "${@:2}"
  bad=1
}
note() {
  printf '  \033[33mpaznja\033[0m   %s\n' "$1"
  (($# > 1)) && printf '             %s\n' "${@:2}" || true
}
installer() { # komanda za instalaciju paketa na ovoj distribuciji
  if has apt-get; then echo "sudo apt install -y $*"
  elif has dnf; then echo "sudo dnf install -y $*"
  elif has pacman; then echo "sudo pacman -S --needed $*"
  else echo "instaliraj paket: $*"; fi
}

check() {
  say "Preduslovi za $NAME (korisnik $(id -un))"
  if (($(id -u) == 0)); then
    miss "ne pokreci kao root: igra radi kao obican korisnik" "prijavi se kao drugi korisnik (ssh korisnik@server)"
  fi
  if has git; then ok "git"; else miss "git" "$(installer git)"; fi
  if has podman; then
    local v
    v=$(podman --version | grep -oE '[0-9]+\.[0-9]+' | head -1)
    if ((${v%.*} > 4 || (${v%.*} == 4 && ${v#*.} >= 4))); then ok "podman $v"; else
      miss "podman $v je prestar, treba 4.4 ili noviji (Quadlet)" "noviji podman iz repozitorijuma distribucije"
    fi
    if ! grep -q "^$(id -un):" /etc/subuid 2>/dev/null; then
      miss "korisnik nema opseg za rootless kontejnere (/etc/subuid)" \
        "sudo usermod --add-subuids 100000-165535 --add-subgids 100000-165535 $(id -un) && podman system migrate"
    fi
  else miss "podman" "$(installer podman)"; fi
  if has curl; then ok "curl"; else note "nema curl-a, provera zdravlja ide kroz podman" "$(installer curl)"; fi

  if systemctl --user show-environment >/dev/null 2>&1; then
    ok "systemd --user"
    if [[ $(loginctl show-user "$(id -un)" -p Linger --value 2>/dev/null) == yes ]]; then ok "linger (radi i posle odjave i restarta)"; else
      note "linger nije ukljucen: bez njega igra staje kad se odjavis" \
        "server-install proba sam; ako ne uspe: sudo loginctl enable-linger $(id -un)"
    fi
  else
    miss "systemctl --user ne radi u ovoj prijavi" \
      "prijavi se direktno: ssh $(id -un)@server (ne preko su ili sudo)" \
      "ako i dalje ne radi: sudo loginctl enable-linger $(id -un), pa se prijavi ponovo"
  fi
  if [[ " $(controllers) " == *" memory "* ]]; then ok "ogranicenje memorije ($MEMORY)"; else
    note "sistem ne dozvoljava korisniku ogranicenje memorije; igra ce raditi bez njega"
  fi

  if ! busy "$PORT"; then ok "port $PORT je slobodan"
  elif running && [[ $PORT == "$PORT_SAVED" ]]; then ok "port $PORT drzi ova igra"
  else
    miss "port $PORT je zauzet (ko ga drzi: ss -ltnp | grep $PORT)" \
      "oslobodi ga, ili izaberi drugi: make server-up PORT=$(free_port || echo ...)   (Caddy blok ce dobiti isti port)"
  fi

  if has caddy; then
    ok "caddy $(caddy version 2>/dev/null | cut -d' ' -f1)"
    systemctl is-active --quiet caddy 2>/dev/null || note "servis caddy ne radi" "sudo systemctl enable --now caddy"
  else note "caddy nije na ovoj masini; bez njega nema HTTPS-a na $DOMAIN" "$(installer caddy)"; fi
  if getent hosts "$DOMAIN" >/dev/null 2>&1; then ok "DNS: $DOMAIN -> $(getent hosts "$DOMAIN" | awk '{print $1; exit}')"; else
    note "DNS: $DOMAIN jos ne postoji" "dodaj A zapis koji pokazuje na javnu adresu ovog servera"
  fi

  echo
  if ((bad)); then
    echo "Popravi stavke oznacene sa FALI, pa ponovi: make server-check"
    return 1
  fi
  echo "Svi preduslovi su ispunjeni."
}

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

render_unit() {
  local limits="" c
  c=" $(controllers) "
  [[ $c == *" memory "* ]] && limits="--memory=$MEMORY"
  [[ $c == *" pids "* ]] && limits="$limits --pids-limit=100"
  limits=${limits# }
  [[ -n $limits ]] && limits="PodmanArgs=$limits" || limits="# bez ogranicenja: sistem ih ne dozvoljava ovom korisniku"
  sed -e "s|__NAME__|$NAME|g" -e "s|__PORT__|$PORT|g" -e "s|__ENV_FILE__|$ENV_FILE|g" -e "s|__LIMITS__|$limits|" \
    deploy/bunar-saga.container
}
save_conf() {
  mkdir -p "$CONF_DIR"
  printf '# pise make server-install; menja se ponovnim pokretanjem, npr. make server-install PORT=9000\n' >"$CONF"
  printf '%s=%s\n' PORT "$PORT" MEMORY "$MEMORY" DOMAIN "$DOMAIN" QUADLET_DIR "$QUADLET_DIR" >>"$CONF"
}
restart_unit() { systemctl --user daemon-reload && systemctl --user restart "$NAME.service"; }
show_log() { journalctl --user -u "$NAME.service" -n "${1:-30}" --no-pager 2>/dev/null || podman logs --tail "${1:-30}" "$NAME" 2>&1 || true; }

# Stavi sliku $IMAGE:$VERSION i svezu jedinicu u rad. Ako ne prodje proveru zdravlja, vrati prethodnu sliku i jedinicu.
activate() {
  local new old_unit="" old=""
  new=$(image_id "$IMAGE:$VERSION")
  old=$(image_id "$IMAGE:current")
  [[ -f $UNIT ]] && old_unit=$(cat "$UNIT")
  if [[ $new == "$old" && $old_unit == "$(render_unit)" ]] && running && health_once >/dev/null; then
    save_conf
    say "vec radi ta verzija ($VERSION), nista nije menjano"
    return 0
  fi
  mkdir -p "$QUADLET_DIR" "$CONF_DIR"
  [[ -f $ENV_FILE ]] || cp deploy/bunar-saga.env.example "$ENV_FILE"
  if [[ -n $old && $old != "$new" ]]; then podman tag "$old" "$IMAGE:previous"; fi
  podman tag "$new" "$IMAGE:current"
  render_unit >"$UNIT"
  say "pokrecem $VERSION na 127.0.0.1:$PORT"
  if restart_unit && wait_health; then
    save_conf
    clean_images
    say "radi: $VERSION, http://127.0.0.1:$PORT/health -> $(health_once)"
    return 0
  fi
  echo "Nova verzija nije prosla proveru zdravlja za ${HEALTH_TIMEOUT}s. Poslednji redovi dnevnika:" >&2
  show_log 30 >&2
  if [[ -n $old && -n $old_unit ]]; then
    say "vracam prethodnu verziju"
    podman tag "$old" "$IMAGE:current"
    printf '%s\n' "$old_unit" >"$UNIT"
    PORT=$(sed -n 's/^PublishPort=127\.0\.0\.1:\([0-9]*\):.*/\1/p' "$UNIT")
    if restart_unit && wait_health; then die "nova verzija NE radi; prethodna je vracena i radi na portu $PORT"; fi
    die "ni prethodna verzija ne odgovara (make server-logs)"
  fi
  systemctl --user stop "$NAME.service" 2>/dev/null || true
  die "prva verzija nije proradila; servis je zaustavljen, a dnevnik je iznad"
}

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
    note "linger nije ukljucen: igra staje kad se odjavis" "pokreni: sudo loginctl enable-linger $(id -un)"
}
install() {
  check || die "preduslovi nisu ispunjeni"
  prepare
  activate
  echo
  echo "Igra radi na ovoj masini. Sledece, za https://$DOMAIN: make server-caddy"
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
  echo "servis:   $(systemctl --user is-active "$NAME.service" || true)"
  echo "verzija:  $(podman image inspect -f '{{index .Config.Labels "org.opencontainers.image.version"}}' "$IMAGE:current" 2>/dev/null || echo '?')   (kod u folderu: $VERSION)"
  echo "port:     127.0.0.1:$PORT"
  echo "zdravlje: $(health_once || echo 'NE odgovara (make server-logs)')"
  running && echo "memorija: $(podman stats --no-stream --format '{{.MemUsage}}' "$NAME" 2>/dev/null || echo '?')"
  if [[ -n $(image_id "$IMAGE:previous") ]]; then echo "rollback: moguc"; else echo "rollback: jos nema prethodne verzije"; fi
  echo "linger:   $(loginctl show-user "$(id -un)" -p Linger --value 2>/dev/null || echo '?')"
  if has curl; then echo "javno:    https://$DOMAIN/health -> $(curl -fsS --max-time 8 "https://$DOMAIN/health" 2>&1 || true)"; fi
}
logs() {
  installed
  journalctl --user -u "$NAME.service" -n 100 -f 2>/dev/null || podman logs --tail 100 -f "$NAME"
}
stop() {
  installed
  systemctl --user stop "$NAME.service"
  echo "Igra je zaustavljena. Ponovo: make server-restart. Posle restarta masine krece sama."
}
restart() {
  installed
  restart_unit && wait_health || { show_log 30 >&2; die "ne odgovara posle restarta"; }
  say "radi na 127.0.0.1:$PORT"
}
uninstall() {
  [[ -f $UNIT ]] || { echo "Nije postavljena."; return 0; }
  if [[ ${DA:-} != 1 ]]; then
    local a=""
    read -r -p "Uklanjam servis i slike za $NAME (podesavanja u $CONF_DIR ostaju). Upisi 'da': " a || true
    [[ $a == da ]] || die "prekinuto, nista nije uklonjeno"
  fi
  systemctl --user stop "$NAME.service" 2>/dev/null || true
  rm -f "$UNIT"
  systemctl --user daemon-reload
  while read -r ref; do
    [[ $ref == "$IMAGE:"* ]] && podman rmi "$ref" >/dev/null 2>&1 || true
  done < <(podman images --filter "reference=$IMAGE" --format '{{.Repository}}:{{.Tag}}')
  echo "Uklonjeno. Caddy blok, ako je postavljen, ukloni posebno."
}

# ---------------------------------------------------------------- server-caddy
caddy_block() { sed -e "s|bunar-saga\.game\.energma\.co|$DOMAIN|g" -e "s|127\.0\.0\.1:8845|127.0.0.1:$PORT|g" deploy/Caddyfile; }

# Sta korisnik jos treba sam da uradi (sudo, DNS); server-up ga ispise na kraju.
todo=()

# Napravi i proveri blok. Ako je dozvoljeno, postavi ga; inace dopuni `todo` tacnim komandama. Nikad ne trazi lozinku.
caddy_step() {
  local file=$CONF_DIR/$NAME.caddy dir=${CADDY_CONF_DIR:-/etc/caddy/conf.d}
  dir=${dir%/}
  mkdir -p "$CONF_DIR"
  caddy_block >"$file"
  if has caddy; then
    if ! caddy validate --adapter caddyfile --config "$file" >"$CONF_DIR/caddy.log" 2>&1; then
      tail -5 "$CONF_DIR/caddy.log" >&2
      echo "GRESKA: caddy validate kaze da blok $file nije ispravan" >&2
      return 1
    fi
    say "caddy validate: blok za $DOMAIN je ispravan"
  else
    note "caddy nije na ovoj masini, blok nije proveren"
    todo+=("$(installer caddy)")
  fi
  if cmp -s "$file" "$dir/$NAME.caddy" && imported "$dir"; then
    say "Caddy blok je vec postavljen ($dir/$NAME.caddy)"
    return 0
  fi
  if [[ -n $CADDY_CONF_DIR ]] && has caddy; then
    if [[ -d $dir && -w $dir ]]; then
      caddy_install "$file" "$dir"
      return
    fi
    note "nemas pravo pisanja u $dir (ili folder ne postoji)"
  fi
  todo+=(
    "sudo mkdir -p $dir && sudo cp $file $dir/$NAME.caddy && sudo chmod 644 $dir/$NAME.caddy"
  )
  imported "$dir" || todo+=("echo 'import $dir/*.caddy' | sudo tee -a $CADDY_MAIN")
  todo+=("sudo caddy validate --adapter caddyfile --config $CADDY_MAIN && sudo systemctl enable --now caddy && sudo systemctl reload caddy")
}
imported() { grep -Eqs "^[[:space:]]*import[[:space:]]+[\"']?$1/" "$CADDY_MAIN"; }

show_todo() {
  ((${#todo[@]})) || return 0
  printf '\n\033[1;33m############ JOS TREBA DA POKRENES (menja sistem, zato ne radim ja) ############\033[0m\n\n'
  printf '  %s\n' "${todo[@]}"
  printf '\n\033[1;33m################################################################################\033[0m\n'
  echo "Provera posle toga: curl https://$DOMAIN/health"
}

caddy_cmd() {
  say "Caddy blok za $DOMAIN -> 127.0.0.1:$PORT"
  caddy_block
  echo
  caddy_step || exit 1
  cat <<TXT

Gde se dodaje (jedno od ta dva, ne oba):
  A) poseban fajl: ${CADDY_CONF_DIR:-/etc/caddy/conf.d}/$NAME.caddy, uz red "import ${CADDY_CONF_DIR:-/etc/caddy/conf.d}/*.caddy" u $CADDY_MAIN
  B) ceo blok odozgo nalepi na kraj fajla $CADDY_MAIN
Za B na kraju i dalje vazi provera i reload. Komande za A:
TXT
  ((${#todo[@]})) && show_todo || echo "  nista, vec je postavljeno"
}

# Samo kad je CADDY_CONF_DIR zadat i korisnik tu sme da pise. Neispravna celina vraca stari fajl.
# Vraca 1 kad ne moze, bez prekidanja (server-up tada samo ispise sta treba).
caddy_install() {
  local file=$1 dir=$2 dst=$2/$NAME.caddy old=""
  if ! imported "$dir"; then
    todo+=("echo 'import $dir/*.caddy' | sudo tee -a $CADDY_MAIN")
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
    todo+=("sudo caddy validate --adapter caddyfile --config $CADDY_MAIN && sudo systemctl enable --now caddy && sudo systemctl reload caddy")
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
  check || die "stao sam na preduslovima. Pokreni popravke iznad, pa ponovo: make server-up"
  say "3/4 igra"
  prepare
  activate
  say "4/4 Caddy (HTTPS)"
  caddy_step || todo+=("# Caddy blok nije postavljen; posle popravke: make server-caddy")
  getent hosts "$DOMAIN" >/dev/null 2>&1 || todo+=("# DNS: dodaj A zapis za $DOMAIN na javnu adresu ovog servera")
  linger_on || todo+=("sudo loginctl enable-linger $(id -un)")
  echo
  say "Sazetak"
  status
  echo "dnevnik:  make server-logs   (journalctl --user -u $NAME -f)"
  echo "ponovo:   make server-up     (preuzme novu verziju; ako ne radi, vrati staru)"
  show_todo
}

main() {
  validate
  case ${1:-} in
    check) check ;;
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

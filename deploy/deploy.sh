#!/usr/bin/env bash
# Bunar Saga: slika, lokalna proba i postavljanje na server (rootless podman + Quadlet). Zovu ga ciljevi Makefile-a.
#   deploy/deploy.sh build | run | run-stop | run-logs | deploy | rollback | logs | remote-status
# Podesavanja: okruzenje ili deploy/.env (uzor deploy/.env.example). deploy i rollback uvek prvo pitaju (DA=1 preskace).
set -euo pipefail

here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
root=$(cd "$here/.." && pwd)
# vrednost iz okruzenja (make deploy DEPLOY_PORT=...) je jaca od fajla
if [[ -f $here/.env ]]; then
  while IFS='=' read -r k v; do
    [[ $k =~ ^DEPLOY_[A-Z_]+$ && -z ${!k:-} ]] && export "$k=$v"
  done < <(grep -E '^DEPLOY_[A-Z_]+=' "$here/.env")
fi

NAME=bunar-saga
IMAGE=localhost/$NAME
VERSION=${VERSION:-$(git -C "$root" describe --tags --always --dirty 2>/dev/null || date +%Y%m%d%H%M)}
RUN_PORT=${RUN_PORT:-5578}
HEALTH_TIMEOUT=${HEALTH_TIMEOUT:-60}
[[ $HEALTH_TIMEOUT =~ ^[0-9]+$ && $VERSION =~ ^[A-Za-z0-9._-]+$ ]] || { echo "HEALTH_TIMEOUT ili VERSION nije ispravan" >&2; exit 1; }

say() { printf '\033[1m==> %s\033[0m\n' "$*"; }
die() {
  printf '\033[31mGRESKA: %s\033[0m\n' "$*" >&2
  exit 1
}
need() { command -v "$1" >/dev/null || die "nedostaje program: $1"; }
port_ok() { [[ $1 =~ ^[0-9]+$ ]] && (($1 >= 1024 && $1 <= 65535)); }

build() {
  need podman
  say "pravim $IMAGE:$VERSION"
  podman build --format docker --build-arg VERSION="$VERSION" -t "$IMAGE:$VERSION" -f "$root/Containerfile" "$root"
  podman image inspect "$IMAGE:$VERSION" --format 'velicina: {{.Size}} bajtova'
}

# --- proba na ovoj masini, u kontejneru sa istim ogranicenjima kao na serveru
run_local() {
  port_ok "$RUN_PORT" || die "RUN_PORT mora biti 1024-65535 (sada: $RUN_PORT)"
  podman image exists "$IMAGE:$VERSION" || build
  podman container exists "$NAME-proba" && die "proba vec radi (make run-stop)"
  podman run -d --name "$NAME-proba" -p "127.0.0.1:$RUN_PORT:8080" -e TRUST_PROXY=0 \
    --read-only --cap-drop=all --security-opt=no-new-privileges --memory=256m --pids-limit=100 \
    "$IMAGE:$VERSION" >/dev/null
  for _ in $(seq 20); do
    if curl -fsS --max-time 2 "http://127.0.0.1:$RUN_PORT/health"; then
      echo
      say "radi na http://127.0.0.1:$RUN_PORT/ (gasi se sa: make run-stop)"
      return
    fi
    sleep 0.5
  done
  podman logs --tail 30 "$NAME-proba" >&2
  podman rm -f "$NAME-proba" >/dev/null
  die "kontejner ne odgovara"
}
run_stop() {
  podman container exists "$NAME-proba" || { echo "Proba ne radi."; return; }
  podman stop -t 15 "$NAME-proba" >/dev/null && podman rm "$NAME-proba" >/dev/null
  echo "Proba ugasena."
}

# --- server
target() {
  : "${DEPLOY_HOST:?upisi DEPLOY_HOST u deploy/.env}"
  DEPLOY_USER=${DEPLOY_USER:-$USER}
  # vrednosti idu u udaljene komande: samo bezbedni znakovi
  [[ $DEPLOY_HOST =~ ^[A-Za-z0-9._-]+$ && $DEPLOY_USER =~ ^[A-Za-z0-9._-]+$ ]] || die "DEPLOY_HOST ili DEPLOY_USER nije ispravan"
  ssh_opts=(-o BatchMode=yes)
  if [[ -n ${DEPLOY_SSH_PORT:-} ]]; then
    port_ok "$DEPLOY_SSH_PORT" || [[ $DEPLOY_SSH_PORT == 22 ]] || die "DEPLOY_SSH_PORT nije ispravan"
    ssh_opts+=(-p "$DEPLOY_SSH_PORT")
  fi
}
remote() { ssh "${ssh_opts[@]}" "$DEPLOY_USER@$DEPLOY_HOST" "$@"; }
confirm() {
  [[ ${DA:-} == 1 ]] && return
  local a
  read -r -p "$1 Upisi 'da' za nastavak: " a || true
  [[ $a == da ]] || die "prekinuto, nista nije uradjeno"
}

# Zajednicki deo na serveru: oznake slika, start i cekanje zdravlja. Parametri dolaze kao argumenti.
remote_lib='
set -euo pipefail
name=$1 timeout=$2 image=localhost/$1
healthy() {
  local end=$((SECONDS + timeout))
  while ((SECONDS < end)); do
    podman healthcheck run "$name" >/dev/null 2>&1 && return 0
    sleep 2
  done
  return 1
}
restart() { systemctl --user restart "$name.service"; }
'

deploy() {
  target
  need ssh
  : "${DEPLOY_PORT:?upisi DEPLOY_PORT u deploy/.env}"
  port_ok "$DEPLOY_PORT" || die "DEPLOY_PORT mora biti 1024-65535 (sada: $DEPLOY_PORT)"
  confirm "Postavljam $VERSION na $DEPLOY_USER@$DEPLOY_HOST (127.0.0.1:$DEPLOY_PORT). Partije u toku ce se prekinuti."
  build
  say "prenosim sliku"
  podman save --format docker-archive "$IMAGE:$VERSION" | gzip -1 | remote 'gunzip | podman load'
  say "prenosim jedinicu i okruzenje"
  sed "s/__DEPLOY_PORT__/$DEPLOY_PORT/" "$here/$NAME.container" |
    remote "mkdir -p ~/.config/containers/systemd ~/.config/$NAME && cat > ~/.config/containers/systemd/$NAME.container"
  remote "test -f ~/.config/$NAME/env || cat > ~/.config/$NAME/env" <"$here/$NAME.env.example"
  say "menjam verziju (ako nije zdrava za ${HEALTH_TIMEOUT}s, vraca se prethodna)"
  remote bash -s -- "$NAME" "$HEALTH_TIMEOUT" "$VERSION" <<REMOTE
$remote_lib
version=\$3
had=0
if podman image exists "\$image:current"; then
  had=1
  # ponovljen deploy iste slike ne sme da pregazi pravu prethodnu verziju
  if [[ \$(podman image inspect -f '{{.Id}}' "\$image:current") != \$(podman image inspect -f '{{.Id}}' "\$image:\$version") ]]; then
    podman tag "\$image:current" "\$image:previous"
  fi
fi
podman tag "\$image:\$version" "\$image:current"
systemctl --user daemon-reload
restart || true
if healthy; then
  echo "zdravo: \$version"
  loginctl enable-linger "\$USER" 2>/dev/null || echo "Napomena: ukljuci 'loginctl enable-linger', inace igra staje kad se odjavis."
  exit 0
fi
echo "NIJE zdravo, poslednji redovi dnevnika:" >&2
journalctl --user -u "\$name" -n 40 --no-pager >&2 || true
if [[ \$had == 1 ]] && podman image exists "\$image:previous"; then
  echo "vracam prethodnu verziju" >&2
  podman tag "\$image:previous" "\$image:current"
  restart || true
  healthy && echo "prethodna verzija radi" >&2 || echo "ni prethodna ne odgovara" >&2
fi
exit 1
REMOTE
  if [[ -n ${DEPLOY_DOMAIN:-} ]]; then
    say "proveravam https://$DEPLOY_DOMAIN/health"
    curl -fsS --max-time 10 "https://$DEPLOY_DOMAIN/health" || echo "Kontejner radi, ali domen jos ne odgovara (DNS ili Caddy)."
    echo
  fi
}

rollback() {
  target
  confirm "Vracam prethodnu verziju na $DEPLOY_USER@$DEPLOY_HOST. Partije u toku ce se prekinuti."
  remote bash -s -- "$NAME" "$HEALTH_TIMEOUT" <<REMOTE
$remote_lib
podman image exists "\$image:previous" || { echo "nema prethodne verzije" >&2; exit 1; }
old=\$(podman image inspect -f '{{.Id}}' "\$image:current")
podman tag "\$image:previous" "\$image:current"
podman tag "\$old" "\$image:previous" # ponovljen rollback vraca nazad
restart || true
healthy && echo "vraceno, radi" || { echo "vracena verzija ne odgovara" >&2; exit 1; }
REMOTE
}

case ${1:-} in
  build) build ;;
  run) run_local ;;
  run-stop) run_stop ;;
  run-logs) podman logs -f --tail 100 "$NAME-proba" ;;
  deploy) deploy ;;
  rollback) rollback ;;
  logs) target && remote "journalctl --user -u $NAME -n 100 -f" ;;
  remote-status) target && remote "systemctl --user --no-pager status $NAME; podman images $IMAGE" ;;
  *) die "nepoznata komanda '${1:-}' (vidi: make help)" ;;
esac

# Bunar Saga: komande za rad kod kuce i za server. `make` bez cilja ispisuje spisak.
# Promenljive se menjaju u komandi: make start PORT=8080, make sim N=8 T=3

PORT     ?= 5577
N        ?= 4
T        ?= 1
MOD      ?= opsada
SEME     ?= 7
SEKUNDI  ?= 120
TELEFONA ?= 3
NICE     := nice -n 15
SHELL    := bash

# PORT vazi i za make start (5577) i za server-* (8845), pa se server-* prosledjuje samo ako si ga ti zadao
SERVER   := $(if $(filter command environment,$(origin PORT)),PORT='$(PORT)',env -u PORT) deploy/server.sh
export SERVICE MEMORY DOMAIN CADDY_CONF_DIR CADDY_MAIN QUADLET_DIR CONF_DIR HEALTH_TIMEOUT

.DEFAULT_GOAL := help
.PHONY: help start dev stop status test check lint format smoke soak sim shots clean-chrome \
        server-up install server-check server-install server-caddy server-update server-rollback server-status server-logs \
        server-restart server-stop server-uninstall

help: ## Prikazi ove komande
	@echo "Bunar Saga - upotreba: make <komanda> [PORT=5577 ...]"
	@echo
	@grep -hE '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "} {printf "  \033[1m%-16s\033[0m %s\n", $$1, $$2}'

# --- igra na ovom racunaru
start: ## Pokreni server igre (PORT=5577)
	@PORT=$(PORT) node tools/server-ctl.cjs free && PORT=$(PORT) exec node server.cjs

dev: ## Isto, uz adrese za racunar i telefon i QR kod u terminalu
	@PORT=$(PORT) node tools/server-ctl.cjs free && PORT=$(PORT) node tools/server-ctl.cjs info && PORT=$(PORT) exec node server.cjs

stop: ## Ugasi server igre na tom portu (samo njega, nijedan drugi program)
	@PORT=$(PORT) node tools/server-ctl.cjs stop

status: ## Grana, nesacuvane izmene, poslednji commiti i da li server radi
	@echo "Grana: $$(git branch --show-current)"
	@echo "Nesacuvane izmene: $$(git status --porcelain | wc -l)"
	@git status --short | head -20
	@echo "Poslednji commiti:"
	@git log --oneline -5 | sed 's/^/  /'
	@PORT=$(PORT) node tools/server-ctl.cjs status

# --- provere
test: ## Testovi (node:test)
	@$(NICE) npm test --silent

check: ## Sve pre commita: lint, format, testovi i merenje brzine
	@$(NICE) npm run --silent check

lint: ## ESLint
	@npm run --silent lint

format: ## Sredi format svih fajlova (prettier)
	@npm run --silent format

smoke: ## Dim-test u headless Chrome-u: veliki ekran + telefon (ne dok neko igra)
	@$(NICE) npm run --silent smoke:siege

soak: ## Proba izdrzljivosti veze (TELEFONA=3 SEKUNDI=120)
	@$(NICE) node tools/conn-soak.cjs --phones=$(TELEFONA) --seconds=$(SEKUNDI)

sim: ## Partija botova bez ekrana: N igraca, T tezina, MOD=opsada|td, SEME=7
	@$(NICE) node tools/bot-balance.mjs --mode=$(MOD) --players=$(N) --levels=$(T) --seeds=$(SEME)

shots: ## Slike ekrana u docs/img (headless Chrome opterecuje masinu: ne dok neko igra)
	@echo "Pravi slike u headless Chrome-u nekoliko minuta i jako opterecuje racunar. Ne pokreci dok neko igra."
	@read -r -p "Upisi 'da' za nastavak: " a && [ "$$a" = da ] || { echo "Prekinuto."; exit 1; }
	@$(NICE) node tools/phone-shots.cjs && $(NICE) node tools/world-check.cjs && $(NICE) node tools/lobby-shot.cjs && $(NICE) node tools/talent-check.cjs

clean-chrome: ## Ispisi testne profile /tmp/tda-* i pitaj pre brisanja
	@node tools/clean-chrome.cjs

# --- postavljanje: sve se pokrece NA serveru, u kloniranom repou (deploy/README.md)
server-up: ## SERVER, JEDNA KOMANDA: proveri, postavi ili azuriraj, pripremi Caddy i ispisi sta jos treba
	@$(SERVER) up

install: server-up  ## Isto sto i server-up

server-check: ## Server: sta fali i kojom komandom se popravlja
	@$(SERVER) check

server-install: ## Server: napravi sliku, postavi servis i sacekaj da proradi (PORT=8845 MEMORY=256m)
	@$(SERVER) install

server-caddy: ## Server: ispisi i proveri Caddy blok za domen (CADDY_CONF_DIR=... ga i postavi)
	@$(SERVER) caddy

server-update: ## Server: git pull, nova slika, restart; sam vraca staru verziju ako nova ne radi
	@$(SERVER) update

server-rollback: ## Server: vrati prethodnu verziju
	@$(SERVER) rollback

server-status: ## Server: da li radi, verzija, port, memorija, javna adresa
	@$(SERVER) status

server-logs: ## Server: prati dnevnik igre
	@$(SERVER) logs

server-restart: ## Server: restartuj igru
	@$(SERVER) restart

server-stop: ## Server: zaustavi igru
	@$(SERVER) stop

server-uninstall: ## Server: ukloni servis i slike (pita pre toga)
	@$(SERVER) uninstall

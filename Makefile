# Bunar Saga: komande za rad i postavljanje. `make` bez cilja ispisuje spisak.
# Promenljive se menjaju u komandi: make start PORT=8080, make sim N=8 T=3

PORT     ?= 5577
N        ?= 4
T        ?= 1
MOD      ?= opsada
SEME     ?= 7
SEKUNDI  ?= 120
TELEFONA ?= 3
RUN_PORT ?= 5578
NICE     := nice -n 15
DEPLOY   := deploy/deploy.sh

export RUN_PORT
SHELL := bash

.DEFAULT_GOAL := help
.PHONY: help start dev stop status test check lint format smoke soak sim shots clean-chrome \
        build run run-stop run-logs deploy rollback logs deploy-status

help: ## Prikazi ove komande
	@echo "Bunar Saga - upotreba: make <komanda> [PORT=5577 ...]"
	@echo
	@grep -hE '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "} {printf "  \033[1m%-14s\033[0m %s\n", $$1, $$2}'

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

# --- slika i postavljanje (deploy/README.md)
build: ## Napravi produkcijsku sliku (podman)
	@$(DEPLOY) build

run: ## Probaj sliku na ovom racunaru (RUN_PORT=5578, samo localhost)
	@$(DEPLOY) run

run-stop: ## Ugasi probni kontejner
	@$(DEPLOY) run-stop

run-logs: ## Dnevnik probnog kontejnera
	@$(DEPLOY) run-logs

deploy: ## Postavi na server iz deploy/.env (pita pre pocetka; sam vraca staru verziju ako nova ne radi)
	@$(DEPLOY) deploy

rollback: ## Vrati prethodnu verziju na serveru (pita pre pocetka)
	@$(DEPLOY) rollback

logs: ## Prati dnevnik igre na serveru
	@$(DEPLOY) logs

deploy-status: ## Stanje igre na serveru
	@$(DEPLOY) remote-status

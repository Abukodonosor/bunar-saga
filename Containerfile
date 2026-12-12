# Bunar Saga: produkcijska slika = staticki public/ + WebSocket /ws. Pravi se iz korena repoa (make build):
#   podman build --format docker -t localhost/bunar-saga:VERZIJA .
# --format docker cuva HEALTHCHECK (OCI format ga odbacuje). Uputstvo: deploy/README.md

# --- zavisnosti: samo ono sto server koristi (ws, qrcode), tacno po package-lock.json
FROM docker.io/library/node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

# --- slika za rad: bez npm-a i yarn-a (ne trebaju za rad; manja i manje za krpljenje)
FROM docker.io/library/node:22-alpine
ARG VERSION=dev
LABEL org.opencontainers.image.title="bunar-saga" \
      org.opencontainers.image.version="${VERSION}"
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx \
           /opt/yarn-* /usr/local/bin/yarn /usr/local/bin/yarnpkg
ENV NODE_ENV=production \
    PORT=8845
WORKDIR /app

# Sve sto server cita. Nista ne pise na disk (sobe su u memoriji), pa fajlovi ostaju root-ovi i samo za citanje.
COPY --from=deps /app/node_modules ./node_modules
COPY package.json server.cjs rooms.cjs ./
COPY public ./public

USER node
EXPOSE 8845
STOPSIGNAL SIGTERM
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO /dev/null "http://127.0.0.1:${PORT}/health" || exit 1
# node direktno (ne npm start): SIGTERM stize do servera, pa on javi sobama i uredno zatvori veze
CMD ["node", "server.cjs"]

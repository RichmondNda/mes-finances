# Mes Finances : interface Nuxt (SPA statique) servie par PocketBase, dans une seule image.
# Construction : docker build -t mes-finances .
# Exécution    : docker run -p 8090:8090 -v pb_data:/pb/pb_data mes-finances

# 1. Interface : build statique de Nuxt (.output/public)
FROM node:22.23.4-alpine3.23 AS web
WORKDIR /app/web
COPY web/package.json web/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY web/ ./
RUN npx nuxt generate

# 2. PocketBase : binaire à la version épinglée, somme de contrôle vérifiée (pocketbase/get.sh)
FROM alpine:3.23.0 AS pocketbase
RUN apk add --no-cache bash curl unzip
WORKDIR /pb
COPY pocketbase/get.sh ./
RUN ./get.sh

# 3. Image finale : PocketBase seul, avec les migrations, les hooks et l'interface
FROM alpine:3.23.0
# ca-certificates : sauvegardes vers S3 en HTTPS ; tzdata : dates des sauvegardes planifiées.
RUN apk add --no-cache ca-certificates tzdata \
 && addgroup -S pb && adduser -S -G pb -h /pb pb
WORKDIR /pb
COPY --from=pocketbase /pb/pocketbase /usr/local/bin/pocketbase
COPY pocketbase/pb_migrations ./pb_migrations
COPY pocketbase/pb_hooks ./pb_hooks
COPY --from=web /app/web/.output/public ./pb_public
COPY pocketbase/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN mkdir -p /pb/pb_data && chown -R pb:pb /pb
USER pb
ENV TZ=Europe/Paris
VOLUME /pb/pb_data
EXPOSE 8090
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8090/api/health || exit 1
ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]

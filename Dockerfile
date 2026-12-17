FROM node:22-bookworm-slim AS client
WORKDIR /client
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
ENV VITE_API_URL=/api
RUN npm run build

FROM nginxinc/nginx-unprivileged:alpine AS frontend
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=client /client/dist /usr/share/nginx/html
USER 101
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=5s --retries=5 CMD wget -qO- http://127.0.0.1:8080/ >/dev/null || exit 1

FROM node:22-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl python3 ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV TZ=America/La_Paz
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 CMD ["node","-e","fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node","dist/main.js"]

FROM base AS build
# postinstall ejecuta prisma generate y necesita conocer el destino CommonJS.
COPY backend/package.json backend/package-lock.json backend/prisma.config.ts backend/tsconfig.json ./
COPY backend/prisma ./prisma
RUN npm ci --no-audit --no-fund
COPY backend/ ./
RUN npm run build && test -s dist/main.js && test -s dist/generated/prisma/client.js && chmod -R a+rX dist

# Herramientas de migración para Compose y el Job local.
FROM build AS backend
ENV NODE_ENV=production
USER node

FROM build AS dependencies
RUN npm prune --omit=dev --ignore-scripts --no-audit --no-fund && chmod -R a+rX node_modules

FROM base AS runtime
COPY --from=dependencies /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY backend/package.json ./
COPY backend/scripts/send-reset.py backend/scripts/check-runtime.cjs ./scripts/
ENV NODE_ENV=production
USER node
RUN node scripts/check-runtime.cjs

FROM runtime AS combined
COPY --from=client /client/dist /app/web
ENV SERVE_WEB=true

# Render construye la última etapa desde la raíz. Sin migraciones ni seed al arrancar.
FROM runtime AS production

# ---------- Etap 1: build ----------
FROM node:22-slim AS build
WORKDIR /app

# Zależności (cache warstwy)
COPY package.json package-lock.json* ./
RUN npm install

# Kod źródłowy + build
COPY . .
ENV DEPLOY_TARGET=node
RUN npm run build

# Usuń devDependencies, zostaw tylko produkcyjne
RUN npm prune --omit=dev

# ---------- Etap 2: runtime ----------
FROM node:22-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=4321
ENV DATABASE_URL=file:/app/data/masterdrive.db

# Skopiuj zbudowaną aplikację i zależności
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/scripts ./scripts

# Katalog na bazę (montowany jako wolumen) i uploady
RUN mkdir -p /app/data /app/dist/client/uploads

COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

EXPOSE 4321
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node", "./dist/server/entry.mjs"]

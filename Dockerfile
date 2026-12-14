# MasterDrive – serwis na komputerze z bazą scrapera (scripts/serwis.ts):
#   - buduje stronę z bazy i zdjęć i publikuje ją na Netlify (o godzinach PUBLIKACJA_O),
#   - co minutę przenosi zgłoszenia z formularzy Netlify do bazy (oferty PDF, powiadomienia).
# Uruchomienie: docker compose up -d --build   (ustawienia w .env – wzór .env.example, instrukcja NETLIFY.md)

FROM node:24-bookworm-slim
ENV PHOTOS_DIR=/photos \
    PHOTO_CACHE_DIR=/cache/foto \
    STAN_DIR=/cache \
    TZ=Europe/Warsaw \
    ASTRO_TELEMETRY_DISABLED=1
RUN mkdir -p /app /cache && chown node:node /app /cache
WORKDIR /app
USER node
COPY --chown=node:node package.json package-lock.json ./
# z zależnościami deweloperskimi: serwis buduje stronę (astro) i publikuje ją (netlify-cli)
RUN npm ci --include=dev --no-audit --no-fund
COPY --chown=node:node . .
RUN npm run serwis:build
# wersja kodu (sha commita) – po zmianie serwis od razu publikuje stronę z nowym kodem
ARG WERSJA=""
ENV WERSJA=$WERSJA
CMD ["node", ".serwis/serwis.js"]

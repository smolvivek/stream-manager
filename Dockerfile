# UHF TV, in a container.
#
#   docker build -t uhf-tv .
#   docker run -d --name uhf-tv -p 3456:3456 -v uhf-data:/data uhf-tv
#
# The image is also published from this repository: ghcr.io/smolvivek/uhf-tv

FROM node:22-bookworm-slim AS deps
WORKDIR /app

# better-sqlite3 downloads a prebuilt binary when it can, and compiles when it can't.
RUN apt-get update \
  && apt-get install -y --no-install-recommends build-essential python3 ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:22-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build \
  && npm prune --omit=dev

FROM node:22-bookworm-slim AS runner
WORKDIR /app

ENV NODE_ENV=production \
    PORT=3456 \
    HOST=0.0.0.0 \
    UHF_DATA_DIR=/data \
    NEXT_TELEMETRY_DISABLED=1

RUN apt-get update \
  && apt-get install -y --no-install-recommends gosu \
  && rm -rf /var/lib/apt/lists/*

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY package.json next.config.ts ./
COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh

RUN chmod +x /usr/local/bin/entrypoint.sh \
  && mkdir -p /data \
  && chown -R node:node /data

VOLUME ["/data"]
EXPOSE 3456

# Listens on every interface, but only answers Host headers listed in UHF_ALLOWED_HOSTS (plus
# localhost). Set it to the address the TV uses, e.g. -e UHF_ALLOWED_HOSTS=192.168.1.20.
# There is no login: keep the port on a network you trust.
ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
CMD ["node", "node_modules/next/dist/bin/next", "start", "-H", "0.0.0.0", "-p", "3456"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3456/api/now').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

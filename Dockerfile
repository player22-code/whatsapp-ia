FROM node:22-bookworm-slim
ENV PUPPETEER_SKIP_DOWNLOAD=true NODE_ENV=production \
    CHROMIUM_PATH=/usr/bin/chromium CHROMIUM_NO_SANDBOX=true \
    WA_AUTH_DIR=/app/session AI_ENDPOINT=https://whatsapp-ia.player22-code.workers.dev \
    MAX_DAILY_REQUESTS=20 ALLOW_GROUPS=false
RUN apt-get update && apt-get install -y --no-install-recommends chromium ca-certificates fonts-liberation fonts-noto-color-emoji && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && mkdir -p /app/session && chown -R node:node /app
COPY --chown=node:node bot.mjs logic.mjs ./
USER node:node
CMD ["node","bot.mjs"]

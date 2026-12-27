FROM node:22-bookworm-slim
ENV PUPPETEER_SKIP_DOWNLOAD=true NODE_ENV=production
RUN apt-get update && apt-get install -y --no-install-recommends chromium ca-certificates fonts-liberation fonts-noto-color-emoji && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && mkdir -p /app/session && chown -R node:node /app
COPY --chown=node:node bot.mjs logic.mjs ./
USER node
CMD ["node","bot.mjs"]

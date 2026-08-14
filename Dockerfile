FROM node:22-bookworm-slim

WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates openssl \
  && apt-get clean

COPY package*.json ./
RUN npm ci

COPY prisma.config.js swagger_setup.js ./
COPY prisma ./prisma
COPY src ./src

RUN DATABASE_URL=postgresql://build:build@localhost:5432/build npm run db:generate \
  && npm run docs:generate \
  && mkdir -p src/uploads \
  && chown -R node:node /app

ENV NODE_ENV=production
USER node

EXPOSE 8888

CMD ["npm", "start"]

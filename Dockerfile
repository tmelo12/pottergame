FROM node:26-alpine
WORKDIR /jogo
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY game.js map.js server.js ./
COPY public ./public
USER node
EXPOSE 7777
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s --start-interval=1s CMD wget -qO /dev/null http://127.0.0.1:7777/endereco
CMD ["node", "server.js"]

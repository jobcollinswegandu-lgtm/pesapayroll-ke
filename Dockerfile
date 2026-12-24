FROM node:22-alpine
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4400 TZ=Africa/Nairobi
WORKDIR /app
RUN mkdir -p /app/data && chown -R node:node /app
COPY --chown=node:node package.json ./
COPY --chown=node:node src ./src
COPY --chown=node:node public ./public
USER node
EXPOSE 4400
CMD ["node", "src/server.js"]

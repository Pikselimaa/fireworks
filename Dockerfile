FROM node:22-alpine
WORKDIR /app
COPY server.js db.js admin.js defaults.json index.html godzilla.png ./
COPY sounds/ ./sounds/
COPY sprites/ ./sprites/
ENV PORT=80 DATA_DIR=/data
VOLUME /data
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1/healthz || exit 1
CMD ["node", "server.js"]

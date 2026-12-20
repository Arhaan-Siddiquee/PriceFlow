FROM node:24-bookworm-slim AS frontend
WORKDIR /build
COPY client/priceflow/package*.json ./
RUN npm ci --include=dev
COPY client/priceflow/ ./
RUN npm run build

FROM node:24-bookworm-slim
WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci --omit=dev
COPY server/src/ ./src/
COPY --from=frontend /build/dist/ /app/client/priceflow/dist/
USER node
EXPOSE 5000
CMD ["node", "src/server.js"]

FROM node:20-alpine AS server-deps

WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci

FROM node:20-alpine AS client-build

WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

FROM node:20-alpine

WORKDIR /app
ENV NODE_ENV=production

COPY --from=server-deps /app/server/node_modules ./server/node_modules
COPY server ./server
COPY --from=client-build /app/client/build ./client/build

WORKDIR /app/server
EXPOSE 5000

CMD ["npm", "start"]

FROM node:26-slim AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages ./packages
COPY apps/server ./apps/server
COPY apps/web/package.json ./apps/web/package.json
COPY apps/worker-build/package.json ./apps/worker-build/package.json
RUN npm ci --no-audit --no-fund
RUN npm run build -w @builder/server
RUN npm prune --omit=dev --no-audit --no-fund

FROM node:26-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app /app
USER node
EXPOSE 4000
CMD ["node", "apps/server/dist/index.js"]

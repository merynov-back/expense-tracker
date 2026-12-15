FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/expense-core/package.json ./packages/expense-core/
RUN npm ci --ignore-scripts
COPY tsconfig.json ./
COPY packages/expense-core/tsconfig.json ./packages/expense-core/
COPY packages/expense-core/src ./packages/expense-core/src
COPY src ./src
RUN npm run build

FROM node:24-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/expense-core/package.json ./packages/expense-core/
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
COPY --from=build /app/packages/expense-core/dist ./packages/expense-core/dist
COPY --from=build /app/dist ./dist
COPY migrations ./migrations
ARG GIT_SHA=""
ENV GIT_SHA=$GIT_SHA
USER node
EXPOSE 3100
CMD ["sh", "-c", "node dist/db/migrate.js structure && exec node dist/server.js"]

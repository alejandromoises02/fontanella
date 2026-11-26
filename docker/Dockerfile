# syntax=docker/dockerfile:1

FROM node:22.23.4-alpine AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/

FROM base AS api-deps
COPY apps/api/package.json apps/api/
# tsx is kept because the API has no compile step and @fontanella/shared ships TypeScript sources.
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter @fontanella/api...

FROM api-deps AS api
ENV NODE_ENV=production
COPY packages/shared packages/shared
COPY apps/api/migrations apps/api/migrations
COPY apps/api/src apps/api/src
WORKDIR /app/apps/api
USER node
ENV HOST=0.0.0.0
ENV PORT=3000
EXPOSE 3000
HEALTHCHECK --interval=5s --timeout=3s --start-period=10s --retries=10 \
    CMD wget -qO- http://127.0.0.1:3000/api/v1/health > /dev/null || exit 1
CMD ["node", "--import", "tsx", "src/server.ts"]

FROM base AS web-build
COPY apps/web/package.json apps/web/
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter @fontanella/web...
COPY packages/shared packages/shared
COPY apps/web apps/web
RUN pnpm --filter @fontanella/web build

FROM nginx:1.28-alpine AS web
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=web-build /app/apps/web/dist /usr/share/nginx/html
HEALTHCHECK --interval=5s --timeout=3s --retries=10 \
    CMD wget -qO- http://127.0.0.1/ > /dev/null || exit 1

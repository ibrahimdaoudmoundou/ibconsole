# Image de production (serveur IBTech / Contabo, ou toute plateforme Docker).
# docker build -t __SLUG__ . && docker run -p 4000:4000 --env-file .env __SLUG__
FROM node:22-alpine AS build
WORKDIR /app
RUN corepack enable
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile
COPY . .
# Les variables VITE_ sont figées dans le front au moment du build
ARG VITE_IBKEYS_URL=https://ibkeys.ibtech.click
ARG VITE_IBKEYS_REALM=ibkeys
ARG VITE_IBKEYS_CLIENT_ID=__SLUG__
RUN pnpm build && pnpm --filter @__SLUG__/api deploy --prod --legacy /out

FROM node:22-alpine
ENV NODE_ENV=production PORT=4000
WORKDIR /app/apps/api
COPY --from=build /out ./
COPY --from=build /app/apps/api/drizzle ./drizzle
COPY --from=build /app/apps/web/dist /app/apps/web/dist
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://localhost:4000/api/health || exit 1
CMD ["node", "dist/index.js"]

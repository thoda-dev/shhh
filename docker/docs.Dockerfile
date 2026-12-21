# Build from the repo root: docker build -f docker/docs.Dockerfile -t shhh-docs .
FROM node:26-alpine AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
WORKDIR /app


FROM base AS deps
# What node-gyp needs to compile better-sqlite3 when its prebuilt binary fails to download.
RUN apk add --no-cache python3 make g++
# Node's headers ship with the image, so the fallback needs no download either.
ENV npm_config_nodedir=/usr/local
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/app/package.json apps/app/
COPY apps/docs/package.json apps/docs/
# The pnpm pinned in packageManager, since Node 25+ no longer bundles corepack.
RUN npm install -g "$(node -p "require('./package.json').packageManager")"
RUN pnpm install --frozen-lockfile --filter docs...


FROM deps AS build
COPY . .
# Not `pnpm build:docs`: that script wraps Nuxt in an Infisical call the docs have no use for.
RUN pnpm --filter docs exec nuxt build


# Not `FROM base`: inheriting the package managers is what drags their CVEs in.
FROM node:26-alpine AS runtime
WORKDIR /app

# The base froze its Alpine packages on its build date; openssl has moved since.
# The release passes a new CACHE_BUST each time, so this upgrade never comes from cache.
ARG CACHE_BUST=none
RUN apk upgrade --no-cache

# Nothing here runs a package manager, and scanners read the final filesystem.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx

ENV NODE_ENV=production
ENV NUXT_PORT=3000
ENV NUXT_HOST=0.0.0.0

COPY --from=build /app/apps/docs/.output ./.output

# @nuxt/content opens its SQLite read-write at boot; the path resolves from Nitro's server directory.
RUN mkdir -p /app/.output/server/.data/content && chown -R node:node /app/.output/server/.data

USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"

CMD ["node", ".output/server/index.mjs"]

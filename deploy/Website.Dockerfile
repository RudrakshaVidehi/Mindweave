FROM node:24-alpine AS site
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN npm install -g pnpm@12.3.4 && pnpm install --frozen-lockfile
COPY app ./app
COPY components ./components
COPY lib ./lib
COPY public ./public
COPY next.config.mjs tsconfig.json postcss.config.mjs ./
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm build
ENV NODE_ENV=production
USER node
CMD ["node","node_modules/next/dist/bin/next","start","--hostname","0.0.0.0"]

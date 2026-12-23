# syntax=docker/dockerfile:1

# --- build ------------------------------------------------------------------
FROM node:24-alpine AS build
WORKDIR /app
RUN corepack enable

# pnpm-workspace.yaml carries allowBuilds; without it pnpm 11 fails the install on ignored build scripts
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .

# Vite inlines VITE_* at build time, so they are build arguments, not runtime env.
ARG VITE_API_URL
ARG VITE_GOOGLE_CLIENT_ID
ENV VITE_API_URL=$VITE_API_URL \
    VITE_GOOGLE_CLIENT_ID=$VITE_GOOGLE_CLIENT_ID

RUN pnpm build && pnpm build:remotion && test -s dist/remotion/index.html

# --- serve ------------------------------------------------------------------
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1/healthz || exit 1
CMD ["nginx", "-g", "daemon off;"]

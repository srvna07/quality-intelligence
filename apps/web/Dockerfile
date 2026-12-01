FROM node:24-bookworm-slim AS build
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable
WORKDIR /app
ARG VITE_API_URL
ARG WEB_PORT=6001
ENV VITE_API_URL=$VITE_API_URL
ENV WEB_PORT=$WEB_PORT
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json .npmrc ./
COPY packages/shared/package.json packages/shared/
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile --filter @quality-intelligence/web...
COPY packages/shared packages/shared
COPY apps/web apps/web
RUN pnpm --filter @quality-intelligence/shared build && pnpm --filter @quality-intelligence/web build

FROM nginx:1.27-alpine AS runtime
ARG VITE_API_URL
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY apps/web/security-headers.conf /etc/nginx/snippets/security-headers.conf
RUN API_ORIGIN="${VITE_API_URL%/}"   && sed -i "s#__API_ORIGIN__#${API_ORIGIN}#; s#__API_WS_ORIGIN__#$(echo "${API_ORIGIN}" | sed 's#^http#ws#')#" /etc/nginx/snippets/security-headers.conf   && nginx -t
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80

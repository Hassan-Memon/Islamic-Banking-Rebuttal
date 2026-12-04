# Local docker only. The site is a static export rendered from the Django API, so it is built when
# the container starts (the API must be reachable), then served as plain files.
# Production builds on Cloudflare Pages instead.
FROM node:22-slim

WORKDIR /app
RUN npm install -g serve@14

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

ENV NEXT_TELEMETRY_DISABLED=1
EXPOSE 3010
CMD ["sh", "-c", "npm run build && serve out -l tcp://0.0.0.0:3010"]

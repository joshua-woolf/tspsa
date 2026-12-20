FROM oven/bun:1.5.0 AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY index.html tsconfig.json vite.config.ts ./
COPY src ./src
RUN bun run build

FROM oven/bun:1.5.0
WORKDIR /app
COPY --from=build /app/dist ./dist
COPY src/server.ts ./src/
COPY src/server ./src/server
COPY data ./data
USER bun
EXPOSE 3000
CMD ["bun", "src/server.ts"]

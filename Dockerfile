FROM oven/bun:1

WORKDIR /app

# Install dependencies (devDependencies skipped — Bun transpiles TypeScript natively)
COPY package.json ./
RUN bun install --production

# Copy application source
COPY tsconfig.json ./
COPY src ./src

# Copy TSP benchmark datasets
# server.ts resolves DATA_DIR as ../data relative to src/, which lands at /app/data
COPY data ./data

EXPOSE 3000

CMD ["bun", "run", "src/server.ts"]

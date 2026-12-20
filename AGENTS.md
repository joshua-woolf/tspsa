# Working on TSPSA

- Use Bun from the repository root and keep `bun.lock` current. Keep the solver in `src/server/`, HTTP handling in `src/server.ts` and the React interface in `src/client/`. Update shared types and both consumers together.
- Preserve the existing fitness definition of unrounded Euclidean distance around the closed tour, including the last edge back to the start. Some datasets specify different TSPLIB conventions. A change to scoring needs an explicit decision.
- Check mutations against full rescoring, including adjacent and wraparound edges, near ties and complete reversals. Verify that every city appears once, the reported score matches the tour, and seeded runs preserve intended acceptance decisions.
- Keep computation off the request thread. Preserve streaming, cancellation on disconnect, completed results in interrupted batches and consistent series colours across charts.

Run `bun run check` for typing, unit tests and the build. For client or API changes, run `bun run test:e2e` against the production build and real solver. Use `PLAYWRIGHT_CHANNEL=chromium` if using Playwright's Chromium.

For performance work, run `bun run bench` on the same inputs before and after. Use `bun run bench pcb442 vm1748` for a focused comparison. Compare seeded tour hashes and distances as well as median times. State the datasets, iteration count and timing boundaries. Measure browser responsiveness and end-to-end latency separately.

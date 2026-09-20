# Room Furniture Studio

Room Furniture Studio helps people plan custom interior furniture for any room in a house, then turn the idea into a buildable piece with dimensions, materials, cost, and build-time guidance.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/room-furniture-studio/src/App.tsx` — main workspace, local project state, room planning interactions, saved projects, and materials library.
- `artifacts/room-furniture-studio/src/index.css` — shared visual theme, typography, color tokens, blueprint grid, and motion.
- `artifacts/room-furniture-studio/src/components/` — reusable UI primitives from the scaffold.
- `/board` — local moodboard for device photos, furniture concepts, and custom color swatches.
- `/messages` — local client conversation board with threads, unread state, quick replies, and message persistence.
- `/shop` — curated buyable furniture catalog with retailer links and CAD prices, plus live Facebook Marketplace search.

## Architecture decisions

- The first release is frontend-only so a user can create and revisit room studies without account setup or network dependencies.
- Project persistence uses browser localStorage; saved studies store the room profile and selected furniture concept together.
- Furniture recommendations are deterministic local data that adapts to room type and style inputs.
- The main workspace keeps the floor plan, recommendations, and build sheet visible together so users can make decisions without losing context.

## Product

- Guided setup for living rooms, bedrooms, entryways, and home offices.
- Room dimensions and atmosphere choices that influence recommendations.
- Scaled floor-plan preview with the selected furniture piece.
- Build sheet with footprint, height, materials, estimated cost, and build time.
- Saved projects shelf and materials library.
- Design board with camera-friendly photo capture, concept references, color swatches, and browser persistence.
- Client messaging board with multiple project threads, unread client messages, new conversations, quick replies, and browser persistence.
- Buyable furniture catalog with add-to-board actions and official retailer links.
- Facebook Marketplace search handoff with furniture queries, local planning context, and used-furniture buying guidance.
- Project price list that groups quantities, calculates line totals, and shows a CAD grand total.

## User preferences

No additional preferences recorded.

## Gotchas

- Artifact workflows provide `PORT` and `BASE_PATH`; use the managed workflow instead of starting Vite manually.
- The app currently stores studies in the browser only; cross-device sync and accounts are not part of the first release.
- Photos are stored as browser data URLs for the local board, so very large image batches may exceed browser storage limits.
- Retailer prices and availability are time-sensitive; the Shop page labels prices as current listed CAD amounts and links out to the retailer for final verification.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details

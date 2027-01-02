# abcPoker

A plain-English No Limit Hold'em learning site with member accounts and an owner page. Owner: Randy.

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

- Read `artifacts/abcpoker/PROJECT_INFO.md` before changing anything (content rules; its file paths are from the original ZIP).
- Pages and content: `artifacts/abcpoker/public/` (plain HTML/CSS/JS)
- Server: `artifacts/api-server/src/routes/abcpoker.js`; tables mirrored in `lib/db/src/schema/index.ts`
- Requirements, roadmap and ideas: `documents/abcPoker_Master_Requirements_List.pdf`

## Architecture decisions

- The finished site was ported as is: no framework, no redesign. It does not use the OpenAPI codegen.

## Product

Level test, classes, practice games, poker terms, hand stories, private notebook. Ask a question (#ask, public/js/ask.js: word matching, no AI; class suggestions go to admin Reports). Quick help (#help), tap-a-word meanings, problem reports.  Weak-spot review (#weak). Results tracker (#results, private per member). WSOP news (#wsop): built-in items in public/js/content-news.js, written in our own words with source links; update NEWS_CHECKED when refreshing. Where to learn more (#learn, in results.js): Randy chose only SplitSuit (no online-poker tie found); don’t add teachers with such ties. Randy approved keeping linked wsop.com sources. Admin: content, users (roles, plans, password reset, disable/ban), activity log, analytics. Plans are labels only; no payments yet.

## User preferences

- Since January 1, 2027 (overrides the next bullet): do not change the website until Randy asks for a build. He finished sending documents for now and will ask later. Keep ideas in the master requirements list (`documents/`, HTML and PDF), marked "Not built".

- When Randy uploads documents or screenshots, use what is accurate and useful to improve the site without asking first; write it fresh, check the facts, then tell him what was used and what to archive or delete.

- Don't redesign or rewrite poker content. Build roadmap items or ideas only when asked for by name.
- Say "Admin", not "Owner", in anything people read. Code names and the OWNER_CODE secret stay as they are.
- The admin account sees only admin tools; members see the learning menu. Menu says Log in / Log out.
- No play-against-the-computer mode, real-money play, or betting links.
- The starting-hand chart (public/js/chart.js) was rebuilt from calculation; its method is in the file comments. Don’t replace it with a published chart.

## Gotchas

_Populate as you build — sharp edges, "always run X before Y" rules._

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details

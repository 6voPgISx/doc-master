# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.

## Artifacts

### ドキュメントマスター (`artifacts/doc-master`)
- React + Vite frontend at `/`
- Japanese-language UI for converting office documents and URLs to Markdown
- Drag & drop file upload + URL input mode
- Supported formats: PDF, Word, PowerPoint, Excel, HTML, YouTube, web URLs

### API Server (`artifacts/api-server`)
- Express 5 backend at `/api`
- `POST /api/convert/file` — multipart file upload → Markdown (via markitdown Python library)
- `POST /api/convert/url` — URL/YouTube → Markdown (via markitdown Python library)
- Uses Python `markitdown[all]` (pip-installed) via child_process subprocess

## Notes on Codegen

The `lib/api-zod/src/index.ts` only exports from `./generated/api` (not `./generated/types`) to avoid name collisions between Zod schemas and TypeScript types when both have the same export name. After running codegen, this file is regenerated with both exports — manually remove the `./generated/types` line to fix the collision.

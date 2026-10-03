# FrashionCart — Frontend

The frontend application lives in [`src/`](./src/) — a [TanStack Start](https://tanstack.com/start) full-stack React application.

> **Why `src/` and not `frontend/src/`?**
> TanStack Start's `@tanstack/react-start` plugin resolves all entry points
> (`router.tsx`, `start.ts`, `server.ts`, `routes/`, `routeTree.gen.ts`) from
> a single `srcDirectory`. This project sets `srcDirectory: "frontend/src"` in
> `vite.config.ts`, so the actual source lives at `frontend/src/`.

## Directory Structure

```
frontend/src/
├── routes/          # TanStack file-based routes (customer, seller, admin, account)
├── components/      # Shared UI components (shadcn/ui + custom)
│   └── ui/          # shadcn/ui primitives
├── lib/             # Frontend logic, Zustand-style context stores, Supabase client
│   └── supabase/    # Browser and server Supabase clients
├── hooks/           # React hooks
├── assets/          # Static image assets bundled by Vite
├── router.tsx        # TanStack Router configuration
├── routeTree.gen.ts  # Auto-generated route tree (do not edit)
├── start.ts          # TanStack Start client entry
├── server.ts         # TanStack Start server entry / middleware
└── styles.css        # Global Tailwind CSS styles
```

## Path Aliases

| Alias       | Resolves to                                    |
| ----------- | ---------------------------------------------- |
| `@/*`       | `frontend/src/*` (all frontend source)         |
| `@shared/*` | `shared/*` (shared types, pricing, validation) |

## Shared Code

Shared business logic (pricing, validation schemas, database types) lives in
[`../shared/`](../shared/). Import it with `@shared/...`:

```ts
import { calculateOrderTotals } from "@shared/constants/pricing";
import { addressSchema } from "@shared/validation";
import type { Database } from "@shared/types/database.types";
```

## Server-Side Code

Edge Functions and server-only services live in [`../backend/`](../backend/)
and [`../supabase/functions/`](../supabase/functions/).

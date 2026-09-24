# FrashionCart S.A. — Monorepo Architecture

## Directory Structure

```
frashioncart/
├── frontend/             # TanStack Start SSR web application
│   ├── routes/           # File-based routing tree
│   ├── components/       # UI design system and components
│   ├── layouts/          # Account & storefront layouts
│   ├── stores/           # Reactive client stores (Auth, Cart, Orders, etc.)
│   ├── services/         # Supabase client and browser-safe services
│   ├── hooks/            # Custom React hooks
│   ├── utils/            # Error page, formatters, and client helpers
│   ├── types/            # Frontend-specific types
│   ├── styles/           # Tailwind CSS styles and theme tokens
│   ├── assets/           # Local imagery assets
│   ├── router.tsx        # TanStack Router instance & QueryClient
│   ├── start.ts          # TanStack Start request middleware
│   └── server.ts         # Nitro server entry & security headers
├── backend/              # Server-side business logic and integrations
│   ├── payments/         # PayFast & Yoco signature and webhook handlers
│   ├── email/            # Resend transactional email templates & client
│   └── services/         # Server-only domain services
├── database/             # PostgreSQL schema, migrations, and seeds
│   ├── migrations/       # 21 ordered SQL migrations (000 to 014)
│   ├── seeds/            # Initial development seed data
│   └── README.md         # Schema and RLS documentation
├── shared/               # Shared contracts between frontend and backend
│   ├── types/            # Database schema types (database.types.ts)
│   ├── constants/        # Canonical VAT (15%), shipping tier, commission
│   ├── validation/       # Zod schemas for input validation
│   └── index.ts          # Shared exports
├── supabase/             # Supabase Edge Functions & local CLI config
│   └── functions/
│       ├── payment-verify/   # Production webhook verification
│       └── account-welcome/  # Outbox welcome email processor
├── tests/                # Test suites
│   ├── unit/             # Pricing and validation unit tests
│   ├── security/         # Secret leak and RLS assertions
│   └── payments/         # Webhook verification tests
├── docs/                 # Platform documentation
│   ├── architecture/     # System architecture
│   ├── database/         # Database and RLS guides
│   ├── api/              # Payment webhooks & Edge Functions
│   ├── security/         # Threat modeling & security guarantees
│   └── deployment/       # Nitro/Node and Supabase deployment
└── scripts/              # Development and maintenance utilities
    ├── dev/              # Secret scanning & hygiene scripts
    ├── database/         # Migration runner utilities
    └── deploy/           # Build & verification scripts
```

## Architectural Principles

1. **Frontend-Backend Boundary**: Private secrets (`SUPABASE_SERVICE_ROLE_KEY`, `PAYFAST_PASSPHRASE`, `YOCO_SECRET_KEY`, `EMAIL_API_KEY`) reside exclusively in `backend/` and `supabase/functions/`. Browser-facing code in `frontend/` only receives public publishable keys (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`).
2. **Authoritative Financial Calculations**: Pricing rules, VAT rates (15%), shipping thresholds (R1,500), and 10% platform commission rates are centralized in `shared/constants/pricing.ts` and mirrored in database triggers.
3. **Database Security**: Row Level Security (RLS) is enabled on all tables, providing isolation across customers, sellers, and platform administrators.

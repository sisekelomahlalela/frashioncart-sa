# FrashionCart local demo

FrashionCart is a TanStack Start application designed to run on your computer. It does not require
hosted authentication, a remote database, or external-service credentials.

## Run locally

From the repository root:

```bash
npm install
npm run dev
```

Open the localhost URL printed by Vite. To verify the production build locally:

```bash
npm run build
npm run preview
```

## Local data

Profiles, addresses, orders, products, reviews, feedback, and seller applications are stored in
the current browser. They are not shared between browsers or devices. Clear the browser's site
storage to reset demo data.

The local admin view is for development demonstrations only. It is not an authentication or
authorization system and must not be exposed as a production service. Do not enter real identity,
payment, or banking information in the seller demo.

No environment variables are required. `.env.example` is intentionally credential-free.

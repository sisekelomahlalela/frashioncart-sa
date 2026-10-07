# Local application architecture

FrashionCart runs as a local TanStack Start application. The frontend includes a small SSR server,
bundled catalogue assets, seeded demo products, and browser-local stores.

## Data flow

- The catalogue starts from sample data bundled with the frontend.
- User-created profiles, addresses, products, orders, reviews, feedback, and seller applications
  are saved in browser storage.
- The server renders the application and forwards requests to TanStack Start; it does not expose
  application data APIs or connect to hosted services.
- Shared pricing and validation helpers live in `shared/`.

## Local development limits

Browser storage is isolated to one browser profile and can be cleared by the user. It is not a
shared database, secure identity store, or production persistence layer. The local admin role is
only a development demo.

# FrashionCart S.A. — Deployment Guide

## 1. Frontend & SSR Server (Nitro / Node.js)

The application uses TanStack Start with the Nitro engine:

```bash
# Install dependencies
npm install

# Production build
npm run build

# Preview / run built SSR server
npm run preview
```

### Environment Variables

Configure the following in your hosting provider (Vercel, Cloudflare, AWS, or Docker):

| Variable                        | Scope            | Purpose                            |
| ------------------------------- | ---------------- | ---------------------------------- |
| `VITE_SUPABASE_URL`             | Public / Browser | Supabase project URL               |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Public / Browser | Supabase anon publishable key      |
| `SUPABASE_SERVICE_ROLE_KEY`     | Server-only      | Database administrative access     |
| `PAYFAST_PASSPHRASE`            | Server-only      | PayFast signature secret           |
| `YOCO_SECRET_KEY`               | Server-only      | Yoco webhook signature secret      |
| `EMAIL_API_KEY`                 | Server-only      | Resend transactional email API key |

### Google sign-in

Google sign-in is handled by Supabase Auth. Do not add the Google client secret
to this repository or to a `VITE_` variable.

1. In Google Cloud Console, create a Web OAuth client.
2. Add this Supabase callback URL as an authorised redirect URI:
   `https://<project-ref>.supabase.co/auth/v1/callback`
3. In Supabase Dashboard, open Authentication > Providers > Google, enable the
   provider, and paste the Google client ID and client secret there.
4. Add the local and production app URLs to Supabase Authentication > URL
   Configuration > Redirect URLs, for example:
   `http://localhost:3000/login`, `http://localhost:3000/reset-password`,
   `https://your-domain.example/login`, and `https://your-domain.example/reset-password`.

The app sends users to `/login` after Google completes authentication. The
`VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` variables still need to
be configured for the browser to use Supabase Auth.

---

## 2. Supabase Migrations & Edge Functions

```bash
# Link project
supabase link --project-ref <your-ref>

# Push migrations
supabase db push

# Deploy edge functions
supabase functions deploy payment-verify
supabase functions deploy account-welcome
```

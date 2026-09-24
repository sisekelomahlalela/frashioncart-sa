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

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
| `VITE_FIREBASE_API_KEY`         | Public / Browser | Firebase web app configuration     |
| `VITE_FIREBASE_AUTH_DOMAIN`     | Public / Browser | Firebase Authentication domain     |
| `VITE_FIREBASE_PROJECT_ID`      | Public / Browser | Firebase project ID                |
| `VITE_FIREBASE_APP_ID`          | Public / Browser | Firebase web app ID                |
| `SUPABASE_SERVICE_ROLE_KEY`     | Server-only      | Database administrative access     |
| `PAYFAST_PASSPHRASE`            | Server-only      | PayFast signature secret           |
| `YOCO_SECRET_KEY`               | Server-only      | Yoco webhook signature secret      |
| `EMAIL_API_KEY`                 | Server-only      | Resend transactional email API key |

### Google sign-in

Google sign-in uses Firebase Authentication, then exchanges the Firebase ID
token for the FrashionCart profile and Supabase database token. The Google
client secret must never be added to this repository or a `VITE_` variable.

1. In Google Cloud Console, create a Web OAuth client.
2. In Firebase Console, enable Google under Authentication > Sign-in method and
   configure the OAuth client. Use the Firebase handler URL shown there as the
   authorised redirect URI in Google Cloud Console.
3. Add `localhost` and the production app domain to Firebase Authentication's
   authorised domains.
4. Disable Email/Password under Firebase Authentication > Sign-in method.
   The server also rejects Firebase tokens authenticated by any provider other
   than Google.
5. Configure the `VITE_FIREBASE_*` values and Supabase URL/publishable key for
   the browser, plus the server-only Supabase service-role and JWT secrets.

After Google sign-in, the app exchanges the Firebase ID token through
`/api/auth/exchange`; the server creates or updates the user's FrashionCart
profile before routing to the shopper or seller destination.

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

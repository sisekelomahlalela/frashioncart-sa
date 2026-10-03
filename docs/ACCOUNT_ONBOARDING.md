# Account onboarding and welcome emails

Apply `014_account_onboarding_and_welcome_email.sql` in the Supabase SQL Editor after migrations 001–013.

The migration installs an `auth.users` trigger for accounts created directly through Supabase Auth. The current web sign-in uses Google through Firebase and provisions the FrashionCart identity through `backend/auth/identity.ts`; Firebase sign-ins do not invoke this Supabase trigger. That identity exchange creates or updates `profiles`, `customer_profiles`, and the Firebase-to-profile mapping. Seller applicants continue through the seller onboarding workflow after Google sign-in.

The `auth.users` trigger and its brand-signup behavior remain for any legacy Supabase Auth accounts. It is not an email/password registration path for the current web app.

## Deploy the welcome-email API

1. Deploy the Edge Function:

   ```sh
   supabase functions deploy account-welcome
   ```

2. In Supabase Edge Function secrets, set `EMAIL_API_KEY`, `EMAIL_API_ENDPOINT` (normally `https://api.resend.com/emails`), `EMAIL_FROM`, `EMAIL_REPLY_TO`, and a long random `ACCOUNT_EMAIL_WEBHOOK_SECRET`.

3. In Supabase Dashboard, create a **Database Webhook** for `INSERT` events on `public.account_email_outbox`.
   - URL: `https://<project-ref>.functions.supabase.co/account-welcome`
   - Method: `POST`
   - Header: `x-frashioncart-webhook-secret: <ACCOUNT_EMAIL_WEBHOOK_SECRET>`

The outbox record includes the recipient, first name, and—for brands—the brand name, location, and generated Brand ID. The Edge Function uses those details to create the personalised email. It is protected by the webhook secret; neither the mail-provider key nor the secret belongs in `VITE_*` variables.

Ensure your transactional email sender domain is verified with your provider before testing the outbox flow. The current Firebase Google sign-in does not use Supabase's email-confirmation flow.

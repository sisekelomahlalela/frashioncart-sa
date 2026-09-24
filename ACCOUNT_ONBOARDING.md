# Account onboarding and welcome emails

Apply `014_account_onboarding_and_welcome_email.sql` in the Supabase SQL Editor after migrations 001–013.

The migration installs an `auth.users` trigger. Every signup now creates its profile in the same database transaction. Brand signups additionally create a `seller_profiles` row, a `brands` row, and a collision-resistant ID in the format `FC-BR-XXXXXXXXXXXX`. This avoids the old failure where the brand RPC was skipped whenever email confirmation was enabled.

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

Ensure your transactional email sender domain is verified with your provider before testing. Supabase's normal confirmation email remains responsible for confirming the email address.

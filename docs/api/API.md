# FrashionCart S.A. — API & Webhook Specifications

## 1. Payment Verification Edge Function

- **Endpoint**: `/functions/v1/payment-verify`
- **Method**: `POST`
- **Supported Providers**: PayFast (form-urlencoded), Yoco (JSON webhook), Direct EFT (JSON reconciliation)

### PayFast Webhook

- Headers: `Content-Type: application/x-www-form-urlencoded`
- Verification:
  1. Computes MD5 hash across sorted parameter keys + `PAYFAST_PASSPHRASE`.
  2. Queries `https://sandbox.payfast.co.za/eng/query/validate` (or live host).
  3. Verifies `amount_gross` matches database order `total_amount`.

### Yoco Webhook

- Headers: `Content-Type: application/json`, `x-yoco-signature: <hmac-sha256-hex>`
- Verification:
  1. Computes HMAC SHA-256 over raw request body using `YOCO_SECRET_KEY`.
  2. Converts amount from cents to ZAR (`amount / 100`).
  3. Verifies amount against order `total_amount`.

---

## 2. Account Welcome Email Edge Function

- **Endpoint**: `/functions/v1/account-welcome`
- **Method**: `POST`
- **Header**: `x-frashioncart-webhook-secret: <ACCOUNT_EMAIL_WEBHOOK_SECRET>`
- **Payload**:
  ```json
  {
    "record": {
      "id": "uuid",
      "event_type": "customer_welcome | brand_welcome",
      "recipient_email": "user@example.com",
      "payload": {
        "firstName": "Zanele",
        "brandName": "Nyeleti Studio",
        "brandId": "FC-BR-ABCD12"
      }
    }
  }
  ```

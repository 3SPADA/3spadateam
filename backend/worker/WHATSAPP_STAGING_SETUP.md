# WhatsApp Reminder — Staging Setup

This integration is intentionally disabled until a 3SPADA Meta Business account, approved templates, and staging-only credentials are configured.

## 1. Meta Business setup

Prepare a WhatsApp Business Account and a registered Cloud API phone number. The Worker uses the official Cloud API message endpoint:

`POST https://graph.facebook.com/{API_VERSION}/{PHONE_NUMBER_ID}/messages`

The staging config currently targets Graph API `v27.0`. Confirm the version available to your Meta app before activation.

Required Meta app access:
- WhatsApp Business Messaging permission.
- A permanent/system-user access token with the required WhatsApp messaging permissions.
- WhatsApp Business Phone Number ID.

## 2. Create and approve templates

Create and wait for approval before setting the template variables.

### Authentication template — OTP

- Category: Authentication.
- Language: Indonesian (`id`).
- Body: `Kode verifikasi 3SPADA kamu: {{1}}. Kode berlaku 5 menit.`
- OTP button type: NO_BUTTONS (or configure the exact button payload if a different OTP template type is selected).

The Worker sends one BODY text parameter for `{{1}}`.

### Utility template — training reminder

- Category: Utility.
- Language: Indonesian (`id`).
- Body: `Pengingat latihan 3SPADA: {{1}} dijadwalkan pada {{2}}. Buka dashboard untuk detail.`

The Worker sends two BODY text parameters: training title and localized schedule date/time.

Only approved template names may be configured. Meta may reclassify or reject templates according to its template rules.

## 3. Staging Worker secrets

From `backend/worker`, run these commands and enter values only into the secure prompts:

```bash
npx wrangler secret put WHATSAPP_ACCESS_TOKEN --env staging
npx wrangler secret put WHATSAPP_PHONE_NUMBER_ID --env staging
npx wrangler secret put WHATSAPP_OTP_SECRET --env staging
```

Generate `WHATSAPP_OTP_SECRET` as a random secret of at least 32 bytes. Never commit these values or place them in frontend code.

## 4. Staging Worker variables

Set these non-secret variables only on the `3spada-api-staging` Worker environment after the templates are approved:

- `WHATSAPP_OTP_TEMPLATE`: approved authentication template name.
- `WHATSAPP_OTP_TEMPLATE_LANGUAGE`: `id`.
- `WHATSAPP_TRAINING_TEMPLATE`: approved utility template name.
- `WHATSAPP_TRAINING_TEMPLATE_LANGUAGE`: `id`.
- `WHATSAPP_API_VERSION`: `v27.0` (already present in staging Wrangler config).

Do not set these on the production Worker.

## 5. User flow

1. User enters an E.164 phone number (example: `+6281234567890`) and explicitly checks the WhatsApp consent box.
2. Worker enforces a per-user send cooldown and hourly limit, then sends a 6-digit OTP through the approved Authentication template.
3. OTP is HMAC-digested before storage, expires in five minutes, and allows at most five attempts.
4. Successful verification activates WhatsApp reminders for that user.
5. User can opt out at any time. Pending messages are cancelled and the sender rechecks consent before delivery.

## 6. Current implementation limits

- Message API acceptance is recorded as `sent`; delivery/read receipts still require a verified Meta webhook and are not yet represented as final delivery status.
- The scheduler checks every five minutes in staging.
- WhatsApp is optional; in-app notifications remain the primary channel.
- Do not apply migrations or deploy the Worker until staging D1 migration and role/ownership tests have been approved and completed.

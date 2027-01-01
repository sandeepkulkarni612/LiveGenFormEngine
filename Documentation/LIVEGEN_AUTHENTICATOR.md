# LiveGen Authenticator PWA

The authenticator is an installable PWA companion built into the Angular client. A user registers a phone while signed in. Later, after the portal verifies the user's password (or existing email OTP), it creates a two-minute login request and sends a generic Web Push notification. The portal issues no JWT until the registered device approves.

The portal displays a six-digit matching code. The user opens the notification, reviews the account, browser, IP address, and request time, enters that code in the PWA, then approves or denies the request. The push contains an unguessable, one-use device token in the URL fragment; the token is not sent in the URL's HTTP request and is stored only as a hash on the server. Login challenge IDs and approval tokens are random and stored as hashes.

## Database

Before deploying the API, apply [`DBScripts/create_authenticator_tables.sql`](../DBScripts/create_authenticator_tables.sql) to the PostgreSQL database used by the app. It adds the `authenticator_settings` JSONB column to `livegen.client` and creates the device, login-request, and per-device approval-token tables. Settings and registered devices are scoped by `client_id`. If the older global authenticator settings table exists, the migration copies its encrypted settings to active client rows and then removes that table. Existing devices are matched to a client only when their email maps unambiguously; unmatched legacy devices are revoked and must be enrolled again.

## Required secrets

Configure these values in the server's environment or secret manager. Do not commit secrets to `appsettings.json` or store raw private keys in PostgreSQL.

| Environment variable | Purpose |
| --- | --- |
| `Authenticator__EncryptionKey` | Base64-encoded random 32-byte key used by AES-256-GCM to encrypt stored Web Push subscriptions and the VAPID private key. This must remain in environment/secret storage. |
| `Authenticator__VapidPublicKey` | Optional bootstrap value used when a client has no VAPID settings row yet. |
| `Authenticator__VapidPrivateKey` | Optional bootstrap value used when a client has no VAPID settings row yet; encrypted before storage. |
| `Authenticator__VapidSubject` | Optional bootstrap value used when a client has no VAPID settings row yet. |

Generate the encryption key with a cryptographically secure random generator (for example, `openssl rand -base64 32`). Generate a VAPID key pair using the `WebPush.VapidHelper.GenerateVapidKeys()` API from the WebPush package. The first authenticated request for a client's public VAPID key stores that client's settings in `livegen.client.authenticator_settings`:

```json
{
  "vapidPublicKey": "<public-key>",
  "vapidPrivateKeyEncrypted": "<AES-256-GCM ciphertext>",
  "vapidSubject": "mailto:security@example.com"
}
```

An Admin can set or rotate a specific client's VAPID settings through `PUT /api/Authenticator/settings`; the API encrypts the private key before persisting it and never returns it. Send that request only over HTTPS. The environment VAPID values are optional bootstrap defaults for clients without settings. The AES key must remain available to the API and must never be stored in PostgreSQL. The VAPID public-key endpoint requires an authenticated token containing the client's `ClientId` claim; users should sign in again after deployment to receive the updated token. Changing the AES key requires decrypting and re-encrypting both stored subscriptions and every client's encrypted VAPID private key before replacing it.

## User setup and operation

1. Deploy over HTTPS and install the LiveGen PWA on the phone.
2. Sign in once using the existing login flow.
3. Open **Settings → Authenticator Devices**, enter a device name, and choose **Enable push approvals**. Allow notifications.
4. On subsequent logins, enter the six-digit matching code shown by the portal into the phone's approval screen. Approve only requests you initiated; deny unexpected requests.
5. Revoke a lost phone from **Authenticator Devices**.

Accounts without a registered authenticator device retain the existing login behavior. Roll out enrollment before treating this feature as mandatory; enforcement for every account requires a separate account-recovery and mandatory-enrollment policy.

## Platform notes

- Push requires HTTPS, a supported browser, notification permission, and the production Angular service worker (the Angular development server disables service-worker registration).
- iOS users need a compatible installed Home Screen PWA and must grant notification permission.
- Do not put codes, approval tokens, or account credentials in notification text. Push delivery may be delayed or fail; an undelivered request fails closed and does not issue a portal session.
- Requests expire after two minutes. The server allows at most five login requests per account in fifteen minutes, limits approval-code attempts to five per device, and allows each request to be completed only once.
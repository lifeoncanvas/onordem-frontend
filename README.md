# Honour Your Mentor — App

The Expo / React Native app (web, iOS, Android) for Honour Your Mentor: tributes,
letters, photos, videos and voice notes, shared with the people who follow you.

## Run

```bash
npm install
npx expo start --web --port 8081
```

## Backend

The app talks to the Honour Your Mentor API (Spring Boot):

- On `localhost`, it uses `http://localhost:8080/api/v1`.
- On the live site, it uses the same origin: `https://onodem.com/api/v1`.
- To point it somewhere else, set `EXPO_PUBLIC_API_URL`, e.g. in a `.env` file:

  ```
  EXPO_PUBLIC_API_URL=https://your-api.example.com/api/v1
  ```

### Care Fund Razorpay integration

The Care Fund screen requires these backend endpoints before donations can be
completed. The frontend does not contain Razorpay secrets and records a
donation only after the backend reports a verified `paid` status.

- `POST /payments/razorpay/checkout` accepts
  `{ campaignId, amount, currency, donorName, message }` and returns
  `{ success: true, data: { paymentId, checkoutUrl } }`. The backend must
  create the Razorpay checkout using server-side credentials and persist a
  pending payment.
- `GET /payments/razorpay/{paymentId}/status` returns
  `{ success: true, data: { status } }`, where status is `pending`, `paid`,
  `failed`, or `cancelled`.
- Verify Razorpay signatures/webhooks on the server before setting a payment
  to `paid`. Never trust a browser redirect as proof of payment.

Those backend routes are not present in this frontend-only workspace yet. Until
they are deployed, the checkout will fail explicitly and no donation will be
recorded.

## Checks

```bash
npx tsc --noEmit
npx expo lint
```

## Build for web

```bash
npm run build:web
```

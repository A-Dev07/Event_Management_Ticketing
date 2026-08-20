# Deployment

Database → **MongoDB Atlas** · API → **Render** · Web → **Vercel**

All three have free tiers. Budget about 45 minutes end to end.

> **Order matters.** Atlas first (the API can't boot without it), then Render, then Vercel. The final CORS and Stripe steps need URLs that don't exist until the first two are live.

---

## 1. MongoDB Atlas

1. Create a free **M0** cluster at [cloud.mongodb.com](https://cloud.mongodb.com).
2. **Database Access** → add a user. Use a generated password and copy it now.
3. **Network Access** → add `0.0.0.0/0`.
   Render doesn't publish fixed egress IPs on the free tier, so an allowlist of specific addresses will break unpredictably. The database is still protected by credentials.
4. **Connect** → *Drivers* → copy the connection string, then:
   - replace `<password>` with the real password
   - **URL-encode it** if it contains `@ : / ? # [ ] %` — a raw `@` splits the URI and produces a confusing auth error
   - add the database name before the `?`:

```
mongodb+srv://eventhub:PASSWORD@cluster0.xxxxx.mongodb.net/eventhub?retryWrites=true&w=majority
```

---

## 2. Render (API)

**New** → **Web Service** → connect the repo.

| Setting | Value |
|---|---|
| Root Directory | `server` |
| Build Command | `npm ci` |
| Start Command | `node server.js` |
| Health Check Path | `/api/health` |

### Environment variables

Generate each secret with `openssl rand -base64 48` — three **different** values:

```
NODE_ENV=production
MONGO_URI=mongodb+srv://…/eventhub?retryWrites=true&w=majority
JWT_ACCESS_SECRET=<generated>
JWT_REFRESH_SECRET=<different generated>
TICKET_SECRET=<another generated>
CLIENT_URL=https://your-app.vercel.app
CURRENCY=inr

STRIPE_SECRET_KEY=sk_test_…
STRIPE_PUBLISHABLE_KEY=pk_test_…
STRIPE_WEBHOOK_SECRET=            # filled in at step 4

CLOUDINARY_CLOUD_NAME=…
CLOUDINARY_API_KEY=…
CLOUDINARY_API_SECRET=…

SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=587
SMTP_USER=…
SMTP_PASS=…
MAIL_FROM="EventHub <no-reply@yourdomain.com>"
```

`CLIENT_URL` is a placeholder until Vercel is deployed — come back and correct it.

The server refuses to start if a JWT secret is missing, under 32 characters, still the `.env.example` placeholder, or if the access and refresh secrets match. That's deliberate: a deployment running on a committed placeholder lets anyone who reads the repo mint admin tokens.

**Do not set `PORT`.** Render injects it.

---

## 3. Vercel (web)

**Add New** → **Project** → import the repo.

| Setting | Value |
|---|---|
| Framework Preset | Vite |
| Root Directory | `client` |
| Build Command | `npm run build` |
| Output Directory | `dist` |

Environment variables:

```
VITE_API_URL=https://your-api.onrender.com/api
VITE_STRIPE_PUBLISHABLE_KEY=pk_test_…
VITE_APP_NAME=EventHub
```

> Vite **inlines** `VITE_*` at build time. Changing one in the dashboard does nothing until you redeploy — and never put a secret here; anyone can read it in devtools. Only the *publishable* key belongs in this list.

`client/vercel.json` handles SPA routing, so a hard refresh on `/events/123` doesn't 404.

Now go back to Render and set `CLIENT_URL` to the real Vercel URL — **exact scheme, no trailing slash**. Anything else and CORS rejects every request.

---

## 4. Stripe webhook

Without this, payments succeed at Stripe and bookings stay `pending` forever. It is not optional.

1. Stripe Dashboard → **Developers** → **Webhooks** → **Add endpoint**
2. URL: `https://your-api.onrender.com/api/payments/webhook`
3. Events: `payment_intent.succeeded`, `payment_intent.payment_failed`, `payment_intent.canceled`, `charge.refunded`
4. Copy the **signing secret** (`whsec_…`) into `STRIPE_WEBHOOK_SECRET` on Render and redeploy.

The endpoint returns `503` until that secret is set — it refuses to trust unverifiable events rather than accepting them.

---

## 5. Seed production data

The seed script **refuses to run with `NODE_ENV=production`** — it wipes and rewrites accounts.

To create the 14 categories on a live database, run it locally with the Atlas URI:

```bash
cd server
MONGO_URI="<atlas-uri>" NODE_ENV=development npm run seed
```

Then **change the demo passwords immediately**, or delete the demo accounts. They're published in this repo.

---

## 6. Verify

```bash
curl https://your-api.onrender.com/api/health
```

Then, on the live site: register → book → pay with `4242 4242 4242 4242` → confirm the ticket email arrives.

Checks that catch the common breakages:

- [ ] `/api/health` returns 200
- [ ] Sign in, **hard refresh** — still signed in *(proves the cross-site refresh cookie works)*
- [ ] Events load on the home page *(proves CORS)*
- [ ] Booking flips `pending → confirmed` *(proves the webhook)*
- [ ] Stripe Dashboard → Webhooks shows **200s**, not 4xx
- [ ] Ticket email arrives with a QR
- [ ] PDF downloads and the QR scans
- [ ] Uploading an event image returns a `res.cloudinary.com` URL

---

## Things that will bite you

**Render cold starts.** Free services sleep after ~15 minutes idle; the next request takes ~50 seconds. Not a bug. Stripe retries webhooks with backoff, so a sleeping server self-heals — the confirmation email just lags. A cron ping every 10 minutes, or the paid tier, removes it.

**Cookies across sites.** Vercel and Render are different domains, so the refresh cookie needs `SameSite=None; Secure`. `config/env.js` sets that automatically when `NODE_ENV=production`. If sessions die on refresh in production but work locally, `NODE_ENV` is wrong.

**CORS.** `CLIENT_URL` must match the Vercel origin exactly. A blocked origin returns `403 CORS_BLOCKED` with the offending origin in the message — read it rather than guessing.

**Atlas auth failures.** Almost always an un-encoded password, or the database name missing from the URI.

**Gmail SMTP.** Rate-limits and trips security blocks on transactional mail. Brevo or Resend are free and far more reliable.

**Vercel env changes need a redeploy.** They're baked into the bundle at build time.

---

## Custom domains

Add the domain in Vercel, then update `CLIENT_URL` on Render and the Stripe webhook URL. Both are easy to forget, and both break silently.

## Going live with real payments

Swap the Stripe test keys for live ones, create a **new webhook endpoint in live mode** (the signing secret is different), and re-run the verification checklist. Test-mode webhooks do not fire for live payments.

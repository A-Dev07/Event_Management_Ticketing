# EventHub API Contract

**Base URL:** `http://localhost:5000/api` (dev) · `https://<render-app>.onrender.com/api` (prod)

This is the agreement between frontend and backend. Frontend can build against it before endpoints exist. Backend implements to match. **Changing a shape here requires telling the other side first.**

---

## Response envelope

Every response, success or failure, uses this shape.

**Success**
```json
{
  "success": true,
  "data": { },
  "message": "Event created successfully",
  "meta": { "page": 1, "limit": 12, "total": 143, "totalPages": 12 }
}
```
`meta` appears only on paginated list endpoints.

**Error**
```json
{
  "success": false,
  "message": "Not enough seats available",
  "errors": [{ "field": "quantity", "message": "Only 3 seats remain" }],
  "code": "INSUFFICIENT_SEATS"
}
```
`errors` appears only on validation failures (422).

### Status codes

| Code | Meaning |
|---|---|
| 200 | OK |
| 201 | Created |
| 400 | Malformed request |
| 401 | Missing/invalid/expired access token |
| 403 | Authenticated but wrong role, or not the owner |
| 404 | Not found |
| 409 | Conflict (duplicate email, already booked, already checked in) |
| 422 | Validation failed — `errors[]` populated |
| 429 | Rate limited |
| 500 | Server error |

---

## Authentication

Access token (JWT, 15 min) returned in the response body — frontend keeps it **in memory**, not localStorage.
Refresh token (7 days) set as an **httpOnly cookie** — never readable by JS.

Authenticated requests send:
```
Authorization: Bearer <accessToken>
```

On `401`, the axios interceptor calls `POST /auth/refresh` once, retries the original request, and logs out if that also fails.

### `POST /auth/register`
```json
// request
{ "name": "Asha Rao", "email": "asha@example.com", "password": "Secret@123", "phone": "9876543210", "role": "user" }
```
`role` accepts `user` or `organizer` only. Sending `admin` returns 403.
```json
// 201
{ "success": true, "data": { "user": { "_id": "...", "name": "Asha Rao", "email": "asha@example.com", "role": "user", "avatar": null }, "accessToken": "eyJ..." }, "message": "Registration successful" }
```

### `POST /auth/login`
```json
{ "email": "asha@example.com", "password": "Secret@123" }
```
Returns the same shape as register. `401` on bad credentials — deliberately identical message for wrong email and wrong password, so the endpoint can't be used to discover which addresses are registered.

### `POST /auth/refresh`
No body; reads the httpOnly cookie. Returns `{ "accessToken": "..." }`. `401` if missing/expired.

### `POST /auth/logout`
Clears the refresh cookie. `200` always.

### `POST /auth/forgot-password` → `{ "email": "..." }`
Always returns `200` even if the address is unknown — otherwise it leaks who has an account.

### `POST /auth/reset-password` → `{ "token": "...", "password": "New@123" }`

### `GET /auth/me` · auth required
Returns the current user.

---

## Users

### `GET /users/profile` · auth
### `PUT /users/profile` · auth
`multipart/form-data` with an `avatar` file when changing the picture; otherwise JSON. Both hit the same handler.
```json
{ "name": "Asha Rao", "phone": "9876543210" }
```
Only `name`, `phone` and `avatar` are assignable — unknown keys are stripped, so sending `"role": "admin"` here does nothing.

### `PUT /users/password` · auth
```json
{ "currentPassword": "Secret@123", "newPassword": "Newer@456" }
```

### `GET /users` · admin
Query: `?page=1&limit=20&role=organizer&search=asha`

### `PATCH /users/:id/status` · admin → `{ "isActive": false }`
### `DELETE /users/:id` · admin

---

## Events

### `GET /events` · public
Query parameters — all optional, combinable:

| Param | Example | Notes |
|---|---|---|
| `page` / `limit` | `?page=2&limit=12` | default 1 / 12 |
| `search` | `?search=jazz` | text index on title + description |
| `category` | `?category=music` | slug |
| `location` | `?location=Pune` | |
| `minPrice` / `maxPrice` | `?minPrice=0&maxPrice=500` | |
| `startDate` / `endDate` | `?startDate=2026-08-01` | ISO |
| `isFree` | `?isFree=true` | |
| `upcoming` | `?upcoming=true` | date >= now |
| `featured` | `?featured=true` | homepage "Featured Events" |
| `near` | `?near=18.52,73.85&radius=25` | `"lat,lng"` + km (default 25, max 500) |
| `sort` | `?sort=-date` | `date`, `-date`, `price`, `-price`, `createdAt`, `-createdAt`, `-popularity`, `-rating` |

`sort` is a fixed whitelist — any other value returns `422`, rather than being passed through to the database.

With `search` and no explicit `sort`, results come back by **text relevance** (title weighted 5× description). Otherwise the default is soonest-first.

Only `status: "approved"` events are returned to the public.

```json
{
  "success": true,
  "data": [{
    "_id": "665f...", "title": "Sunburn Arena", "slug": "sunburn-arena",
    "category": { "_id": "...", "name": "Music", "slug": "music" },
    "image": "https://res.cloudinary.com/.../sunburn.jpg",
    "location": "Pune", "venue": "Phoenix Mall Grounds",
    "coordinates": { "lat": 18.5604, "lng": 73.9089 },
    "date": "2026-08-14T00:00:00.000Z", "time": "18:00",
    "price": 799, "totalSeats": 500, "availableSeats": 143,
    "organizer": { "_id": "...", "name": "Live Events Co", "avatar": null },
    "status": "approved", "avgRating": 4.6, "reviewCount": 38,
    "createdAt": "2026-07-01T09:12:00.000Z"
  }],
  "meta": { "page": 1, "limit": 12, "total": 143, "totalPages": 12 }
}
```

### `GET /events/:idOrSlug` · public
Same object plus `description`, `images[]`, and the 5 most recent reviews.

### `POST /events` · organizer|admin
`multipart/form-data`, field `image` (≤5MB, jpg/png/webp). Created as `status: "pending"` — an organizer cannot self-approve.

Fields: `title`, `description` (20+ chars), `category` (ObjectId), `location`, `venue`, `date` (must be future), `time` (`HH:MM`, 24h), `price` (whole rupees, 0 = free), `totalSeats`, and optional `lat` / `lng`.

Uploads are checked by **magic bytes**, not the declared mimetype — renaming `payload.exe` to `.jpg` returns `400 INVALID_FILE_CONTENT`.

> Unapproved events return `404` to everyone except their organizer and admins, so pending submissions can't be read by guessing a slug.

### `PUT /events/:id` · owner|admin
### `DELETE /events/:id` · owner|admin
`409` if confirmed bookings exist — cancel those first.

Response adds virtuals: `soldSeats`, `isSoldOut`, `isFree`, `isPast`.

**Changing capacity.** `totalSeats` moves `availableSeats` by the delta, preserving tickets already sold. Reducing capacity below the number sold returns `409 CAPACITY_BELOW_SOLD`.

**Material edits reset approval.** If an organizer changes the `title`, `description`, `category` or `image` of an *approved* event, it returns to `pending` and needs re-approval — otherwise an innocuous event could be approved and then rewritten. Price and seat changes do **not** trigger re-review. Admin edits never reset the status.

### `GET /events/organizer/mine` · organizer
All own events regardless of status. Accepts every filter above plus `?status=pending`.

### `GET /events/admin/all` · admin
Every event from every organizer — the approval queue. Same filters, plus `?status=`.

### `PATCH /events/:id/status` · admin
```json
{ "status": "approved" }
{ "status": "rejected", "rejectionReason": "Venue details are incomplete" }
```
`rejectionReason` is **required** when rejecting (`422` without it) and is cleared on approval.

### `GET /categories` · public
`?withCounts=true` adds `eventCount` — approved upcoming events per category, for the homepage.

### `POST /categories` · admin → `{ name, description?, icon?, color? }`
### `PUT /categories/:id` · admin
### `DELETE /categories/:id` · admin
`409 CATEGORY_IN_USE` if any event references it.

---

## Bookings

### `POST /bookings` · auth
```json
{ "eventId": "665f...", "quantity": 2, "couponCode": "EARLY20" }
```
Creates a `pending` booking and **atomically reserves seats**. `409 INSUFFICIENT_SEATS` if not enough remain.

```json
// 201
{ "success": true, "data": {
  "booking": { "_id": "77a1...", "ticketId": "EVH-8F3K2M", "quantity": 2,
    "subtotal": 1598, "discount": 320, "totalAmount": 1278,
    "paymentStatus": "pending", "bookingStatus": "pending",
    "expiresAt": "2026-08-01T10:15:00.000Z" },
  "clientSecret": "pi_3Ox..._secret_...",
  "requiresPayment": true,
  "expiresAt": "2026-08-01T10:15:00.000Z"
} }
```

`clientSecret` feeds Stripe Elements directly.

> **Booking is NOT confirmed here.** Only the Stripe webhook confirms it. The frontend must poll `GET /bookings/:id` or show a pending state after payment — never assume success from the redirect.

**Seats are held for 15 minutes.** `expiresAt` says until when. If payment isn't completed the booking flips to `expired` and the seats return to sale — so the checkout page should show a countdown and stop accepting payment once it lapses.

**Free events skip payment.** When `totalAmount` is 0 the booking comes back already `confirmed` with `clientSecret: null` and `requiresPayment: false`. Send the user straight to their ticket; do not open Stripe.

**Other rejections:** `400 OWN_EVENT` (an organizer booking their own event), `400 EVENT_PAST`, `400 EVENT_NOT_APPROVED`, `400 COUPON_ALREADY_USED`, `400 COUPON_NOT_APPLICABLE`.

### `GET /bookings/my` · auth
Query: `?status=confirmed&page=1`

### `GET /bookings/:id` · owner|admin
Poll this after payment until `bookingStatus` becomes `confirmed`.

### `DELETE /bookings/:id` · owner
Cancels and releases seats. Optional body: `{ "reason": "Plans changed" }`.

`409 CANCELLATION_WINDOW_CLOSED` within 24h of the event, `409 ALREADY_CANCELLED` if it's already gone. Admins can cancel outside the window (for a cancelled event or a support request).

Seats are released exactly once — concurrent cancels and the expiry sweeper cannot double-release.

### `GET /bookings/:id/ticket.pdf` · owner | event organizer | admin
Streams `application/pdf` — **fetch as a blob, not JSON**. Generated on demand, never stored.

`400 NOT_CONFIRMED` unless the booking is confirmed.

```js
const res = await api.get(`/bookings/${id}/ticket.pdf`, { responseType: 'blob' });
```

### `GET /bookings/:id/qr` · owner | event organizer | admin
The QR as a data URL, for showing a ticket on screen without downloading the PDF.
```json
{ "success": true, "data": { "qrDataUrl": "data:image/png;base64,…", "ticketId": "EVH-8F3K2M", "checkedIn": false } }
```

### `POST /bookings/:id/resend` · owner | admin
Re-sends the confirmation email. Always `200` — a mail outage is reported in the message, not as a failure.

### `GET /bookings/event/:eventId` · owner(organizer)|admin
Attendee list for an event. `meta.stats` carries `{ tickets, revenue, checkedIn }`.

### `POST /bookings/verify` · event organizer | admin
```json
{ "token": "<string read from the QR>" }
```
```json
{ "success": true, "data": { "valid": true, "booking": { "ticketId": "EVH-8F3K2M", "quantity": 2, "checkedInAt": "…", "user": { "name": "Asha Rao", "email": "…" }, "event": { "title": "…", "date": "…" } } },
  "message": "Admitted — 2 ticket(s) for Asha Rao" }
```

**How ticket security works.** The QR encodes an **HMAC-signed token**, never a raw booking id — ObjectIds are partly a timestamp plus a counter, so encoding one would let anyone holding a valid ticket guess neighbouring ids and walk in. Two independent checks run on every scan: the signature proves this server minted the token, and a database read proves the ticket is still valid.

| Situation | Response |
|---|---|
| Valid, first scan | `200` — admitted |
| Same ticket scanned again | `409 ALREADY_CHECKED_IN` (with the time of first use) |
| Tampered or forged signature | `400 INVALID_TICKET` |
| Raw booking id used as a token | `400 INVALID_TICKET` |
| Booking cancelled or unconfirmed | `400 NOT_CONFIRMED` |
| Organizer scanning someone else's event | `403 NOT_YOUR_EVENT` |

**Check-in is single-use and atomic.** Concurrent scans of one ticket at multiple gates result in exactly one admission — a screenshotted or forwarded ticket is worthless after its first use.

**One booking is one QR** admitting `quantity` people, checked in once. The response reports the quantity so gate staff know how many to let through.

---

## Payments

### `POST /payments/create-intent` · auth → `{ "bookingId": "77a1..." }`
Returns `{ "clientSecret": "..." }`. Normally unnecessary — `POST /bookings` already returns one. Use to retry a failed or timed-out payment.

`409 ALREADY_PAID` if the booking is settled, `409 BOOKING_INACTIVE` if it was cancelled or expired.

### `POST /payments/webhook` · Stripe only
Raw body, `Stripe-Signature` header. **Not called by the frontend.**

| Event | Effect |
|---|---|
| `payment_intent.succeeded` | confirm booking, mark paid, bump counters *(Module 7: QR + PDF + email)* |
| `payment_intent.payment_failed` | cancel booking, release seats |
| `payment_intent.canceled` | same as failed |
| `charge.refunded` | mark refunded; full refunds release seats |

**Every handler is idempotent.** Stripe guarantees at-least-once delivery and retries for up to three days, so duplicate deliveries are normal — they return `already_fulfilled` and change nothing.

**Response codes matter to Stripe:** `2xx` stops retries (used even for events we can never act on), `5xx` asks for a retry (used only for genuine infrastructure failures), `400` for a bad signature — not retryable, and worth alerting on.

**Edge cases handled:**
- *Paid after the 15-minute hold expired* → seats are reclaimed if still free; if the event sold out in the meantime, the payment is **refunded** rather than overselling the venue.
- *Paid after the booking was cancelled* → refunded automatically.
- *A stale `payment_failed` arriving after a success* → ignored, so out-of-order delivery can't cancel a paid ticket.

### `POST /payments/simulate` · development only
Drives the same fulfilment code without Stripe: `{ "bookingId": "...", "outcome": "succeeded" | "failed" }`.

Returns **404 in production, and whenever real Stripe keys are configured** — it can never bypass a live payment.

### `GET /payments/my` · auth
### `GET /payments` · admin
`meta` includes `grossRevenue`, `refunded`, and a per-status `summary`.

---

## Reviews · Wishlist · Coupons

### `POST /events/:id/reviews` · auth
```json
{ "rating": 5, "comment": "Brilliant sound." }
```
`403` unless the user has a confirmed booking for that event. `409` if already reviewed.

### `GET /events/:id/reviews` · public — paginated
### `DELETE /reviews/:id` · owner|admin

### `GET /wishlist` · auth
### `POST /wishlist/:eventId` · auth — toggles, returns `{ "wishlisted": true }`

### `POST /coupons/validate` · auth
```json
{ "code": "EARLY20", "eventId": "665f...", "quantity": 2 }
```
```json
{ "success": true, "data": { "valid": true, "discount": 320, "type": "percentage", "value": 20 } }
```

---

## Reports & Analytics

### `GET /reports/organizer` · organizer
`?from=2026-01-01&to=2026-12-31`
```json
{ "success": true, "data": {
  "totals": { "revenue": 284500, "ticketsSold": 1240, "events": 12, "avgRating": 4.4 },
  "monthlySales": [{ "month": "2026-01", "revenue": 24000, "tickets": 110 }],
  "topEvents": [{ "_id": "...", "title": "Sunburn Arena", "tickets": 357, "revenue": 285243 }]
} }
```

### `GET /reports/admin` · admin
Adds `userGrowth[]`, `bookingsByStatus`, `revenueByCategory[]`, `platformFees`.

### `GET /reports/export?type=bookings&format=csv` · organizer|admin
Returns `text/csv`.

---

## Rate limits

| Scope | Limit |
|---|---|
| `/auth/login`, `/auth/register` | 5 per 15 min per IP |
| `/auth/forgot-password` | 3 per hour per IP |
| everything else | 100 per 15 min per IP |

Exceeding returns `429` with a `Retry-After` header.

---

## Notes for the frontend

- **Never trust the payment redirect.** Confirm via `GET /bookings/:id`.
- **Access token lives in memory.** It's gone on refresh — that's intended; `POST /auth/refresh` restores the session from the cookie on app boot.
- **Send `withCredentials: true`** on every axios call, or the refresh cookie never travels.
- **Prices are whole rupees everywhere in this API.** `"price": 799` means ₹799, `"totalAmount": 1278` means ₹1278. Display them as-is — no division.

  Stripe is the exception: it requires the smallest currency unit (paise). That ×100 conversion happens in exactly one place — `server/services/stripe.service.js` — and never leaks into the API or the frontend. If you find yourself multiplying by 100 anywhere else, something is wrong.

  Consequence: prices must be integers. No `₹99.50` tickets. If fractional pricing is ever needed, the whole API switches to paise at once, not piecemeal.

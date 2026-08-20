# Team Ownership Map

Five people, one repo. The rule that keeps this from turning into constant merge conflicts:

> **Only edit files in your own column.** If you need a change in someone else's area, ask them — don't reach across.

---

## Who owns what

### BE1 — Backend: Core, Auth, Users, Events

```
server/config/
server/middleware/
server/models/       User.js  Category.js  Event.js  Review.js  Wishlist.js  Notification.js
server/controllers/  auth.controller.js  user.controller.js  event.controller.js  review.controller.js
server/routes/       auth.routes.js  user.routes.js  event.routes.js  review.routes.js
server/services/     cloudinary.service.js
server/utils/
```

### BE2 — Backend: Bookings, Payments, Tickets

```
server/models/       Booking.js  Payment.js  Coupon.js
server/controllers/  booking.controller.js  payment.controller.js  report.controller.js
server/routes/       booking.routes.js  payment.routes.js  report.routes.js
server/services/     stripe.service.js  qr.service.js  pdf.service.js  mail.service.js
```

### FE1 — Frontend: Public site & design system

```
client/src/layouts/
client/src/context/
client/src/hooks/
client/src/services/
client/src/components/     (shared: EventCard, Loader, Pagination, Modal, SearchBar, ...)
client/src/pages/public/   Home  Events  EventDetails  About  Contact  Login  Register  ...
client/src/index.css       the design system
```

### FE2 — Frontend: Booking UI & dashboards

```
client/src/pages/user/         Dashboard  Profile  MyTickets  BookingHistory  PaymentHistory  Checkout
client/src/pages/organizer/    Dashboard  CreateEvent  EditEvent  TicketList  Analytics  Revenue  ScanQR
client/src/pages/admin/        Dashboard  Users  Organizers  Events  Payments  Reports  Settings
client/src/components/dashboard/
client/src/components/charts/
```

### DEV — Docker, CI, deployment

```
Dockerfile*  docker-compose*.yml  .dockerignore
.github/workflows/
nginx/
scripts/seed.js
.env.example  (both)
README.md
```

---

## Shared files — handle with care

These four are the only files multiple people need. They were written **completely in Module 0**, with every route and nav item already declared, so later work is adding one line — not restructuring.

| File | Why it's shared |
|---|---|
| `server/app.js` | every router mounts here |
| `client/src/App.jsx` | every page route declared here |
| `client/src/components/dashboard/DashboardSidebar.jsx` | nav for all three roles |
| `server/models/index.js` | barrel export |

**Protocol when you must touch one:**
1. `git pull` first
2. Change only your line
3. Commit that change **alone**, with a message like `chore(routes): mount booking router`
4. Push immediately — don't let it sit in your branch for a day

A conflict in a shared file is then a one-line conflict, resolved in seconds.

---

## The docs

| File | What it's for |
|---|---|
| `docs/API.md` | the frontend↔backend contract — every endpoint and shape |
| `docs/DEPLOYMENT.md` | Atlas → Render → Vercel, step by step |
| `docs/TEAM.md` | this file — ownership and workflow |

## The API contract

`docs/API.md` is the agreement between frontend and backend. Frontend builds against it before the endpoint exists; backend implements to match it.

**If you need to change a shape, tell the other side before you write the code.** A silent rename of a response field is the single most common way a day gets lost on this kind of project.

Every response uses the same envelope:

```json
{ "success": true, "data": {}, "message": "", "meta": { "page": 1, "total": 0 } }
```

---

## Daily workflow

```bash
git pull                                     # always start here
git checkout -b feat/be1-event-search        # branch per feature
# ... work ...
git add -A
git commit -m "feat(events): add category filter"
git push -u origin feat/be1-event-search     # open a PR
```

Branch naming: `feat/<owner>-<what>`, e.g. `feat/fe2-organizer-charts`, `fix/be2-webhook-raw-body`.

Commit style: `type(scope): message` — `feat`, `fix`, `chore`, `docs`, `refactor`, `test`.

---

## Getting started (everyone, first day)

```bash
git clone <repo-url>
cd eventhub
cp server/.env.example server/.env
cp client/.env.example client/.env
docker compose up -d mongo         # local MongoDB on :27017
npm run install:all
npm run seed                       # demo accounts
npm run dev                        # server :5000, client :5173
```

Demo logins after seeding:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@eventhub.test` | `Admin@123` |
| Organizer | `organizer@eventhub.test` | `Organizer@123` |
| User | `user@eventhub.test` | `User@123` |

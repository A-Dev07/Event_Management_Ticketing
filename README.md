# EventHub

Event management and ticketing platform — browse events, book tickets, pay with Stripe, get a QR e-ticket by email.

Built with the MERN stack by a team of five. See **[docs/TEAM.md](docs/TEAM.md)** for who owns what and **[docs/API.md](docs/API.md)** for the API contract.

---

## Quick start

Requires **Node 20+** and **Docker**.

```bash
git clone <repo-url>
cd eventhub

cp server/.env.example server/.env
cp client/.env.example client/.env

# Generate the three required secrets and paste them into server/.env
openssl rand -base64 48   # JWT_ACCESS_SECRET
openssl rand -base64 48   # JWT_REFRESH_SECRET  (must differ from the above)
openssl rand -base64 48   # TICKET_SECRET

docker compose up -d mongo    # MongoDB on :27017
npm install                   # root tooling
npm run install:all           # server + client dependencies
npm run seed                  # demo accounts
npm run dev                   # API :5000 · web :5173
```

Open **http://localhost:5173**. Check the API with **http://localhost:5000/api/health**.

### Demo accounts

| Role | Email | Password |
|---|---|---|
| Admin | `admin@eventhub.test` | `Admin@123` |
| Organizer | `organizer@eventhub.test` | `Organizer@123` |
| User | `user@eventhub.test` | `User@123` |

---

## Everything runs without credentials

Stripe, Cloudinary and email each degrade to a **stub mode** when their keys are blank — uploads return a placeholder URL, emails print to the console, payments simulate success. The server prints which are live at boot:

```
integrations  stripe:stub  cloudinary:stub  mail:live
```

So a new team member is productive in minutes, and only the person wiring up payments needs Stripe keys.

---

## Commands

| Command | Does |
|---|---|
| `npm run dev` | API + web with hot reload |
| `npm run dev:server` / `dev:client` | just one side |
| `npm run build` | production client build |
| `npm run seed` | reset demo data |
| `npm run db:up` / `db:down` | start/stop MongoDB |
| `npm run db:reset` | wipe the database volume |
| `npm run lint` | lint both apps |

Inspect the database at **http://localhost:8081**:

```bash
docker compose --profile tools up -d mongo-express
```

Run the whole stack in containers:

```bash
docker compose --profile full up
```

---

## Project layout

```
eventhub/
├── client/            React 19 + Vite + Tailwind v4
│   └── src/
│       ├── components/   shared UI · dashboard/ · charts/
│       ├── pages/        public/ · user/ · organizer/ · admin/
│       ├── layouts/      PublicLayout · DashboardLayout
│       ├── context/      AuthContext
│       └── services/     axios instance + API wrappers
├── server/            Express + Mongoose
│   ├── config/           env validation · db connection
│   ├── models/           Mongoose schemas
│   ├── controllers/      request handlers
│   ├── middleware/       auth · RBAC · validation · errors
│   ├── routes/           route definitions
│   └── services/         stripe · cloudinary · mail · pdf · qr
└── docs/
    ├── API.md            the frontend↔backend contract
    └── TEAM.md           ownership map and workflow
```

---

## Tech

**Frontend** — React 19, Vite 6, React Router 7, Tailwind CSS 4, Axios, Framer Motion, Chart.js, Stripe Elements, Leaflet, React Toastify

**Backend** — Express, Mongoose 8, JWT (access + refresh), bcrypt, Zod, Multer + Cloudinary, Stripe, PDFKit, QRCode, Nodemailer, Helmet, rate limiting

**Infrastructure** — MongoDB Atlas · Render (API) · Vercel (web) · Docker

---

## Features

**Attendees** — browse and search events, filter by category/city/price/date, book tickets, pay by card, get a QR + PDF e-ticket by email, cancel eligible bookings, save events to a wishlist, and review events they attended.

**Organizers** — create and edit events, upload banner images, track sales and revenue with charts, view and export attendee lists, and scan tickets at the door.

**Admins** — approve or reject submitted events, manage users and organizers, see platform-wide analytics, review every payment, manage categories and coupons, and export CSV reports.

## How a few things work

**Auth.** Short-lived access token held in JS memory; refresh token in an httpOnly cookie. Nothing is stored in `localStorage`, so an XSS can't walk off with a long-lived session. On reload the app trades the cookie for a fresh access token.

**Payments.** A booking is confirmed by the **Stripe webhook**, never by the browser redirect. Close the tab mid-payment and the ticket still arrives.

**Seats.** Reserved with a single atomic guarded update, so two people clicking "book" on the last seat can't both succeed.

**Tickets.** The QR encodes an HMAC-signed token rather than a booking ID, so tickets can't be forged by guessing. Check-in is single-use and atomic — a screenshot won't scan twice, even at two gates simultaneously.

**Seat holds expire.** A pending booking holds its seats for 15 minutes, then a sweeper returns them to sale. Without it, every abandoned checkout would permanently remove seats.

**Reviews require attendance.** Only someone with a confirmed booking can review an event, and reviews from people whose ticket was actually scanned are marked *Attended*.

---

## Deployment

Database → MongoDB Atlas · API → Render · Web → Vercel.

Full walkthrough in **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)** — about 45 minutes end to end.

`render.yaml` and `client/vercel.json` make the configuration reproducible; `docker-compose.prod.yml` covers self-hosting on a single VPS instead.

Two things that catch people out:

- **CORS + cookies.** `CLIENT_URL` on Render must exactly match the Vercel URL — scheme, no trailing slash. Cross-site cookies also need `SameSite=None; Secure`, which the config sets automatically when `NODE_ENV=production`.
- **Render cold starts.** Free services sleep after ~15 minutes idle, so the first request takes ~50 seconds. Stripe retries webhooks, so nothing is lost — the confirmation email just lags.

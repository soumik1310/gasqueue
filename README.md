# GasQueue

A MERN web app for LPG cylinder distributors. It predicts when each household will run out of gas, alerts the distributor (and the customer) before it happens, plans the shortest delivery route, and writes a daily AI briefing.

<!-- Add a screenshot or GIF here: ![GasQueue dashboard](docs/dashboard.png) -->
<!-- Live demo: https://your-deployed-url -->

## The problem

Small LPG distributors track refills in notebooks. They find out a household is out of gas when the customer calls, and they drive deliveries in whatever order the calls came in. GasQueue replaces that with predictions, early alerts, and optimised routes.

## Features

- **Run-out prediction** — estimates each household's next refill date and labels it Overdue, Urgent, Due Soon, Safe, or No data.
- **Daily alerts** — a scheduled job creates an in-app alert when a household enters its alert window, and emails the customer a reminder if their email is on file.
- **Route planning** — pick up to 30 households and get a depot-to-depot delivery order, with the distance saved compared to going by urgency order.
- **Stock planning** — counts the cylinders needed in the next 7 days (domestic and commercial separately) and checks them against current stock.
- **AI morning briefing** — a short plain-text summary of who is overdue, which area needs the most attention, and whether stock covers the week.
- **Household management** — add, edit and delete households with a map location picker, log refills, and set per-household alert lead times.
- **Per-distributor accounts** — JWT auth in an httpOnly cookie; every query is scoped to the logged-in distributor.

## How it works

**Prediction (`server/services/prediction.js`)**
The refill cycle comes from three tiers, used in this order:

1. The household's own history: the mean gap between refills, once there are at least 3 refills.
2. The distributor's own estimate for that household.
3. A researched default per cylinder type (domestic 14.2 kg, commercial 19 kg).

Run-out date = last refill + cycle length. Status thresholds: overdue below 0 days left, urgent at 3 days or fewer, due soon at 7 days or fewer.

**Routing (`server/services/routing.js`, `osrm.js`)**
The route order comes from the public OSRM `trip` API (a road-network solver). The "distance saved" figure compares the OSRM order against visiting households in urgency order, using Haversine straight-line distance for both.

**AI briefing (`server/services/briefing.js`, `ai.js`)**
The prediction engine computes each household's status. That JSON goes to Groq (Llama 3.3 70B by default), which writes the briefing. Responses are cached per distributor by a hash of the input, so the same data never triggers a second API call.

## Tech stack

| Layer | Tools |
| --- | --- |
| Frontend | React 19, Vite, React Router, Axios, Leaflet / React-Leaflet |
| Backend | Node.js, Express 5, Mongoose |
| Database | MongoDB |
| Auth | JWT, bcryptjs, cookie-parser |
| Jobs | node-cron |
| Integrations | OSRM (routing), Groq (AI briefing), Brevo (email), Cloudinary |
| Testing | Node's built-in test runner |

## Project structure

```
GasQueue/
├── client/                 # React + Vite frontend
│   └── src/
│       ├── pages/          # Overview, Households, RoutePage, Inventory, Settings, Auth, About
│       ├── components/     # MapView, BriefingCard, AlertsBell, HouseholdDetail, modals
│       ├── api.js          # Axios instance
│       └── AuthContext.jsx
└── server/
    ├── index.js            # Express app entry
    ├── routes/             # auth, households, route, alerts, briefing, settings, defaults
    ├── models/             # Supplier, Household, Alert
    ├── services/           # prediction, routing, osrm, stock, briefing, ai, email
    ├── jobs/alertJob.js    # daily alert cron
    ├── middleware/auth.js  # JWT guard
    └── tests/
```

## Getting started

### Prerequisites

- Node.js 18+
- A MongoDB database (local or Atlas)
- Optional: Groq, Brevo and Cloudinary keys (the app runs without them, minus AI briefing and email)

### 1. Clone

```bash
git clone https://github.com/soumik1310/gasqueue.git
cd gasqueue
```

### 2. Backend

```bash
cd server
npm install
```

Create `server/.env`:

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=a_long_random_string

# Optional
GROQ_API_KEY=
GROQ_MODEL=llama-3.3-70b-versatile
BREVO_API_KEY=
MAIL_FROM=
MAIL_FROM_NAME=GasQueue
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
OSRM_URL=https://router.project-osrm.org
```

```bash
npm run dev
```

The API runs on `http://localhost:5000`.

### 3. Frontend

```bash
cd client
npm install
npm run dev
```

The app runs on `http://localhost:5173`. To point it at a deployed API, set `VITE_API_URL` (it defaults to `http://localhost:5000/api`).

### 4. First use

1. Register a distributor account.
2. Open **Settings** and set your depot location and stock.
3. Add households in **Households** and log their refills.

## API overview

All routes except `auth` and `defaults` require a logged-in distributor.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/api/auth/register`, `/login`, `/logout` | Account and session |
| GET | `/api/auth/me`, `/session` | Current distributor |
| GET | `/api/defaults` | Default refill cycles per cylinder type |
| GET / POST | `/api/households` | List (with filters) and create |
| GET / PUT / DELETE | `/api/households/:id` | Read, update, remove |
| POST | `/api/households/:id/refills` | Log a refill |
| GET | `/api/households/summary` | Status counts |
| POST | `/api/route/plan` | Plan a delivery route for selected households |
| GET | `/api/alerts` | List alerts |
| PATCH | `/api/alerts/:id/read` | Mark an alert read |
| POST | `/api/alerts/run-now` | Run the alert check manually |
| GET | `/api/briefing` | AI morning briefing |
| GET | `/api/settings`, `/api/settings/stock` | Distributor settings and stock plan |
| PUT | `/api/settings` | Update settings |

## Tests

```bash
cd server
npm test
```

Covers the prediction engine, routing maths, stock planning and briefing input.

## Roadmap

- Customer-facing portal for refill requests
- Proof-of-delivery photos (Cloudinary)
- Capacity-aware multi-trip routing

## Author

**Soumik Sarkar** — [GitHub](https://github.com/soumik1310) · [LinkedIn](https://linkedin.com/in/soumik-sarkar-853979416)

## License

ISC

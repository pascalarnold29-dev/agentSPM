# Restaurant QR Ordering App

A lightweight MVP that lets restaurants upload a menu, generate table QR links, and receive customer orders digitally.

## What this app does

- **Admin flow** (`/admin`): Restaurant creates a menu with item options and number of tables.
- **QR flow**: For each table, the app generates a customer menu URL and a QR code image.
- **Customer flow** (`/menu?restaurant=<id>&table=<number>`): Customer scans QR, picks items/options, and places an order.
- **Kitchen/waitress flow** (`/kitchen`): Staff views incoming table orders and marks them as served.

## Major architecture decisions

1. **Simple Node.js HTTP server without external runtime dependencies**
   - Keeps setup friction low and makes local/demo deployment easy.
   - API + static frontend served from one process.

2. **File-based persistence (`data/store.json`) for MVP speed**
   - Fast to develop and easy to inspect.
   - Can be replaced with PostgreSQL/MySQL in production while preserving endpoint contract.

3. **Single-page multi-role UI**
   - One frontend codebase with route-based views for admin, customer, and kitchen.
   - Reduces complexity for first iteration.

4. **QR codes generated via external image endpoint**
   - Avoids shipping a local QR encoder library in the MVP.
   - Production recommendation: generate QR codes locally or pre-generate assets to avoid external dependency.

## API endpoints

- `GET /api/restaurants`
- `POST /api/restaurants`
- `GET /api/restaurants/:id`
- `POST /api/orders`
- `GET /api/orders?restaurantId=<id>`
- `PATCH /api/orders/:id`

## Run locally

```bash
npm start
```

Then open:
- `http://localhost:3000/admin`
- `http://localhost:3000/kitchen`

## Recommended next steps (production hardening)

- Authentication and role-based access (owner/staff).
- Replace file storage with SQL DB + migrations.
- Real-time kitchen updates (WebSocket/SSE).
- Payment integrations.
- Multi-language and accessibility improvements.
- Menu editor with forms instead of raw JSON.

## Clarifications that would help refine requirements

1. Should customers be able to pay in-app, or only place orders?
2. Do you need multiple branches/locations per restaurant account?
3. Should kitchen updates be real-time (without refresh) by default?
4. Do you need POS integration (e.g., Toast, Square, Lightspeed)?
5. Is offline capability required for poor-connectivity venues?

# FoodExpress

Food ordering and delivery for a fictional Bengaluru marketplace. The React storefront and three operations workspaces use the same Express API and MongoDB database. Demo data is fictional. Payments are simulations, including the refund ledger.

## Start here

Use Node 22 and npm. Open the repository root in VS Code. In this prepared workspace the dependencies, local environment and demo data already exist. For a fresh checkout run these once from the root.

```sh
npm ci --prefix backend
npm ci --prefix frontend
npm run local --prefix backend
```

The local command creates backend/.env with a random JWT secret and demo password only if the file is absent. Open three terminals in the repository root.

1. Run `npm run mongo --prefix backend`. Wait for the MongoDB URI. This development helper downloads a real mongod on first run, starts one replica member on loopback port 27118 and persists WiredTiger data in backend/.mongo. Keep it running. With an existing replica set or Atlas, set MONGODB_URI and skip this step.
2. For a new demo or to add missing menu items to the five original demo restaurants, run `npm run seed --prefix backend`. Then run `npm start --prefix backend`. The development seed skips account and order creation when users already exist. It enriches the original demo menus by owner email and restaurant name and skips duplicate dishes. The two photo sheets in frontend/public/photos are generated demo illustrations.
3. Run `npm run dev --prefix frontend`. Visit http://localhost:5173 and http://127.0.0.1:5000/api-docs/. Build with `npm run build --prefix frontend`.

Stop each service with Ctrl+C, stopping MongoDB last. Use the same local .env on restart. Avoid sharing the local database, uploads or environment files.

## Demo credentials

| Role | Email | Other demo accounts |
|---|---|---|
| Customer | customer1@demo.test | customer2 through customer10 |
| Owner of Mirchi House | owner1@demo.test | owner2 through owner5 |
| Delivery partner | partner1@demo.test | partner2 through partner5 |
| Administrator | admin@demo.test | None |

All demo users initially share the generated DEMO_PASSWORD in backend/.env. To see it locally run `grep '^DEMO_PASSWORD=' backend/.env`. The seed hashes it once. Changing the variable later does not change stored passwords. Coupons TASTE20 and FIRST10 give 20% and 10% off. Use separate browser profiles for simultaneous roles. Sign out under Profile.

## Configuration

| backend/.env | Meaning |
|---|---|
| MONGODB_URI | MongoDB database with transaction support, default local foodexpress replica set |
| JWT_SECRET | Random signing key, minimum 32 characters |
| ORIGIN | Browser origin, default http://localhost:5173 |
| NODE_ENV | development for local demo. Production enables Secure cookies and disables local reset links and seeding |
| DEMO_PASSWORD | Local seed input only |
| SMTP_URL and MAIL_FROM | Optional local mail transport and sender. Without SMTP, development prints the one-use reset URL in the API console |

## Layout

- frontend/src contains the React routes, Redux state, Axios client, Socket.IO client, Tailwind styles, storefront, cart and operation views.
- frontend/public/photos contains illustrative demo photos. photos.txt lists Unsplash photo IDs by file number, sourced from images.unsplash.com/photo-{id}. Some dishes share illustrative images.
- backend contains config, models, routes, controllers, middleware, validators, services, utils, sockets, uploads, seed and docs.
- docs contains [architecture](docs/ARCHITECTURE.md), [schemas](docs/DATABASE_SCHEMA.md), [API](docs/API_DOCUMENTATION.md), [manual checks](docs/MANUAL_TESTING.md) and the OpenAPI export.
- postman contains the v2.1 collection and local environment. PLAN.md tracks implementation.

## Troubleshooting

- For a server selection timeout, check that the database is listening and the replica set name matches. A standalone MongoDB cannot commit these transactions.
- On macOS, localhost:5000 can resolve to AirPlay. Use 127.0.0.1:5000 for the API. Vite already proxies to IPv4. Check port conflicts if startup reports EADDRINUSE.
- A 401 on the first anonymous refresh is expected. Use localhost:5173 consistently for the UI. Sign in again after account suspension or password changes.
- For a 403 check the account and restaurant approvals separately. For a 409 check the current order state, opening hours, stock and idempotency key.
- A new owner first needs account approval, then registers a restaurant and awaits separate approval. Add a category before dishes.
- Uploaded photos must be JPEG or PNG up to 3,000,000 bytes. The API serves backend/uploads through Vite. Use HTTPS image URLs for external images.
- All times for restaurant hours are IST. Equal opening and closing times mean 24 hours. Demo prices are whole rupees. The default fee is ₹39 and tax is 5% of the discounted subtotal, rounded to a rupee. These are demo settings.

## Scope

This is a local development application. Browser GPS is a deliberate one-time share per click. There is no background tracking or simulated map. The platform uses manual dispatch. No payment gateway, hosting, automated test framework or infrastructure configuration is included. Before real use review access controls, storage, retention, rate limits, transport security, operational monitoring, scale and applicable payment and privacy requirements.

## Choosing a delivery location

Run `npm ci --prefix frontend` after pulling the Leaflet dependency and `npm run seed --prefix backend` with the development database running. The additive seed supplies eight fictional NCR kitchens alongside the original Bengaluru kitchens. It enriches matching original demo addresses and does not select a default. Other older addresses need an edit to add their pin.

Open Choose location to search or place a pin. Search 201309 for a labelled Noida demo area. Sign in to save addresses. A saved default is restored at sign-in. A temporary area selection only lasts in the current view session. Exact pins are used for local radius queries. The app requests a one-time browser reading only after a click. Browser location generally needs localhost or a secure context.

The default public [Photon service](https://photon.komoot.io/) is for occasional demo searches. PHOTON_URL selects a compatible endpoint. The API limits search and reverse requests to ten per minute per client, serializes upstream requests with a 1.5 second minimum interval per process and caches up to 200 results for 15 minutes. It sends only the submitted place query or coordinates rounded to three decimals. Keep personal details out of area searches. Manual coordinate entry remains available. [OpenStreetMap tiles](https://operations.osmfoundation.org/policies/tiles/) are loaded on demand with visible attribution. External services may be unavailable.

Delivery uses approximate straight-line distance. The platform base fee covers the first 2 km and each additional started km adds ₹6. The estimate adds four minutes per km to 20 minutes, rounded up. Neither roads nor traffic are modelled. Restaurant owners can set coordinates and a radius from 1 to 50 km. See docs/MANUAL_TESTING.md for the complete workflow.

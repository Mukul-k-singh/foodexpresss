# Architecture

The Vite server forwards /api, /uploads and /socket.io to Express on 127.0.0.1:5000. BrowserRouter maps customer routes and protected workspaces. Redux Toolkit holds the user, priced cart, drawer and refresh revision. Axios sends a short-lived bearer token held in memory. React pages re-read scoped records after mutations and Socket.IO events.

## Request path

server.js installs Helmet, restricted CORS, cookie parsing, JSON limits, origin checks and rate limiting. routes/index.js declares method, path, role and a field specification. controllers/index.js authenticates and validates each request before dispatch. validators/index.js uses express-validator and forwards only matched fields. Services perform ownership checks, compute amounts and run transactions. Errors return JSON with an HTTP status. The same route declarations feed Swagger and Postman.

## Identity

Registration allows customer, owner and partner. Only the seed creates an admin. Customers start approved. Other accounts can edit their profile while waiting for approval. Restaurant registration has separate moderation. Passwords use bcrypt with cost 12. Access JWTs expire in 15 minutes. A seven-day refresh JWT has a unique identifier and a stored digest. Refresh consumes the old digest and sets a new HTTP-only SameSite Strict cookie limited to /api/v1/auth. Production adds Secure. Origin checks and same-site cookies protect cookie operations. Logout invalidates the account token version across sessions. Password changes, reset and suspension also invalidate old access. Development reset links expire in 15 minutes. Only a digest is stored.

## Checkout

Customers replace cart quantities for one restaurant. Checkout re-reads the cart, current menu, availability, coupon, address and settings. The API ignores client prices. Transactions use Mongoose async local storage. The order snapshots dish names, prices, address and pickup. A unique customer/key pair protects payment and order retries. Failed simulations retain a failed payment with no order and preserve the cart. A new attempt uses a fresh key. Successful online payments are paid immediately. COD settles at delivery. Rejected or cancelled COD is void. Paid cancellations generate pending refunds. Approval reverses payment and clears the order paid flag. Delivery fees already credited to a partner are retained after a refund.

## Dispatch

PLACED → ACCEPTED → PREPARING → READY_FOR_PICKUP → PICKED_UP → OUT_FOR_DELIVERY → DELIVERED

Owners control the first three transitions or reject PLACED. Customers can cancel PLACED. Administrators can cancel before pickup. After acceptance an admin offers an order to an approved online partner and can reassign before pickup. Only the assigned partner may accept, decline or share GPS. Only an accepted partner can pick up a ready order and deliver. Six incorrect OTP attempts lock completion. There is no self-service unlock. Status history includes time and actor. Order transitions and partner credits share a transaction.

## Events and analytics

Socket authentication reuses bearer checks. Connections join their user room and may watch an order only after a scoped query. Updates carry no order data. The client fetches records using current permissions. In-app order notices persist in MongoDB. Disconnected clients can reload history. Analytics count daily orders, status distribution and restaurant volume. Paid delivered sales use order creation date, monthly IST grouping and rolling 24-hour, 7-day and 30-day windows. The small demo uses a cursor scan. Larger catalogs and high traffic need additional pagination, aggregation and load testing.

# REST API

Open [Swagger UI](http://127.0.0.1:5000/api-docs/) or [the OpenAPI 3 export](openapi.json). The operation list below is generated from the runtime routes. Run `node docs/api.js --export` inside backend after changing route definitions. Collection and environment files live in ../postman.

Use JSON except for multipart image uploads. Send Authorization as Bearer followed by data.access. Refresh and logout use the cookie jar. Identifiers are 24-character MongoDB IDs. Replace :id with the target resource ID. Lists generally take ?page=1 with 50 rows. The restaurant detail includes menu and latest 100 reviews. Use ?mine=1 with an owner token. Restaurant search matches names, cuisines and food items. It accepts q, cuisine, rating, cost and sort=rating or cost. Food and category search accepts q. The storefront filters locally within its loaded page.

Success returns {"data":...}. Created resources may return 201. Errors return {"error":"..."}. Common codes are 400 for bad requests or OTP, 401 for expired tokens, 402 for a simulated decline, 403 for forbidden roles, 404 for missing or out-of-scope records, 409 for conflicting state, 422 for validation and 429 for limits. Keep the same key for a network retry. A new checkout requires a new key of at least eight characters.

For checkout, post a saved customer address ID to `/cart/quote`. A browsing pin alone can estimate delivery. Wait for a deliverable quote with a matching `quotedAddress`. Submit the same address and coupon, the quoted `cartId` and the numeric `total` as `expectedTotal` to `/orders`. Review a fresh quote on a 409. Read the receipt and tracking history from `GET /orders/:id`.

Examples for a cart replacement and a simulated payment follow. Substitute actual IDs.

```json
{"lines":[{"item":"<itemId>","qty":2}]}
```

```json
{"address":"<addressId>","method":"Online","coupon":"TASTE20","key":"checkout-attempt-001"}
```

For Socket.IO connect to the same origin with auth.token set to the access JWT. Emit watch with an order ID. Listen for update and fetch the authorized order list again.

## Operations under /api/v1

A question mark marks an optional property. Alternatives are separated by a vertical bar. Update bodies for restaurant and menu edits include all required fields.

- `POST /auth/register` • public • `name email password role:customer|owner|partner`
- `POST /auth/login` • public • `email password`
- `POST /auth/refresh` • public
- `POST /auth/logout` • public
- `POST /auth/forgot` • public • `email`
- `POST /auth/reset` • public • `token password`
- `POST /auth/change` • all • `current password`
- `GET /users/me` • all
- `PATCH /users/me` • all • `name phone?`
- `POST /users/favorites` • customer • `restaurant:id`
- `GET /users/addresses` • customer
- `POST /users/addresses` • customer • structured address below
- `PATCH /users/addresses/:id` • customer • replace structured fields
- `PATCH /users/addresses/:id/default` • customer • no body
- `POST /locations/search` • public • query
- `POST /locations/reverse` • public • lat, lng
- `POST /locations/nearby` • public • lat, lng
- `DELETE /users/addresses/:id` • customer
- `GET /restaurants` • public
- `GET /restaurants/:id` • public
- `POST /restaurants` • owner • `name address cuisine cost:money opens:time closes:time image?:url active?:bool lat? lng? radiusKm?`
- `PATCH /restaurants/:id` • owner • `name address cuisine cost:money opens:time closes:time image?:url active?:bool lat? lng? radiusKm?`
- `GET /categories` • public
- `POST /categories` • owner admin • `restaurant:id name`
- `PATCH /categories/:id` • owner admin • `name`
- `DELETE /categories/:id` • owner admin
- `GET /food-items` • public
- `POST /food-items` • owner • `restaurant:id name category:id price:money veg:bool active:bool image?:url`
- `PATCH /food-items/:id` • owner • `name category:id price:money veg:bool active:bool image?:url`
- `DELETE /food-items/:id` • owner
- `POST /food-items/upload` • owner • `file`
- `GET /cart` • customer
- `PUT /cart` • customer • `lines`
- `POST /cart/reorder` • customer • `order:id`
- `POST /cart/quote` • customer • `coupon? address?:id lat? lng?`
- `GET /orders` • customer owner partner admin
- `POST /orders` • customer • `address:id key method:COD|Online|Fail coupon? cartId?:id expectedTotal?:total`
- `PATCH /orders/:id` • customer owner partner admin • `status:ACCEPTED|PREPARING|READY_FOR_PICKUP|PICKED_UP|OUT_FOR_DELIVERY|DELIVERED|REJECTED|CANCELLED otp?`
- `PATCH /delivery/:id/assign` • admin • `partner:id`
- `PATCH /delivery/:id/respond` • partner • `answer:Accepted|Declined`
- `PATCH /delivery/:id/location` • partner • `lat:lat lng:lng`
- `GET /delivery` • partner
- `PATCH /delivery` • partner • `online:bool`
- `GET /delivery/history` • partner
- `GET /admin/partners` • admin
- `GET /payments` • admin customer
- `GET /reviews` • customer
- `POST /reviews` • customer • `order:id item?:id rating:stars message`
- `GET /coupons` • admin customer
- `POST /coupons` • admin • `code percent:percent`
- `PATCH /coupons/:id` • admin • `percent:percent active:bool`
- `DELETE /coupons/:id` • admin
- `GET /orders/:id` • customer owner partner admin
- `GET /notifications` • all
- `PATCH /notifications` • all
- `GET /payments/refunds` • customer
- `POST /payments/refunds` • customer • `order:id message`
- `GET /admin/refunds` • admin
- `PATCH /admin/refunds/:id` • admin • `status:Approved|Rejected`
- `GET /users/complaints` • customer
- `POST /users/complaints` • customer • `order:id message`
- `GET /admin/complaints` • admin
- `PATCH /admin/complaints/:id` • admin • `status:Resolved`
- `GET /admin/users` • admin
- `PATCH /admin/users/:id` • admin • `active?:bool approval?:approved|rejected`
- `PATCH /admin/restaurants/:id` • admin • `approval:approved|rejected`
- `GET /admin/audit` • admin
- `GET /admin/settings` • admin
- `PATCH /admin/settings` • admin • `fee:money tax:rate`
- `GET /admin/stats` • admin owner

## Storefront

- POST /api/v1/users/food-favorites with a customer token and JSON containing item (dish ObjectId) toggles a saved dish and returns the updated user. Restaurant favourites remain separate.
- GET /api/v1/food-items and restaurant detail responses include delivered quantities, dishRating when reviews exist, and a bestseller flag for the highest delivered quantity in each restaurant, including ties. Restaurant ratings are labelled separately.
- Menu price is the current checkout price. Optional originalPrice provides a comparison only. Estimates in minutes are fictional. Recommendations use saved items, favourite restaurants, availability and restaurant ratings.

## Location and delivery

All routes use /api/v1. Use JSON POST bodies to keep coordinates out of request URLs. Search accepts {"query":"Noida"} and reverse accepts {"lat":28.627,"lng":77.372}. Both return an array of place suggestions. Address components may be absent or approximate. A 429 means wait before submitting another lookup. A 503 means use manual entry. Nearby accepts the same coordinates and returns approved active restaurants within their radius, with open, distanceKm, minutes and deliveryFee. An empty array means no coverage.

Use the customer bearer token to save or edit a complete address. Landmark is optional. The following example is fictional.

```json
{"fullName":"Demo Customer","mobile":"9000000000","house":"B-12","street":"Demo Road","locality":"Sector 62","city":"Noida","state":"Uttar Pradesh","pin":"201309","lat":28.627,"lng":77.372,"addressType":"Home","makeDefault":true}
```

Copy data._id to addressId for quote and order. Use id for editing and making default. Address type accepts Home, Work or Other. Use a six-digit Indian PIN and ten-digit Indian mobile number with optional +91. A quote with only lat and lng is provisional. The saved address ID takes precedence. Check deliverable before confirming the price. Orders require a customer's own saved address, independently recheck serviceability and return 409 before payment if it fails. The default reference is returned by users/me. Editing or deleting a saved address does not alter past orders.

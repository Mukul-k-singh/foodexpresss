# FoodExpress manual testing

Use an isolated local demo database. No real payments or personal addresses are needed. Start the services in README.md. These scenarios change demo records.

## Postman setup

1. Import postman/FoodExpress.postman_collection.json and postman/FoodExpress.postman_environment.json. Select FoodExpress Local. Set password locally from backend/.env. Keep secrets out of exported files.
2. POST auth/login with customer1@demo.test. Expect 200, data.user.role customer, data.access and an HTTP-only refresh cookie. Copy the access token into access. Postman sends it as a bearer token. Change the login email and access variable when switching roles. The cookie jar belongs to the most recent login for that host.
3. GET restaurants. Copy the Mirchi House _id into id and restaurantId. GET restaurants/:id and copy category and item IDs into categoryId and itemId. GET users/addresses for addressId. After checkout set orderId and id to the returned order _id. Set partnerId to the user ID from admin/partners, not the partner profile ID. Change id for each target. Use a literal key instead of the generated GUID for replay tests.
4. Expect a data envelope on success and error on failure. Use the full field list in API_DOCUMENTATION.md or Swagger. Edit sample request bodies before sending. For uploads choose a local file in the file field. For concurrent sessions use separate browser profiles, or keep each role's access token separately.

## Identity and permission checks

- [ ] Register a new customer with an unused email and an 8–72 byte password. Expect 201. Duplicate email returns 409, role admin returns 422, invalid credentials return 401.
- [ ] Refresh with the cookie jar. Expect 200 and a replacement cookie. Replaying the original refresh cookie returns 401. Log out with the new cookie and check that users/me rejects the old access token.
- [ ] Change password with current and password. Expect 200 and sign in again. Request forgot password. Development logs a reset URL. Open it and choose a new password. Reusing the same reset token fails. An unknown email gets the same generic response.
- [ ] Edit name and phone. Add two addresses, remove one and try another customer's address ID. Expect 404 for the other account.
- [ ] Register an owner and a partner. Each can sign in but cannot use operational endpoints until approved. Reject then approve from admin Users. Suspend and verify denied access. Reactivate and sign in again.
- [ ] As customer request admin/users and expect 403. As owner2 attempt to edit Mirchi House and expect 403. Request another owner's order and expect 404. Confirm that owner and partner responses exclude OTP and passwords.

## Catalog and cart

- [ ] Register an approved owner's restaurant. Confirm it stays out of public results until approved by admin. Change hours and availability and verify checkout is blocked while closed.
- [ ] Add, rename and remove an empty category. Add a dish to another category. Edit its price and availability. Removing a populated category returns 409. Remove the dish then remove the category.
- [ ] Upload a JPEG and PNG under 3 MB and verify the returned URL renders. Try a text file or oversized upload and expect 422.
- [ ] Search Butter Chicken. Filter by cuisine, open status, price and rating. Sort by price. Toggle favourites, reload and check persistence. Try veg and non-veg menu filters.
- [ ] Add two Butter Chicken servings at ₹240. PUT cart with another restaurant's dish in the same lines array must return 409. Quantities outside 1–50 return 422. Empty lines clears the cart.
- [ ] With the original settings and a saved pin within 2 km of Mirchi House, quote TASTE20 on ₹480. Expect ₹96 discount, ₹19 tax, ₹39 delivery and ₹442 total. Inject a fake price into a cart line and verify the server still charges ₹442. An unknown coupon fails.

## Checkout and dispatch

- [ ] Use Fail with a new key. Expect 402, Failed payment, no order and an intact cart. Replay that key and check there is still only one failed record.
- [ ] Use Online with a new key. Expect 201, PLACED, Paid and an empty cart. Repeat with the identical key and confirm the same order ID and one payment. Change a menu price and check historical line prices are unchanged.
- [ ] Keep customer, owner1, partner1 and admin open separately. Verify the owner receives a live update and the customer timeline changes without manual refresh. A different customer's history and notifications must stay unchanged.
- [ ] Attempt PREPARING directly from PLACED and expect 409. Owner accepts. Customer cancellation now returns 409. Owner marks PREPARING and READY_FOR_PICKUP.
- [ ] Toggle a partner offline. Verify admin cannot assign them. Go online, assign, decline and assign another partner. Reassign before pickup and check the earlier partner loses order access. The current partner accepts.
- [ ] Try pickup too early on another order and expect 409. For the ready order mark PICKED_UP then OUT_FOR_DELIVERY. Allow GPS sharing once and compare coordinates and timestamp on the customer screen. Deny location permission and verify the error message. Do not use personal location data unnecessarily.
- [ ] Enter a wrong OTP once and expect 400. Enter the customer OTP and expect DELIVERED, one earnings credit and a completed assignment. Repeat completion and expect 409. Check the history timestamps and actor IDs in GET orders/:id.
- [ ] Reorder from history and confirm current prices. Use COD. Before delivery expect Pending and after delivery expect Paid. Cancel another PLACED COD order and check Void. Reject a PLACED online order as owner and check for a pending refund.
- [ ] File restaurant and dish reviews for a delivered order. Repeat one and expect 409. Check restaurant rating and owner review list. Submit a complaint and resolve it as admin.
- [ ] Request a refund for a paid delivery. Approve and verify Refunded payment and adjusted sales. A second resolution must fail. Test rejection on another paid order.
- [ ] Create, change, disable and delete a demo coupon. Edit tax and fee, check a new quote and restore settings. Compare daily order, monthly revenue, popular restaurant and status charts with history. Check admin audit entries and mark notifications read.
- [ ] Check narrow and desktop layouts, keyboard navigation, offline errors, pagination beyond 50 records and reconnect behavior after API restart.

## Smoke evidence for this workspace

The initial manual pass covered production bundling, local MongoDB startup, seed, Swagger HTTP response, four demo logins, customer browser sign-in, restaurant filter and menu, order history, rotation and logout, ownership checks, restaurant and dish updates, JPEG upload, a discounted online order with decline and retry, sequential replay, assignment, delivery with a test coordinate payload, OTP rejection and completion, review, refund approval, COD cancellation and owner Socket.IO update events. The local database retains those demo transactions. The checklist above is intentionally unchecked for a fresh manual run. Physical GPS, SMTP, Postman import, account onboarding and suspension, simultaneous browser roles, races, full CRUD permutations and accessibility remain to be exercised.

## Customer storefront

- [ ] Check all 12 category filters, offer prices, the vegetarian filter and mixed-restaurant cart confirmation.
- [ ] Save a dish and a restaurant separately. Reload and check the Saved dishes and Favourite restaurants filters.
- [ ] Compare a discounted item with the cart quote. Check an unavailable item and a closed kitchen.
- [ ] Follow footer links, expand FAQs, validate the enquiry fields and download a fictional draft. Confirm no support request was sent.
- [ ] Review the desktop, tablet and phone layouts, including keyboard interaction and missing-image fallbacks.

## Delivery location and privacy

1. Open http://localhost:5173 in a fresh session. Expect Choose location without a permission prompt. Open the selector. Confirm the map shows a browsing overview and no detected pin.
2. Search 201309 and select the labelled Sector 62 demo result. Confirm and look for Sector 62 Rasoi near 0 km. Search Indirapuram, New Delhi or Bengaluru and compare kitchens. Enter 18.52 and 73.85 manually for an unsupported area. Expect an empty state with Change location.
3. Click Use Current Location only on a device where you want to share a location. Check the approximate label. Deny permission in a separate session. Verify manual entry, map taps and search remain usable. Block the provider or try offline and check errors. There is no continuous watch.
4. Sign in as a customer. Add a fictional Home address and pin at 28.627, 77.372. Set it as default. Reload and verify it returns. Add a Work address at 28.680, 77.372. Switch addresses, edit the landmark, change the default and check it survives reload. Try invalid mobile numbers and PIN codes. Remove only your own test addresses.
5. For Sector 62 Rasoi use the two pins in step 4. Under original fee settings expect ₹39 then ₹63 for approximately 5.9 km. Try an out-of-range saved address. Placement must be blocked and the cart retained. Verify coupon recalculation and the COD or simulated payment flow.
6. In Postman replay another customer's address ID for edit, default, quote with a populated cart, and delete. Expect 404. Invalid coordinates should yield 422. Change a saved address after ordering and verify the previous delivery text remains unchanged. Check ordinary order JSON excludes deliverySnapshot and private customer coordinates. Partner-shared GPS is a separate existing field.
7. Owner workflow — add coordinates and a 1–50 km radius to a restaurant. Confirm eligibility changes for a pin inside versus outside its radius. A closed kitchen must not accept a new order.

## Sticky shopping cart

- At 1366 px, open Home or a restaurant. Scroll through the food grid. Check that the cart stays below the navbar until the footer, and that long carts scroll internally.
- Sign in as a customer, add a dish, then rapidly increase and decrease from either panel. Compare the card count, thumbnail, unit price, line total and item count. Reload after the total settles and switch between the menu and home.
- Try TASTE20 and an invalid code. Refresh the same tab and check that a valid code is revalidated. Remove a line, try an item from another restaurant and cancel replacement before testing confirmation.
- At 834 px expand and collapse the panel. At 375 px use View Cart. Open checkout, change addresses and verify charges and serviceability before confirming a demo order. Clear the cart and check the empty state.

## Delivery confirmation and tracking

1. Sign in as customer1@demo.test. Browse Sector 62, Noida (201309), add an available dish and choose a delivery address. Verify the area and coordinates are prefilled. Enter fictional house, street and contact details, then save and confirm.
2. Check the dialog closes, the cart shows the address and delivery charge, and refreshing restores the same saved address. On mobile, reopen View Cart. Select a Bengaluru address for a Delhi kitchen and verify payment is disabled. Edit the Noida landmark and confirm to restore the quote.
3. Simulate a payment failure. Check the error and retained items. Choose cash on delivery and place the order. Confirm a single receipt with ID, amount due, address and ETA. Open Track order and refresh.
4. Repeat with simulated online payment and check Paid. Verify the cart empties after success. Retry the same order request with an identical fixed key and verify the same order ID. Editing the saved address must leave earlier receipts unchanged.

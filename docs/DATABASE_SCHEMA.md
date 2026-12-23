# MongoDB data dictionary

All schemas have ObjectId primary keys, createdAt and updatedAt. References are stored as ObjectIds. Schema validation complements request validation. Sensitive fields marked private are excluded by default. The API explicitly selects an order OTP for its customer. Index specifications below include direction.

## User

| Field | Type | Constraints |
|---|---|---|
| name | String | required |
| email | String | required |
| phone | String |  |
| password | String | private |
| role | String | required, customer, owner, partner, admin |
| active | Boolean |  |
| approval | String |  |
| favorites | Array → Restaurant |  |
| version | Number |  |
| reset | String | private |
| expires | Date | private |
| _id | ObjectId |  |
| createdAt | Date |  |
| updatedAt | Date |  |

Indexes include `{"email":1}` unique, `{"favorites":1}`, `{"createdAt":-1}`.

## Address

| Field | Type | Constraints |
|---|---|---|
| user | ObjectId → User |  |
| address | String | required |
| _id | ObjectId |  |
| createdAt | Date |  |
| updatedAt | Date |  |

Indexes include `{"user":1}`, `{"createdAt":-1}`.

## Restaurant

| Field | Type | Constraints |
|---|---|---|
| owner | ObjectId → User |  |
| name | String | required |
| address | String | required |
| cuisine | String | required |
| image | String |  |
| opens | String |  |
| closes | String |  |
| active | Boolean |  |
| approval | String |  |
| rating | Number |  |
| cost | Number | required, min 0 |
| _id | ObjectId |  |
| createdAt | Date |  |
| updatedAt | Date |  |

Indexes include `{"owner":1}`, `{"createdAt":-1}`.

## FoodCategory

| Field | Type | Constraints |
|---|---|---|
| restaurant | ObjectId → Restaurant |  |
| name | String | required |
| _id | ObjectId |  |
| createdAt | Date |  |
| updatedAt | Date |  |

Indexes include `{"restaurant":1}`, `{"restaurant":1,"name":1}` unique, `{"createdAt":-1}`.

## FoodItem

| Field | Type | Constraints |
|---|---|---|
| restaurant | ObjectId → Restaurant |  |
| category | ObjectId → FoodCategory |  |
| name | String | required |
| image | String |  |
| price | Number | required, min 0 |
| veg | Boolean |  |
| active | Boolean |  |
| _id | ObjectId |  |
| createdAt | Date |  |
| updatedAt | Date |  |

Indexes include `{"restaurant":1}`, `{"category":1}`, `{"createdAt":-1}`.

## Cart

| Field | Type | Constraints |
|---|---|---|
| user | ObjectId → User |  |
| restaurant | ObjectId → Restaurant |  |
| lines | Array |  |
| lines[].item | ObjectId → FoodItem |  |
| lines[].qty | Number | min 1, max 50 |
| lines[]._id | ObjectId |  |
| _id | ObjectId |  |
| createdAt | Date |  |
| updatedAt | Date |  |

Indexes include `{"restaurant":1}`, `{"lines.item":1}`, `{"user":1}` unique, `{"createdAt":-1}`.

## Order

| Field | Type | Constraints |
|---|---|---|
| user | ObjectId → User |  |
| restaurant | ObjectId → Restaurant |  |
| partner | ObjectId → User |  |
| key | String |  |
| lines | Array |  |
| lines[].item | ObjectId → FoodItem |  |
| lines[].qty | Number | min 1, max 50 |
| lines[].name | String | required |
| lines[].price | Number | required, min 0 |
| lines[]._id | ObjectId |  |
| address | String | required |
| pickup | String |  |
| status | String | PLACED, ACCEPTED, PREPARING, READY_FOR_PICKUP, PICKED_UP, OUT_FOR_DELIVERY, DELIVERED, REJECTED, CANCELLED |
| history | Array |  |
| history[].status | String |  |
| history[].by | ObjectId → User |  |
| history[].at | Date |  |
| history[]._id | ObjectId |  |
| otp | String | private |
| attempts | Number |  |
| assignment | String |  |
| location.lat | Number |  |
| location.lng | Number |  |
| location.at | Date |  |
| subtotal | Number | required, min 0 |
| tax | Number | required, min 0 |
| fee | Number | required, min 0 |
| discount | Number | required, min 0 |
| total | Number | required, min 0 |
| method | String |  |
| paid | Boolean |  |
| coupon | String |  |
| _id | ObjectId |  |
| createdAt | Date |  |
| updatedAt | Date |  |

Indexes include `{"user":1}`, `{"restaurant":1}`, `{"partner":1}`, `{"lines.item":1}`, `{"status":1}`, `{"history.by":1}`, `{"user":1,"key":1}` unique, `{"createdAt":-1}`.

## Payment

| Field | Type | Constraints |
|---|---|---|
| order | ObjectId → Order |  |
| user | ObjectId → User |  |
| key | String |  |
| amount | Number | required, min 0 |
| method | String |  |
| status | String |  |
| _id | ObjectId |  |
| createdAt | Date |  |
| updatedAt | Date |  |

Indexes include `{"order":1}`, `{"user":1}`, `{"user":1,"key":1}` unique, `{"createdAt":-1}`.

## DeliveryPartner

| Field | Type | Constraints |
|---|---|---|
| user | ObjectId → User |  |
| online | Boolean |  |
| earnings | Number |  |
| _id | ObjectId |  |
| createdAt | Date |  |
| updatedAt | Date |  |

Indexes include `{"user":1}` unique, `{"createdAt":-1}`.

## DeliveryAssignment

| Field | Type | Constraints |
|---|---|---|
| order | ObjectId → Order |  |
| partner | ObjectId → User |  |
| status | String |  |
| _id | ObjectId |  |
| createdAt | Date |  |
| updatedAt | Date |  |

Indexes include `{"order":1}`, `{"partner":1}`, `{"createdAt":-1}`.

## Review

| Field | Type | Constraints |
|---|---|---|
| order | ObjectId → Order |  |
| user | ObjectId → User |  |
| restaurant | ObjectId → Restaurant |  |
| item | ObjectId → FoodItem |  |
| rating | Number | min 1, max 5 |
| message | String | required |
| _id | ObjectId |  |
| createdAt | Date |  |
| updatedAt | Date |  |

Indexes include `{"order":1}`, `{"user":1}`, `{"restaurant":1}`, `{"item":1}`, `{"order":1,"item":1}` unique, `{"createdAt":-1}`.

## Coupon

| Field | Type | Constraints |
|---|---|---|
| code | String | required |
| percent | Number | min 1, max 100 |
| active | Boolean |  |
| _id | ObjectId |  |
| createdAt | Date |  |
| updatedAt | Date |  |

Indexes include `{"code":1}` unique, `{"createdAt":-1}`.

## Notification

| Field | Type | Constraints |
|---|---|---|
| user | ObjectId → User |  |
| order | ObjectId → Order |  |
| message | String |  |
| read | Boolean |  |
| _id | ObjectId |  |
| createdAt | Date |  |
| updatedAt | Date |  |

Indexes include `{"user":1}`, `{"order":1}`, `{"createdAt":-1}`.

## Refund

| Field | Type | Constraints |
|---|---|---|
| order | ObjectId → Order |  |
| user | ObjectId → User |  |
| message | String | required |
| status | String |  |
| _id | ObjectId |  |
| createdAt | Date |  |
| updatedAt | Date |  |

Indexes include `{"user":1}`, `{"order":1}` unique, `{"createdAt":-1}`.

## Complaint

| Field | Type | Constraints |
|---|---|---|
| order | ObjectId → Order |  |
| user | ObjectId → User |  |
| message | String | required |
| status | String |  |
| _id | ObjectId |  |
| createdAt | Date |  |
| updatedAt | Date |  |

Indexes include `{"order":1}`, `{"user":1}`, `{"createdAt":-1}`.

## AuditLog

| Field | Type | Constraints |
|---|---|---|
| user | ObjectId → User |  |
| action | String |  |
| target | String |  |
| _id | ObjectId |  |
| createdAt | Date |  |
| updatedAt | Date |  |

Indexes include `{"user":1}`, `{"createdAt":-1}`.

## RefreshToken

| Field | Type | Constraints |
|---|---|---|
| user | ObjectId → User |  |
| hash | String | required |
| expires | Date |  |
| _id | ObjectId |  |
| createdAt | Date |  |
| updatedAt | Date |  |

Indexes include `{"user":1}`, `{"hash":1}` unique, `{"expires":1}` TTL, `{"createdAt":-1}`.

## Settings

| Field | Type | Constraints |
|---|---|---|
| key | String | required |
| fee | Number | required, min 0 |
| tax | Number | required, min 0 |
| _id | ObjectId |  |
| createdAt | Date |  |
| updatedAt | Date |  |

Indexes include `{"key":1}` unique, `{"createdAt":-1}`.


## Discovery fields

User.favoriteFoods stores FoodItem references independently of restaurant favourites. FoodItem adds description, foodGroup, originalPrice, minutes and optional tile. Tile indexes select photos from local demonstration sheets. Review averages and delivered quantities are computed from Review and Order during catalog reads.

## Delivery locations

Restaurant.geo is a GeoJSON Point indexed with 2dsphere, in longitude then latitude order. Restaurant.radiusKm bounds delivery and demo identifies seeded kitchens. Address includes fullName, mobile, house, street, locality, landmark, city, state, pin, lat, lng, addressType and a formatted address. User.defaultAddress refers to one owned Address. Order.deliverySnapshot is an embedded copy excluded from normal projections. Order.address holds the original display text and distanceKm holds the quoted distance. Existing order.location is the delivery partner's shared position.

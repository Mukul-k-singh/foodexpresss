import * as L from "../services/locations.js";
import * as A from "../services/auth.js";
import * as C from "../services/catalog.js";
import * as O from "../services/orders.js";
import * as D from "../services/admin.js";
import {
  User,
  Address,
  Category,
  Food,
  Partner,
  Restaurant,
  Review,
  Payment,
  Coupon,
  Notice,
  Refund,
  Complaint,
  Settings,
  Audit,
  Assignment,
  Order,
} from "../models/index.js";
import { list, find, check } from "../utils/index.js";
export const routes = [];
function add(method, path, role, fields, handler) {
  routes.push({ method, path, role, fields, handler });
}
const get = (path, role, f) => add("get", path, role, "", f),
  post = (...args) => add("post", ...args),
  patch = (...args) => add("patch", ...args),
  del = (p, r, f) => add("delete", p, r, "", f);
const cu = "customer",
  ow = "owner",
  pa = "partner",
  ad = "admin",
  all = "all",
  pub = "public",
  ops = "customer owner partner admin";
post(
  "auth/register",
  pub,
  "name email password role:customer|owner|partner",
  A.register,
);
post("auth/login", pub, "email password", A.login);
for (const k of ["refresh", "logout"]) post("auth/" + k, pub, "", A[k]);
post("auth/forgot", pub, "email", A.forgot);
post("auth/reset", pub, "token password", A.password);
post("auth/change", all, "current password", A.password);
get("users/me", all, (r) => r.u);
patch("users/me", all, "name phone?", (r) => Object.assign(r.u, r.b).save());
post("users/favorites", cu, "restaurant:id", async ({ u, b }) => {
  await find(Restaurant.findById(b.restaurant));
  u.favorites.includes(b.restaurant)
    ? u.favorites.pull(b.restaurant)
    : u.favorites.addToSet(b.restaurant);
  return u.save();
});
post("users/food-favorites", cu, "item:id", async ({ u, b }) => {
  await find(Food.findById(b.item));
  const update = u.favoriteFoods.includes(b.item) ? "$pull" : "$addToSet";
  return User.findByIdAndUpdate(
    u.id,
    { [update]: { favoriteFoods: b.item } },
    { new: true },
  );
});
const mine = (model) => (r) => list(model, { user: r.u.id }, r);
get("users/addresses", cu, mine(Address));
const addressFields =
  "fullName mobile house street locality landmark? city state pin lat lng addressType:Home|Work|Other makeDefault?:bool";
post("users/addresses", cu, addressFields, L.saveAddress);
patch("users/addresses/:id", cu, addressFields, L.saveAddress);
patch("users/addresses/:id/default", cu, "", L.makeDefault);
del("users/addresses/:id", cu, L.removeAddress);
post("locations/search", pub, "query", L.lookup);
post("locations/reverse", pub, "lat lng", L.lookup);
post("locations/nearby", pub, "lat lng", L.nearby);
get("restaurants", pub, C.shops);
get("restaurants/:id", pub, C.catalog);
const info =
  "name address cuisine cost:money opens:time closes:time image?:url active?:bool lat? lng? radiusKm?:radius";
post("restaurants", ow, info, C.shop);
patch("restaurants/:id", ow, info, C.shop);
for (const [path, model, role, fields] of [
  ["categories", Category, "owner admin", "name"],
  [
    "food-items",
    Food,
    ow,
    "name category:id price:money veg:bool active:bool image?:url",
  ],
]) {
  get(path, pub, async (r) => {
    const ids = await Restaurant.find({ approval: "approved" }).distinct("_id");
    const query = list(
      model,
      {
        restaurant: { $in: ids },
        ...(r.query.q
          ? {
              name: {
                $regex: String(r.query.q)
                  .slice(0, 50)
                  .replace(/[^a-zA-Z0-9 ]/g, ""),
                $options: "i",
              },
            }
          : {}),
      },
      r,
    ).sort({ _id: -1 });
    return model === Food ? C.withFeedback(query) : query;
  });
  post(path, role, "restaurant:id " + fields, C.manage(model));
  patch(path + "/:id", role, fields, C.manage(model));
  del(path + "/:id", role, C.manage(model));
}
post("food-items/upload", ow, "file", (r) => "/uploads/" + r.filename);
get("cart", cu, O.quote);
add("put", "cart", cu, "lines", O.cart);
post("cart/reorder", cu, "order:id", O.cart);
post("cart/quote", cu, "coupon? address?:id lat? lng?", O.quote);
get("orders", ops, O.orders);
post(
  "orders",
  cu,
  "address:id key method:COD|Online|Fail coupon? cartId?:id expectedTotal?:total",
  O.checkout,
);
patch(
  "orders/:id",
  ops,
  "status:ACCEPTED|PREPARING|READY_FOR_PICKUP|PICKED_UP|OUT_FOR_DELIVERY|DELIVERED|REJECTED|CANCELLED otp?",
  O.update,
);
patch("delivery/:id/assign", ad, "partner:id", O.update);
patch("delivery/:id/respond", pa, "answer:Accepted|Declined", O.update);
patch("delivery/:id/location", pa, "lat:lat lng:lng", O.update);
get("delivery", pa, (r) => Partner.findOne({ user: r.u.id }));
patch("delivery", pa, "online:bool", (r) =>
  Partner.findOneAndUpdate({ user: r.u.id }, r.b, { new: true }),
);
get("delivery/history", pa, (r) => list(Assignment, { partner: r.u.id }, r));
get("admin/partners", ad, async () =>
  Partner.find({ online: true }).populate("user", "name active approval"),
);
get("payments", "admin customer", (r) =>
  list(Payment, r.u.role === ad ? {} : { user: r.u.id }, r),
);
get("reviews", cu, mine(Review));
post("reviews", cu, "order:id item?:id rating:stars message", C.review);
get("coupons", "admin customer", (r) =>
  list(Coupon, r.u.role === ad ? {} : { active: true }, r),
);
post("coupons", ad, "code percent:percent", (r) => Coupon.create(r.b));
patch("coupons/:id", ad, "percent:percent active:bool", D.moderate(Coupon));
del("coupons/:id", ad, (r) => find(Coupon.findByIdAndDelete(r.params.id)));
get("orders/:id", ops, async (r) =>
  find(
    Order.findOne({ _id: r.params.id, ...(await O.scope(r.u)) }).select(
      r.u.role === "customer" ? "+otp" : "",
    ),
  ),
);
get("notifications", all, mine(Notice));
patch("notifications", all, "", (r) =>
  Notice.updateMany({ user: r.u.id }, { read: true }),
);
for (const [p, m] of [
  ["refunds", Refund],
  ["complaints", Complaint],
]) {
  get(p === "refunds" ? "payments/refunds" : "users/complaints", cu, mine(m));
  post(
    p === "refunds" ? "payments/refunds" : "users/complaints",
    cu,
    "order:id message",
    D.ticket(m),
  );
  get("admin/" + p, ad, (r) => list(m, {}, r));
  patch(
    "admin/" + p + "/:id",
    ad,
    m === Refund ? "status:Approved|Rejected" : "status:Resolved",
    D.moderate(m),
  );
}
get("admin/users", ad, (r) => list(User, {}, r));
patch(
  "admin/users/:id",
  ad,
  "active?:bool approval?:approved|rejected",
  D.moderate(User),
);
patch(
  "admin/restaurants/:id",
  ad,
  "approval:approved|rejected",
  D.moderate(Restaurant),
);
get("admin/audit", ad, (r) => list(Audit, {}, r));
get(
  "admin/settings",
  ad,
  async () => (await Settings.findOne({ key: "main" })) || { fee: 39, tax: 5 },
);
patch("admin/settings", ad, "fee:money tax:rate", (r) =>
  Settings.findOneAndUpdate({ key: "main" }, r.b, { new: true, upsert: true }),
);
get("admin/stats", "admin owner", D.stats);

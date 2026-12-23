import m from "mongoose";
m.set("transactionAsyncLocalStorage", true);
const ref = (ref) => ({ type: m.Schema.Types.ObjectId, ref, index: true }),
  user = ref("User"),
  restaurant = ref("Restaurant"),
  order = ref("Order"),
  item = ref("FoodItem"),
  name = { type: String, required: true, trim: true, maxlength: 120 },
  money = { type: Number, min: 0, required: true },
  active = { type: Boolean, default: true },
  unique = { type: String, unique: true, required: true };
function model(key, fields, index) {
  if (index && Object.keys(index).length === 1) {
    const key = Object.keys(index)[0];
    fields[key] = { ...fields[key] };
    delete fields[key].index;
  }
  const schema = new m.Schema(fields, { timestamps: true });
  if (key === "Restaurant") schema.index({ geo: "2dsphere" });
  if (index) schema.index(index, { unique: true });
  schema.index({ createdAt: -1 });
  return m.model(key, schema);
}
export const steps =
  "PLACED ACCEPTED PREPARING READY_FOR_PICKUP PICKED_UP OUT_FOR_DELIVERY DELIVERED REJECTED CANCELLED".split(
    " ",
  );
export const User = model("User", {
  name,
  email: unique,
  phone: String,
  password: { type: String, select: false },
  role: {
    type: String,
    enum: ["customer", "owner", "partner", "admin"],
    required: true,
  },
  active,
  approval: { type: String, default: "pending" },
  defaultAddress: ref("Address"),
  favorites: [restaurant],
  favoriteFoods: [item],
  version: { type: Number, default: 0 },
  reset: { type: String, select: false },
  expires: { type: Date, select: false },
});
const deliveryFields = {
  fullName: String,
  mobile: String,
  house: String,
  street: String,
  locality: String,
  landmark: String,
  city: String,
  state: String,
  pin: String,
  lat: { type: Number, min: -90, max: 90 },
  lng: { type: Number, min: -180, max: 180 },
  addressType: { type: String, enum: ["Home", "Work", "Other"] },
};
export const Address = model("Address", {
  demo: Boolean,
  user,
  address: { type: String, required: true },
  ...deliveryFields,
});
export const Restaurant = model("Restaurant", {
  geo: {
    type: { type: String, enum: ["Point"] },
    coordinates: { type: [Number], default: undefined },
  },
  radiusKm: { type: Number, min: 1, max: 50, default: 10 },
  demo: Boolean,
  owner: user,
  name,
  address: name,
  cuisine: name,
  image: String,
  opens: String,
  closes: String,
  active,
  approval: { type: String, default: "pending" },
  rating: { type: Number, default: 0 },
  cost: money,
});
export const Category = model(
  "FoodCategory",
  { restaurant, name },
  { restaurant: 1, name: 1 },
);
export const Food = model("FoodItem", {
  restaurant,
  category: ref("FoodCategory"),
  name,
  image: String,
  price: money,
  description: { type: String, maxlength: 240 },
  foodGroup: String,
  originalPrice: { type: Number, min: 0 },
  minutes: { type: Number, min: 1 },
  tile: Number,
  veg: Boolean,
  active,
});
const line = { item, qty: { type: Number, min: 1, max: 50 } };
export const Cart = model(
  "Cart",
  { user, restaurant, lines: [line] },
  { user: 1 },
);
export const Order = model(
  "Order",
  {
    user,
    restaurant,
    partner: user,
    key: String,
    lines: [{ ...line, name, price: money }],
    address: { type: String, required: true },
    deliverySnapshot: {
      type: new m.Schema(deliveryFields, { _id: false }),
      select: false,
    },
    estimatedMinutes: Number,
    distanceKm: Number,
    pickup: String,
    status: { type: String, enum: steps, index: true },
    history: [{ status: String, by: user, at: Date }],
    otp: { type: String, select: false },
    attempts: { type: Number, default: 0 },
    assignment: String,
    location: { lat: Number, lng: Number, at: Date },
    subtotal: money,
    tax: money,
    fee: money,
    discount: money,
    total: money,
    method: String,
    paid: Boolean,
    coupon: String,
  },
  { user: 1, key: 1 },
);
export const Payment = model(
  "Payment",
  { order, user, key: String, amount: money, method: String, status: String },
  { user: 1, key: 1 },
);
export const Partner = model(
  "DeliveryPartner",
  {
    user,
    online: { type: Boolean, default: false },
    earnings: { type: Number, default: 0 },
  },
  { user: 1 },
);
export const Assignment = model("DeliveryAssignment", {
  order,
  partner: user,
  status: String,
});
export const Review = model(
  "Review",
  {
    order,
    user,
    restaurant,
    item,
    rating: { type: Number, min: 1, max: 5 },
    message: name,
  },
  { order: 1, item: 1 },
);
export const Coupon = model("Coupon", {
  code: unique,
  percent: { type: Number, min: 1, max: 100 },
  active,
});
export const Notice = model("Notification", {
  user,
  order,
  message: String,
  read: { type: Boolean, default: false },
});
export const Refund = model(
  "Refund",
  { order, user, message: name, status: String },
  { order: 1 },
);
export const Complaint = model("Complaint", {
  order,
  user,
  message: name,
  status: String,
});
export const Audit = model("AuditLog", {
  user,
  action: String,
  target: String,
});
export const Session = model("RefreshToken", {
  user,
  hash: unique,
  expires: { type: Date, expires: 0 },
});
export const Settings = model("Settings", {
  key: unique,
  fee: money,
  tax: money,
});
export const tx = (fn) => m.connection.transaction(fn);
export async function connect() {
  await m.connect(process.env.MONGODB_URI);
  for (const model of Object.values(m.models)) await model.init();
}

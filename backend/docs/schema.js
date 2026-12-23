import mongoose from "mongoose";
import "../models/index.js";
function describe(schema) {
  const properties = {};
  schema.eachPath((key, p) => {
    if (p.options.select === false || key === "__v") return;
    const describePath = (x) =>
      x.schema
        ? describe(x.schema)
        : x.instance === "Array"
          ? { type: "array", items: describePath(x.caster) }
          : x.instance === "Date"
            ? { type: "string", format: "date-time" }
            : x.instance === "ObjectId"
              ? {
                  type: "string",
                  description: (x.options.ref || "MongoDB") + " ObjectId",
                }
              : {
                  type: x.instance.toLowerCase(),
                  ...(x.enumValues?.length ? { enum: x.enumValues } : {}),
                };
    properties[key] = describePath(p);
  });
  return { type: "object", properties };
}
export const schemas = Object.fromEntries(
  Object.entries(mongoose.models).map(([k, m]) => [k, describe(m.schema)]),
);
Object.assign(schemas.FoodItem.properties, {
  dishRating: { type: "number" },
  delivered: { type: "integer" },
  bestseller: { type: "boolean" },
});
const ref = (name) => ({ $ref: "#/components/schemas/" + name });
const many = (name) => ({ type: "array", items: ref(name) });
const models = {
  "users/me": "User",
  "users/favorites": "User",
  "users/food-favorites": "User",
  "users/addresses": "Address",
  restaurants: "Restaurant",
  categories: "FoodCategory",
  "food-items": "FoodItem",
  orders: "Order",
  payments: "Payment",
  delivery: "DeliveryPartner",
  "delivery/history": "DeliveryAssignment",
  reviews: "Review",
  coupons: "Coupon",
  notifications: "Notification",
  "payments/refunds": "Refund",
  "users/complaints": "Complaint",
  "admin/partners": "DeliveryPartner",
  "admin/settings": "Settings",
  "admin/users": "User",
  "admin/refunds": "Refund",
  "admin/complaints": "Complaint",
  "admin/restaurants": "Restaurant",
  "admin/audit": "AuditLog",
};
export function response(path, method, array) {
  if (path === "users/addresses/:id/default") return ref("Address");
  if (path === "locations/nearby") return many("Restaurant");
  if (path.startsWith("locations/"))
    return {
      type: "array",
      items: {
        type: "object",
        properties: Object.fromEntries(
          [
            "label",
            "lat",
            "lng",
            "street",
            "locality",
            "city",
            "state",
            "pin",
          ].map((key) => [
            key,
            { type: ["lat", "lng"].includes(key) ? "number" : "string" },
          ]),
        ),
      },
    };

  if (["auth/login", "auth/register", "auth/refresh"].includes(path))
    return {
      type: "object",
      properties: { access: { type: "string" }, user: ref("User") },
    };
  if (
    path.startsWith("auth/") ||
    method === "delete" ||
    (method === "patch" &&
      (path === "orders/:id" || path.startsWith("delivery/")))
  )
    return { type: "boolean" };
  if (path === "restaurants/:id" && method === "get")
    return {
      type: "object",
      properties: {
        shop: ref("Restaurant"),
        categories: many("FoodCategory"),
        items: many("FoodItem"),
        reviews: many("Review"),
      },
    };
  if (path === "cart/quote" || (path === "cart" && method === "get"))
    return {
      type: "object",
      properties: {
        cartId: { type: "string" },
        restaurantName: { type: "string" },
        lines: {
          type: "array",
          items: {
            type: "object",
            properties: {
              item: { type: "string" },
              qty: { type: "integer" },
              price: { type: "number" },
              name: { type: "string" },
              image: { type: "string" },
              tile: { type: "integer" },
            },
          },
        },
        deliverable: { type: "boolean" },
        quotedAddress: { type: "string" },
        distanceKm: { type: "number" },
        minutes: { type: "integer" },
        ...Object.fromEntries(
          [
            "pickup",
            "subtotal",
            "discount",
            "tax",
            "fee",
            "total",
            "coupon",
            "restaurant",
          ].map((k) => [k, schemas.Order.properties[k]]),
        ),
      },
    };
  if (path === "cart" || path === "cart/reorder")
    return {
      oneOf: [ref("Cart"), { type: "array", items: { type: "object" } }],
    };
  if (path === "notifications" && method === "patch") return { type: "object" };
  if (path === "admin/stats")
    return {
      type: "object",
      properties: Object.fromEntries(
        [
          "users",
          "restaurants",
          "orders",
          "revenue",
          "today",
          "week",
          "month",
          "daily",
          "monthly",
          "popular",
          "statuses",
        ].map((k, i) => [
          k,
          i < 7
            ? { type: "number" }
            : { type: "object", additionalProperties: { type: "number" } },
        ]),
      ),
    };
  if (path === "admin/partners")
    return {
      type: "array",
      items: {
        type: "object",
        properties: {
          ...schemas.DeliveryPartner.properties,
          user: ref("User"),
        },
      },
    };
  const name = models[path.replace("/:id", "")];
  if (name) return array ? many(name) : ref(name);
}
schemas.Restaurant.properties.open = { type: "boolean" };
schemas.Order.properties.otp = {
  type: "string",
  description: "Available only to the ordering customer",
};

Object.assign(schemas.Restaurant.properties, {
  geo: {
    type: "object",
    properties: {
      type: { type: "string", enum: ["Point"] },
      coordinates: { type: "array", items: { type: "number" } },
    },
  },
  distanceKm: { type: "number" },
  deliveryFee: { type: "number" },
  minutes: { type: "integer" },
});

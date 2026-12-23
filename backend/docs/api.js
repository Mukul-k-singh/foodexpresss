import { schemas, response } from "./schema.js";
import { routes } from "../routes/index.js";
import { fields, ranges } from "../validators/index.js";
import fs from "node:fs";
const paths = {},
  item = [],
  object = { type: "object", additionalProperties: true },
  error = { type: "object", properties: { error: { type: "string" } } };
const json = (schema) => ({ "application/json": { schema } });
const examples = {
  email: "customer1@demo.test",
  password: "{{password}}",
  current: "{{password}}",
  key: "{{$guid}}",
  opens: "08:00",
  closes: "23:00",
  coupon: "TASTE20",
  code: "SAVE10",
  otp: "123456",
  name: "Asha",
  address: "12 Lake Road",
  image: "https://example.com/photo.jpg",
};
for (const { method, path, role, fields: str } of routes) {
  const properties = {},
    required = [],
    values = {},
    parameters = [],
    file = str === "file";
  const uri = "/api/v1/" + path.replace(":id", "{id}");
  for (const { key, type, optional } of fields(str)) {
    const schema =
      type === "lines"
        ? {
            type: "array",
            items: {
              type: "object",
              required: ["item", "qty"],
              properties: {
                item: { type: "string" },
                qty: { type: "integer", minimum: 1, maximum: 50 },
              },
            },
          }
        : ranges[type]
          ? {
              type: ["lat", "lng"].includes(type) ? "number" : "integer",
              minimum: ranges[type][0],
              maximum: ranges[type][1],
            }
          : type === "bool"
            ? { type: "boolean" }
            : type === "file"
              ? { type: "string", format: "binary" }
              : type.includes("|")
                ? { type: "string", enum: type.split("|") }
                : { type: "string", description: type };
    properties[key] = schema;
    if (!optional) required.push(key);
    if (optional && !["otp", "coupon"].includes(key)) continue;
    values[key] =
      type === "id"
        ? "{{" + key + "Id}}"
        : type === "lines"
          ? [{ item: "{{itemId}}", qty: 1 }]
          : (schema.enum?.[0] ??
            (ranges[type] ? 5 : type === "bool" ? true : examples[key] || key));
  }
  if (path.includes(":id"))
    parameters.push({
      in: "path",
      name: "id",
      required: true,
      schema: { type: "string" },
    });
  if (
    method === "get" &&
    ![
      "users/me",
      "restaurants/:id",
      "orders/:id",
      "cart",
      "delivery",
      "admin/settings",
      "admin/stats",
      "admin/partners",
    ].includes(path)
  )
    parameters.push({
      in: "query",
      name: "page",
      schema: { type: "integer", minimum: 1 },
    });
  if (path === "restaurants" && method === "get")
    for (const name of ["q", "cuisine", "cost", "rating", "sort"])
      parameters.push({
        in: "query",
        name,
        schema:
          name === "sort"
            ? { type: "string", enum: ["cost", "rating"] }
            : { type: ["rating", "cost"].includes(name) ? "number" : "string" },
      });
  if (path === "restaurants" && method === "get")
    parameters.push({
      in: "query",
      name: "mine",
      schema: { type: "string", enum: ["1"] },
    });
  if (["categories", "food-items"].includes(path) && method === "get")
    parameters.push({ in: "query", name: "q", schema: { type: "string" } });
  const responses = {};
  const created =
    method === "post" &&
    [
      "orders",
      "restaurants",
      "auth/register",
      "food-items",
      "categories",
      "reviews",
    ].includes(path);
  const array =
    method === "get" &&
    ![
      "users/me",
      "restaurants/:id",
      "orders/:id",
      "cart",
      "delivery",
      "admin/settings",
      "admin/stats",
    ].includes(path);
  const data =
    response(path, method, array) ??
    (array
      ? { type: "array", items: object }
      : file
        ? { type: "string" }
        : {
            oneOf: [
              object,
              { type: "boolean" },
              { type: "array", items: object },
            ],
          });
  responses[created ? 201 : 200] = {
    description: "Success",
    content: json({ type: "object", properties: { data } }),
  };
  for (const [code, description] of Object.entries({
    400: "Invalid request",
    401: "Session expired",
    402: "Payment failed",
    403: "Forbidden",
    404: "Missing resource",
    409: "Conflict",
    422: "Validation",
    429: "Rate limited",
    500: "Server error",
    503: "Provider unavailable",
  }))
    responses[code] = { description, content: json(error) };
  const cookie = ["auth/refresh", "auth/logout"].includes(path);
  const op = {
    tags: [path.split("/")[0]],
    summary: method.toUpperCase() + " " + path,
    description: "Access: " + (cookie ? "refresh cookie" : role),
    security: cookie
      ? [{ refresh: [] }]
      : role === "public"
        ? []
        : [{ bearer: [] }],
    parameters,
    responses,
  };
  if (path.startsWith("locations/") && path !== "locations/search")
    Object.assign(values, { lat: 28.627, lng: 77.372 });
  if (path === "locations/search") values.query = "Noida";
  if (path === "cart/quote") values.address = "{{addressId}}";
  if (path.startsWith("users/addresses") && str)
    Object.assign(values, {
      fullName: "Demo Customer",
      mobile: "9000000000",
      house: "B-12",
      street: "Demo Road",
      locality: "Sector 62",
      city: "Noida",
      state: "Uttar Pradesh",
      pin: "201309",
      lat: 28.627,
      lng: 77.372,
      addressType: "Home",
      makeDefault: true,
    });
  if (path.startsWith("restaurants") && str)
    Object.assign(values, { lat: 28.627, lng: 77.372, radiusKm: 10 });
  if (path === "admin/users/:id") values.active = true;
  if (path === "auth/register") values.email = "demo-{{$guid}}@demo.test";
  const request = {
    method: method.toUpperCase(),
    url: "{{base}}/" + path.replace(":id", "{{id}}"),
    auth:
      role === "public"
        ? { type: "noauth" }
        : {
            type: "bearer",
            bearer: [{ key: "token", value: "{{access}}", type: "string" }],
          },
  };
  if (path === "orders" && request.method === "POST") {
    request.description =
      "Quote the cart with a saved address ID. Send the same address and coupon. Optionally include cartId and numeric expectedTotal from the quote to reject changed carts or totals. Replace the dynamic key with a fixed unique value for retries of one submission.";
  }
  if (str) {
    op.requestBody = {
      required: true,
      content: {
        [file ? "multipart/form-data" : "application/json"]: {
          schema: {
            type: "object",
            properties,
            ...(required.length ? { required } : {}),
          },
        },
      },
    };
    request.body = file
      ? { mode: "formdata", formdata: [{ key: "file", type: "file", src: "" }] }
      : {
          mode: "raw",
          raw: JSON.stringify(values, null, 2),
          options: { raw: { language: "json" } },
        };
  }
  (paths[uri] ??= {})[method] = op;
  item.push({ name: op.summary, request });
}
export const spec = {
  openapi: "3.0.3",
  info: { title: "FoodExpress", version: "1.0.0" },
  components: {
    schemas,
    securitySchemes: {
      bearer: { type: "http", scheme: "bearer" },
      refresh: { type: "apiKey", in: "cookie", name: "refresh" },
    },
  },
  paths,
};
if (process.argv.includes("--export")) {
  const save = (name, x) =>
    fs.writeFileSync(
      "../postman/FoodExpress." + name + ".json",
      JSON.stringify(x, null, 2),
    );
  save("postman_collection", {
    info: {
      name: "FoodExpress",
      schema:
        "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
    },
    item,
  });
  save("postman_environment", {
    name: "FoodExpress Local",
    values: [
      "base",
      "access",
      "password",
      "id",
      "restaurantId",
      "categoryId",
      "itemId",
      "orderId",
      "addressId",
      "partnerId",
    ].map((key) => ({
      key,
      value: key === "base" ? "http://127.0.0.1:5000/api/v1" : "",
      enabled: true,
    })),
  });
  fs.writeFileSync("../docs/openapi.json", JSON.stringify(spec, null, 2));
}

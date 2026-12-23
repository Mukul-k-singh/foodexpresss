import { body, param, validationResult, matchedData } from "express-validator";
import { check } from "../utils/index.js";
export const fields = (str) =>
  str
    .split(" ")
    .filter(Boolean)
    .map((f) => {
      const [k, t] = f.split(":"),
        key = k.replace("?", "");
      return { key, type: t || key, optional: k.endsWith("?") };
    });
export const ranges = {
  total: [0, Number.MAX_SAFE_INTEGER],
  money: [0, 100000],
  stars: [1, 5],
  percent: [1, 100],
  rate: [0, 100],
  radius: [1, 50],
  lat: [-90, 90],
  lng: [-180, 180],
};
export async function validate(r, route) {
  if (route.path.includes(":id")) await param("id").isMongoId().run(r);
  for (const { key, type, optional } of fields(route.fields)) {
    if (key === "file") continue;
    let v = body(key);
    if (optional) v = v.optional();
    if (type === "lines")
      v = v
        .isArray({ max: 50 })
        .custom((a) =>
          a.every(
            (x) =>
              /^[a-f0-9]{24}$/i.test(x.item) &&
              Number.isInteger(x.qty) &&
              x.qty >= 1 &&
              x.qty <= 50,
          ),
        )
        .customSanitizer((a) => a.map(({ item, qty }) => ({ item, qty })));
    else if (type === "bool") v = v.isBoolean({ strict: true });
    else if (ranges[type]) {
      const [min, max] = ranges[type];
      v = v.custom(
        (n) =>
          Number.isFinite(n) &&
          n >= min &&
          n <= max &&
          (type === "lng" || type === "lat" || Number.isInteger(n)),
      );
    } else {
      v = v.isString().bail();
      if (type === "password" || type === "current")
        v = v
          .isLength({ min: 8, max: 72 })
          .custom((s) => Buffer.byteLength(s) <= 72);
      else {
        v = v.trim().isLength({
          min: type === "key" ? 8 : 1,
          max: type === "url" ? 600 : type === "email" ? 254 : 120,
        });
        if (type === "mobile") v = v.matches(/^(?:\+91)?[6-9]\d{9}$/);
        if (type === "pin") v = v.matches(/^[1-9]\d{5}$/);
        if (type === "email") v = v.isEmail().toLowerCase();
        if (type === "id") v = v.isMongoId();
        if (type === "url")
          v = v.matches(
            /^(https:\/\/|\/photos\/(?:\d+|atlas|vegetarian)\.jpg$|\/uploads\/[\w.-]+$)/,
          );
        if (type === "time") v = v.matches(/^([01]\d|2[0-3]):[0-5]\d$/);
        if (type.includes("|")) v = v.isIn(type.split("|"));
      }
    }
    await v.run(r);
  }
  const err = validationResult(r).array()[0];
  check(!err, "Invalid " + err?.path, 422);
  r.b = matchedData(r, { locations: ["body"] });
  r.page = Math.max(1, Math.min(10000, parseInt(r.query.page) || 1));
}

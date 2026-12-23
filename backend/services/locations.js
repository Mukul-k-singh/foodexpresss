import { Address, Restaurant, Settings, User, tx } from "../models/index.js";
import { ApiError, check, find, hash, same } from "../utils/index.js";
import { open } from "./catalog.js";

export const point = ({ lat, lng }) => ({
  type: "Point",
  coordinates: [lng, lat],
});
export const hasPin = (a) => Number.isFinite(a?.lat) && Number.isFinite(a?.lng);
export async function saveAddress({ u, b, params }) {
  return tx(async () => {
    const address = [
      b.house,
      b.street,
      b.locality,
      b.landmark,
      b.city,
      b.state,
      b.pin,
    ]
      .filter(Boolean)
      .join(", ");
    const data = { ...b, address, demo: false };
    const doc = params.id
      ? await find(
          Address.findOneAndUpdate(
            { _id: params.id, user: u.id },
            { $set: { ...data, landmark: b.landmark || "" } },
            { new: true, runValidators: true },
          ),
        )
      : await Address.create({ ...data, user: u.id });
    if (b.makeDefault)
      await User.updateOne({ _id: u.id }, { defaultAddress: doc.id });
    else if (b.makeDefault === false && params.id)
      await User.updateOne(
        { _id: u.id, defaultAddress: doc.id },
        { $unset: { defaultAddress: 1 } },
      );
    return doc;
  });
}
export async function makeDefault({ u, params }) {
  return tx(async () => {
    const doc = await find(
      Address.findOneAndUpdate(
        { _id: params.id, user: u.id },
        { $set: { updatedAt: new Date() } },
        { new: true },
      ),
    );
    check(hasPin(doc), "Edit this address to add a delivery pin first", 422);
    await User.updateOne({ _id: u.id }, { defaultAddress: doc.id });
    return doc;
  });
}
export async function removeAddress({ u, params }) {
  return tx(async () => {
    const doc = await find(
      Address.findOneAndDelete({ _id: params.id, user: u.id }),
    );
    await User.updateOne(
      { _id: u.id, defaultAddress: doc.id },
      { $unset: { defaultAddress: 1 } },
    );
    return true;
  });
}
// Same indexed radius and pricing calculation for discovery, quoting and placement.
export async function serviceArea(pin, restaurant, base) {
  if (!hasPin(pin)) return [];
  const query = { approval: "approved", active: true };
  if (restaurant) query._id = restaurant;
  const rows = await Restaurant.aggregate([
    {
      $geoNear: {
        key: "geo",
        near: point(pin),
        spherical: true,
        maxDistance: 50000,
        distanceField: "meters",
        query,
      },
    },
    {
      $match: {
        $expr: { $lte: ["$meters", { $multiply: ["$radiusKm", 1000] }] },
      },
    },
  ]);
  const fee = base ?? (await Settings.findOne({ key: "main" }))?.fee ?? 39;
  return rows.map(({ meters, ...s }) => ({
    ...s,
    open: open(s),
    distanceKm: +(meters / 1000).toFixed(2),
    minutes: 20 + Math.ceil(meters / 250),
    deliveryFee: fee + Math.ceil(Math.max(0, meters - 2000) / 1000) * 6,
  }));
}
export const nearby = ({ b }) => serviceArea(b);

const cache = new Map();
let nextAllowed = 0,
  busy = false;
export async function lookup({ b }) {
  const reverse = hasPin(b);
  const params = reverse
    ? { lat: b.lat.toFixed(3), lon: b.lng.toFixed(3), limit: 1 }
    : { q: b.query, limit: 6 };
  const key = hash(JSON.stringify(params)),
    hit = cache.get(key);
  if (hit?.until > Date.now()) return hit.data;
  check(
    !busy && Date.now() >= nextAllowed,
    "Please wait a moment before another lookup.",
    429,
  );
  busy = true;
  nextAllowed = Date.now() + 1500;
  try {
    const base = (process.env.PHOTON_URL || "https://photon.komoot.io").replace(
      /\/$/,
      "",
    );
    const url =
      base +
      (reverse ? "/reverse?" : "/api/?") +
      new URLSearchParams({ ...params, lang: "en" });
    const res = await fetch(url, {
      signal: AbortSignal.timeout(7500),
      headers: { "User-Agent": "FoodExpress-local-demo/1.0" },
    });
    if (res.status === 429) {
      nextAllowed =
        Date.now() +
        Math.max(60, Number(res.headers.get("retry-after")) || 0) * 1000;
      throw new ApiError("Location service is busy. Use manual entry.", 429);
    }
    if (!res.ok) throw Error();
    const data = (await res.json()).features.map(
      ({ properties: p, geometry: g }) => {
        const [lng, lat] = g.coordinates;
        const city =
          p.city ||
          p.town ||
          p.village ||
          (["city", "town", "village"].includes(p.type) ? p.name : "") ||
          p.county ||
          "";
        return {
          lat,
          lng,
          city,
          locality:
            p.district ||
            p.locality ||
            p.suburb ||
            p.neighbourhood ||
            (p.name !== city ? p.name : "") ||
            "",
          state: p.state || "",
          pin: p.postcode || "",
          street: p.street || "",
          label: [
            ...new Set(
              [
                p.name,
                p.street,
                p.district,
                city,
                p.state,
                p.postcode,
                p.country,
              ].filter(Boolean),
            ),
          ].join(", "),
        };
      },
    );
    if (cache.size >= 200) cache.delete(cache.keys().next().value);
    cache.set(key, { data, until: Date.now() + 900000 });
    return data;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(
      "Location lookup unavailable. Choose a pin and enter the details manually.",
      503,
    );
  } finally {
    busy = false;
  }
}

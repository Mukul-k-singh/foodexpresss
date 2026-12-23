import {
  Restaurant,
  Category,
  Food,
  Review,
  User,
  Order,
  tx,
} from "../models/index.js";
import { check, find, list, same } from "../utils/index.js";
export function open(s) {
  const now = new Date(Date.now() + 19800000).toISOString().slice(11, 16);
  return (
    s.active &&
    s.approval === "approved" &&
    (s.opens < s.closes
      ? now >= s.opens && now < s.closes
      : now >= s.opens || now < s.closes)
  );
}
export async function own(u, id) {
  const s = await find(Restaurant.findById(id));
  check(u.role === "admin" || same(s.owner, u.id));
  return s;
}
export async function shops(r) {
  const filter = { approval: "approved" };
  if (r.query.mine === "1") {
    check(r.u?.role === "owner");
    delete filter.approval;
    filter.owner = r.u.id;
  }
  if (r.u?.role === "admin") delete filter.approval;
  if (typeof r.query.q === "string" && r.query.q.trim()) {
    const term = {
      $regex: r.query.q.replace(/[^a-zA-Z0-9 ]/g, "").slice(0, 50),
      $options: "i",
    };
    filter.$or = [
      { name: term },
      { cuisine: term },
      { _id: { $in: await Food.distinct("restaurant", { name: term }) } },
    ];
  }
  if (r.query.cuisine) filter.cuisine = String(r.query.cuisine);
  if (Number(r.query.rating)) filter.rating = { $gte: Number(r.query.rating) };
  if (Number(r.query.cost)) filter.cost = { $lte: Number(r.query.cost) };
  const shops = await list(Restaurant, filter, r).sort(
    r.query.sort === "cost"
      ? { cost: 1 }
      : r.query.sort === "rating"
        ? { rating: -1 }
        : { createdAt: -1 },
    { override: true },
  );
  return shops.map((s) => ({ ...s.toObject(), open: open(s) }));
}
export async function shop({ u, b, params }) {
  if (b.lat !== undefined || b.lng !== undefined) {
    check(
      Number.isFinite(b.lat) && Number.isFinite(b.lng),
      "Both coordinates required",
      422,
    );
    b.geo = { type: "Point", coordinates: [b.lng, b.lat] };
    delete b.lat;
    delete b.lng;
  }
  if (!params.id) return Restaurant.create({ ...b, owner: u.id });
  const s = await own(u, params.id);
  return Object.assign(s, b).save();
}
export async function withFeedback(query) {
  const foods = await query.lean();
  const ids = foods.map((f) => f._id);
  const [scores, sales] = await Promise.all([
    Review.aggregate([
      { $match: { item: { $in: ids } } },
      { $group: { _id: "$item", rating: { $avg: "$rating" } } },
    ]),
    Order.aggregate([
      {
        $match: {
          status: "DELIVERED",
          restaurant: { $in: foods.map((f) => f.restaurant) },
        },
      },
      { $unwind: "$lines" },
      {
        $group: {
          _id: "$lines.item",
          restaurant: { $first: "$restaurant" },
          count: { $sum: "$lines.qty" },
        },
      },
    ]),
  ]);
  const ratings = new Map(
      scores.map((x) => [String(x._id), +x.rating.toFixed(1)]),
    ),
    sold = new Map(sales.map((x) => [String(x._id), x.count]));
  const peak = new Map();
  for (const x of sales)
    peak.set(
      String(x.restaurant),
      Math.max(x.count, peak.get(String(x.restaurant)) || 0),
    );
  return foods.map((f) => ({
    ...f,
    bestseller:
      !!sold.get(String(f._id)) &&
      sold.get(String(f._id)) === peak.get(String(f.restaurant)),
    dishRating: ratings.get(String(f._id)),
    delivered: sold.get(String(f._id)) || 0,
  }));
}
export async function catalog({ params, u }) {
  const s = await find(Restaurant.findById(params.id));
  check(
    s.approval === "approved" || same(s.owner, u?.id) || u?.role === "admin",
  );
  const filter = { restaurant: s.id };
  return {
    shop: { ...s.toObject(), open: open(s) },
    categories: await Category.find(filter),
    items: await withFeedback(Food.find(filter)),
    reviews: await Review.find(filter).sort("-createdAt").limit(100),
  };
}
export const manage = (model) => (r) =>
  tx(async () => {
    const { u, b, params, method } = r;
    const doc = params.id
      ? await find(model.findById(params.id))
      : new model({ restaurant: b.restaurant });
    await own(u, doc.restaurant);
    if (method === "DELETE") {
      if (model === Category)
        check(
          !(await Food.exists({ category: doc.id })),
          "Move dishes first",
          409,
        );
      await doc.deleteOne();
      return true;
    }
    if (b.category)
      await find(
        Category.findOne({ _id: b.category, restaurant: doc.restaurant }),
      );
    if (model === Food && b.image && b.image !== doc.image)
      doc.tile = undefined;
    return Object.assign(doc, b).save();
  });
export async function review({ u, b }) {
  return tx(async () => {
    const o = await find(
      Order.findOne({ _id: b.order, user: u.id, status: "DELIVERED" }),
    );
    if (b.item) check(o.lines.some((l) => same(l.item, b.item)));
    const doc = await Review.create({
      ...b,
      user: u.id,
      restaurant: o.restaurant,
    });
    if (!b.item) {
      const ratings = await Review.find({
        restaurant: o.restaurant,
        item: null,
      });
      await Restaurant.updateOne(
        { _id: o.restaurant },
        {
          rating: +(
            ratings.reduce((n, x) => n + x.rating, 0) / ratings.length
          ).toFixed(1),
        },
      );
    }
    return doc;
  });
}

import { serviceArea } from "./locations.js";
import crypto from "node:crypto";
import {
  User,
  Restaurant,
  Food,
  Cart,
  Order,
  Settings,
  Coupon,
  Payment,
  Address,
  Notice,
  Partner,
  Assignment,
  steps,
  tx,
} from "../models/index.js";
import { check, find, same, list, ApiError } from "../utils/index.js";
import { open } from "./catalog.js";
import { charge, settle } from "./payment.js";
export async function scope(u) {
  if (u.role === "owner")
    return {
      restaurant: {
        $in: await Restaurant.find({ owner: u.id }).distinct("_id"),
      },
    };
  return u.role === "customer"
    ? { user: u.id }
    : u.role === "partner"
      ? { partner: u.id }
      : {};
}
export async function orders(r) {
  return list(
    Order,
    await scope(r.u),
    r,
    r.u.role === "customer" ? "+otp" : "",
  );
}
export async function cart({ u, b }) {
  return tx(async () => {
    const user = u.id;
    if (b.order) {
      const o = await find(Order.findOne({ _id: b.order, user }));
      b.lines = o.lines.map((l) => ({ item: l.item, qty: l.qty }));
    }
    const ids = b.lines.map((l) => String(l.item));
    if (!ids.length) {
      await Cart.deleteOne({ user });
      return [];
    }
    const items = await Food.find({ _id: { $in: ids }, active: true });
    check(
      items.length === ids.length &&
        items.every((i) => same(i.restaurant, items[0].restaurant)),
      "Choose available items from one restaurant",
      409,
    );
    return Cart.findOneAndUpdate(
      { user },
      { restaurant: items[0].restaurant, lines: b.lines },
      { upsert: true, new: true, runValidators: true },
    );
  });
}
export async function quote({ u, b }) {
  const c = await Cart.findOne({ user: u.id });
  if (!c) return { lines: [], total: 0 };
  const s = await find(Restaurant.findById(c.restaurant));
  const foods = await Food.find({ _id: { $in: c.lines.map((l) => l.item) } });
  const lines = c.lines.map(({ item, qty }) => {
    const f = foods.find((i) => same(i.id, item));
    check(f?.active, "Dish unavailable. Clear your cart to continue.", 409);
    return {
      item,
      qty,
      price: f.price,
      name: f.name,
      image: f.image || s.image,
      tile: f.tile,
    };
  });
  const subtotal = lines.reduce((n, l) => n + l.price * l.qty, 0);
  const { tax: rate, fee: base } = (await Settings.findOne({
    key: "main",
  })) || {
    tax: 5,
    fee: 39,
  };
  const addr = b.address
    ? await find(Address.findOne({ _id: b.address, user: u.id }))
    : null;
  const [area] = await serviceArea(addr || b, s._id, base);
  const fee = area?.deliveryFee ?? base;
  const coupon = b.coupon
    ? await find(Coupon.findOne({ code: b.coupon, active: true }))
    : null;
  const discount = Math.round((subtotal * (coupon?.percent || 0)) / 100),
    tax = Math.round(((subtotal - discount) * rate) / 100);
  return {
    cartId: c.id,
    deliverable: !!area && area.open,
    quotedAddress: addr?.id,
    distanceKm: area?.distanceKm,
    minutes: area?.minutes,
    restaurant: s.id,
    restaurantName: s.name,
    pickup: s.name + " · " + s.address,
    lines,
    subtotal,
    tax,
    discount,
    fee,
    total: subtotal - discount + fee + tax,
    open: open(s),
    coupon: b.coupon,
  };
}
async function notify(o, message, extra = []) {
  const s = await Restaurant.findById(o.restaurant);
  for (const user of [o.user, s.owner, o.partner, ...extra].filter(Boolean))
    await Notice.create({ user, order: o.id, message });
}
export async function checkout(r) {
  const { u, b } = r;
  const result = await tx(async () => {
    const prior = await Payment.findOne({ user: u.id, key: b.key });
    if (prior) return prior.order ? find(Order.findById(prior.order)) : null;
    const q = await quote(r);
    check(q.lines.length && q.open, "Cart empty or restaurant closed", 409);
    check(
      q.deliverable && q.quotedAddress === String(b.address),
      "Outside delivery area or missing delivery pin. Change your address.",
      409,
    );
    check(
      !b.cartId || q.cartId === b.cartId,
      "Cart changed. Review the updated items.",
      409,
    );
    check(
      b.expectedTotal === undefined || b.expectedTotal === q.total,
      "The total changed. Review your updated quote.",
      409,
    );
    const a = await find(Address.findOne({ _id: b.address, user: u.id }));
    check(
      [
        "fullName",
        "mobile",
        "house",
        "street",
        "locality",
        "city",
        "state",
        "pin",
        "addressType",
      ].every((k) => a[k]?.trim()),
      "Complete your delivery address and contact details.",
      422,
    );
    const p = await charge(u.id, b, q.total);
    if (p.status === "Failed") return null;
    const o = await Order.create({
      ...q,
      user: u.id,
      key: b.key,
      address: a.address,
      deliverySnapshot: a.toObject(),
      estimatedMinutes: q.minutes,
      method: b.method,
      paid: b.method === "Online",
      status: "PLACED",
      history: [{ status: "PLACED", by: u.id, at: new Date() }],
      otp: String(crypto.randomInt(100000, 1000000)),
    });
    p.order = o.id;
    await p.save();
    await Cart.deleteOne({ user: u.id });
    await notify(o, "New order · " + o.pickup);
    return Order.findById(o.id).select("+otp");
  });
  return check(result, "Simulated payment failed", 402);
}
export async function update({ u, b, params }) {
  const result = await tx(async () => {
    const o = await find(
      Order.findOne({ _id: params.id, ...(await scope(u)) }).select("+otp"),
    );
    const i = steps.indexOf(o.status),
      next = b.status;
    check(i >= 0 && i < 6, "Order is closed", 409);
    const old = o.partner;
    let msg = next;
    if (b.partner) {
      check(u.role === "admin" && i >= 1 && i <= 3);
      await find(
        User.findOne({
          _id: b.partner,
          role: "partner",
          active: true,
          approval: "approved",
        }),
      );
      await find(Partner.findOne({ user: b.partner, online: true }));
      await Assignment.updateMany(
        { order: o.id, status: { $in: ["Offered", "Accepted"] } },
        { status: "Reassigned" },
      );
      await Assignment.create({
        order: o.id,
        partner: b.partner,
        status: "Offered",
      });
      o.location = undefined;
      o.attempts = 0;
      o.partner = b.partner;
      o.assignment = "Offered";
      msg = "Delivery assigned";
    } else if (b.answer) {
      check(u.role === "partner" && o.assignment === "Offered");
      o.assignment = b.answer;
      msg = "Delivery " + b.answer;
      await Assignment.updateOne(
        { order: o.id, partner: u.id, status: "Offered" },
        { status: b.answer },
      );
      if (b.answer === "Declined") o.partner = undefined;
    } else if (b.lat !== undefined) {
      check(u.role === "partner" && o.assignment === "Accepted");
      o.location = { ...b, at: new Date() };
      msg = null;
    } else {
      const valid =
        next === "CANCELLED"
          ? (u.role === "customer" && i === 0) || (u.role === "admin" && i <= 3)
          : next === "REJECTED"
            ? u.role === "owner" && i === 0
            : next === steps[i + 1] &&
              (i < 3
                ? u.role === "owner"
                : u.role === "partner" && o.assignment === "Accepted");
      check(valid, "Invalid transition", 409);
      if (next === "DELIVERED") {
        check(o.attempts < 6, "OTP locked", 429);
        if (!o.otp || o.otp !== b.otp) {
          o.attempts++;
          await o.save();
          return false;
        }
        await Partner.updateOne({ user: u.id }, { $inc: { earnings: o.fee } });
        await Assignment.updateOne(
          { order: o.id, partner: u.id, status: "Accepted" },
          { status: "Completed" },
        );
        o.assignment = "Completed";
      }
      if (next === "CANCELLED" && old) {
        await Assignment.updateMany(
          { order: o.id, status: { $in: ["Offered", "Accepted"] } },
          { status: "Cancelled" },
        );
        o.assignment = "Cancelled";
      }
      o.status = next;
      o.history.push({ by: u.id, at: new Date(), status: next });
      await settle(o);
    }
    await o.save();
    if (msg) await notify(o, msg, old && !same(old, o.partner) ? [old] : []);
    return true;
  });
  return check(result, "Incorrect OTP", 400);
}

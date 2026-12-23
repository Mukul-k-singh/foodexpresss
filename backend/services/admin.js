import {
  Order,
  Refund,
  Payment,
  User,
  Partner,
  Restaurant,
  Complaint,
  Audit,
  tx,
} from "../models/index.js";
import { find, check } from "../utils/index.js";
import { scope } from "./orders.js";
export const moderate =
  (model) =>
  ({ u, b, params }) =>
    tx(async () => {
      const d = await find(model.findById(params.id));
      if (model === User) {
        check(d.role !== "admin");
        if (b.active === false || b.approval === "rejected") d.version++;
        if (b.active === false || (b.approval && b.approval !== "approved"))
          await Partner.updateOne({ user: d.id }, { online: false });
        if (
          d.role === "owner" &&
          (b.active === false || b.approval === "rejected")
        )
          await Restaurant.updateMany({ owner: d.id }, { active: false });
      }
      if (model === Restaurant && b.approval === "approved")
        await find(
          User.findOne({ _id: d.owner, active: true, approval: "approved" }),
        );
      if (model === Refund) {
        check(d.status === "Pending", "Already resolved", 409);
        if (b.status === "Approved") {
          await find(
            Payment.findOneAndUpdate(
              { order: d.order, status: "Paid" },
              { status: "Refunded" },
            ),
          );
          await Order.updateOne({ _id: d.order }, { paid: false });
        }
      }
      return Object.assign(d, b).save();
    });
export const ticket =
  (model) =>
  async ({ u, b }) => {
    const o = await find(Order.findOne({ _id: b.order, user: u.id }));
    if (model === Refund) check(o.paid && o.status === "DELIVERED");
    return model.create({ ...b, user: u.id, status: "Pending" });
  };
export async function stats({ u }) {
  const filter = await scope(u),
    s = {
      users: await User.countDocuments(),
      restaurants: await Restaurant.countDocuments(
        u.role === "owner" ? { owner: u.id } : {},
      ),
      orders: 0,
      revenue: 0,
      daily: {},
      monthly: {},
      popular: {},
      statuses: {},
      today: 0,
      week: 0,
      month: 0,
    };
  if (u.role !== "admin") delete s.users;
  const add = (obj, key, n = 1) =>
    (obj[key] = (Object.hasOwn(obj, key) ? obj[key] : 0) + n);
  for await (const o of Order.find(filter).sort("createdAt").lean().cursor()) {
    const date = new Date(+o.createdAt + 19800000).toISOString(),
      age = Date.now() - o.createdAt;
    s.orders++;
    add(s.daily, date.slice(0, 10));
    add(s.statuses, o.status);
    add(s.popular, o.pickup.split(" · ")[0]);
    if (o.status === "DELIVERED" && o.paid) {
      s.revenue += o.total;
      add(s.monthly, date.slice(0, 7), o.total);
      if (age < 86400000) s.today += o.total;
      if (age < 604800000) s.week += o.total;
      if (age < 2592000000) s.month += o.total;
    }
  }
  return s;
}

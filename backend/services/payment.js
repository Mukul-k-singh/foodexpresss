import { Payment, Refund } from "../models/index.js";
export async function charge(user, { method, key }, amount) {
  return Payment.create({
    user,
    key,
    amount,
    method,
    status:
      method === "Fail" ? "Failed" : method === "Online" ? "Paid" : "Pending",
  });
}
export async function settle(o) {
  if (o.status === "DELIVERED") {
    o.paid = true;
    await Payment.updateOne({ order: o.id }, { status: "Paid" });
  } else if (["CANCELLED", "REJECTED"].includes(o.status)) {
    if (o.paid)
      await Refund.create({
        order: o.id,
        user: o.user,
        message: o.status,
        status: "Pending",
      });
    else await Payment.updateOne({ order: o.id }, { status: "Void" });
  }
}

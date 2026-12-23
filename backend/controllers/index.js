import fs from "node:fs/promises";
import { check } from "../utils/index.js";
import { authenticate, permit } from "../middleware/auth.js";
import { validate } from "../validators/index.js";
import { Audit, Order, Restaurant, User } from "../models/index.js";
export const controller = (route, io) => async (r, res) => {
  const token = r.headers.authorization?.split(" ")[1];
  if (route.role !== "public" || (token && route.method === "get")) {
    r.u = await authenticate(token);
    if (route.role !== "public") permit(r.u, route.role);
  }
  await validate(r, route);
  if (route.fields === "file") {
    const data = r.file?.buffer,
      magic = data?.subarray(0, 8).toString("hex");
    const ext = magic?.startsWith("ffd8ff")
      ? "jpg"
      : magic === "89504e470d0a1a0a"
        ? "png"
        : null;
    check(ext, "JPEG or PNG required", 422);
    r.filename = crypto.randomUUID() + "." + ext;
    await fs.writeFile("uploads/" + r.filename, data);
  }
  const data = await route.handler(r, res);
  if (route.method !== "get" && r.u) {
    if (r.u.role === "admin")
      await Audit.create({
        user: r.u.id,
        action: r.method + " " + route.path,
        target: r.params.id || data?.id,
      });
    if (/^(orders|delivery\/)/.test(route.path)) {
      const id = r.params.id || data.id,
        o = await Order.findById(id);
      if (o) {
        const shop = await Restaurant.findById(o.restaurant);
        const users = [
          shop.owner,
          o.user,
          o.partner,
          ...(await User.find({ role: "admin" }).distinct("_id")),
        ].filter(Boolean);
        for (const uid of users) io.to("user:" + uid).emit("update");
        io.to("order:" + id).emit("update");
      }
    }
    if (route.path === "delivery")
      for (const id of await User.find({ role: "admin" }).distinct("_id"))
        io.to("user:" + id).emit("update");
    if (route.path.startsWith("admin/users/"))
      io.to("user:" + r.params.id).emit("update");
  }
  res
    .status(
      route.method === "post" &&
        [
          "orders",
          "restaurants",
          "auth/register",
          "food-items",
          "categories",
          "reviews",
        ].includes(route.path)
        ? 201
        : 200,
    )
    .json({ data });
};

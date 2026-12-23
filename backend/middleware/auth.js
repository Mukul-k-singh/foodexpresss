import jwt from "jsonwebtoken";
import { User } from "../models/index.js";
import { check } from "../utils/index.js";
export const sign = (u, type, expiresIn) =>
  jwt.sign({ sub: String(u.id), v: u.version, type }, process.env.JWT_SECRET, {
    expiresIn,
    jwtid: crypto.randomUUID(),
  });
export async function authenticate(token, type = "access") {
  let p;
  try {
    p = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    check(false, "Session expired", 401);
  }
  const u = await User.findById(p.sub);
  check(
    p.type === type && u?.active && u.version === p.v,
    "Invalid session",
    401,
  );
  return u;
}
export function permit(u, roles) {
  check(
    roles === "all" ||
      (roles.split(" ").includes(u.role) && u.approval === "approved"),
    "Approval or role required",
  );
}

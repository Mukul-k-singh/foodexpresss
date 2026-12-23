import crypto from "node:crypto";
export class ApiError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
export function check(ok, message = "Forbidden", status = 403) {
  if (!ok) throw new ApiError(message, status);
  return ok;
}
export async function find(query) {
  return check(await query, "Not found", 404);
}
export const same = (a, b) => !!a && String(a) === String(b),
  hash = (s) => crypto.createHash("sha256").update(s).digest("hex"),
  secret = () => crypto.randomBytes(32).toString("hex");
export function list(model, filter, r, select = "") {
  return model
    .find(filter)
    .select(select)
    .sort({ createdAt: -1 })
    .skip((r.page - 1) * 50)
    .limit(50);
}

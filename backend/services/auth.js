import bcrypt from "bcrypt";
import mail from "nodemailer";
import { User, Partner, Session, tx } from "../models/index.js";
import { sign, authenticate } from "../middleware/auth.js";
import { check, hash, secret, find } from "../utils/index.js";
const ttl = 604800000,
  cookie = () => ({
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/api/v1/auth",
  });
async function issue(u, res) {
  const refresh = sign(u, "refresh", "7d");
  await Session.create({
    user: u.id,
    hash: hash(refresh),
    expires: new Date(Date.now() + ttl),
  });
  res.cookie("refresh", refresh, { ...cookie(), maxAge: ttl });
  return { access: sign(u, "access", "15m"), user: await User.findById(u.id) };
}
export async function register({ b }, res) {
  const { email, name, password, role } = b;
  const u = await tx(async () => {
    const u = await User.create({
      email,
      name,
      password: await bcrypt.hash(password, 12),
      role,
      approval: role === "customer" ? "approved" : "pending",
    });
    if (role === "partner") await Partner.create({ user: u.id });
    return u;
  });
  return issue(u, res);
}
export async function login({ b }, res) {
  const u = await User.findOne({ email: b.email }).select("+password");
  check(
    u?.active && (await bcrypt.compare(b.password, u.password)),
    "Invalid login",
    401,
  );
  return issue(u, res);
}
export async function refresh(r, res) {
  const t = r.cookies.refresh,
    u = await authenticate(t, "refresh");
  check(
    await Session.findOneAndDelete({ hash: hash(t) }),
    "Expired session",
    401,
  );
  return issue(u, res);
}
export async function logout(r, res) {
  const current = await Session.findOneAndDelete({
    hash: hash(r.cookies.refresh || ""),
  });
  if (current)
    await User.updateOne({ _id: current.user }, { $inc: { version: 1 } });
  res.clearCookie("refresh", cookie());
  return true;
}
export async function forgot({ b }) {
  const token = secret(),
    u = await User.findOneAndUpdate(
      { email: b.email },
      { reset: hash(token), expires: new Date(Date.now() + 900000) },
    );
  if (u) {
    const url = process.env.ORIGIN + "/reset?token=" + token;
    if (process.env.SMTP_URL)
      await mail
        .createTransport(process.env.SMTP_URL)
        .sendMail({
          from: process.env.MAIL_FROM,
          to: u.email,
          subject: "Reset FoodExpress password",
          text: url,
        });
    else if (process.env.NODE_ENV === "development")
      console.log("Local reset link", url);
  }
  return true;
}
export async function password({ u, b }) {
  const filter = u
    ? { _id: u.id }
    : { reset: hash(b.token), expires: { $gt: new Date() } };
  if (u)
    check(
      await bcrypt.compare(
        b.current,
        (await find(User.findById(u.id).select("+password"))).password,
      ),
    );
  const pw = await bcrypt.hash(b.password, 12);
  return tx(async () => {
    const account = await find(
      User.findOneAndUpdate(filter, {
        $set: { password: pw },
        $inc: { version: 1 },
        $unset: { reset: 1, expires: 1 },
      }),
    );
    await Session.deleteMany({ user: account.id });
    return true;
  });
}

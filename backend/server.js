import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookies from "cookie-parser";
import multer from "multer";
import { rateLimit } from "express-rate-limit";
import swagger from "swagger-ui-express";
import http from "node:http";
import { routes } from "./routes/index.js";
import { controller } from "./controllers/index.js";
import { connect } from "./models/index.js";
import { sockets } from "./sockets/index.js";
import { spec } from "./docs/api.js";
import { ApiError } from "./utils/index.js";
if (!(process.env.JWT_SECRET?.length >= 32 && process.env.ORIGIN))
  throw Error("Configure .env first");
if (
  process.env.NODE_ENV === "production" &&
  (!process.env.SMTP_URL || !process.env.MAIL_FROM)
)
  console.warn("Password reset mail is disabled until SMTP is configured");
await connect();
const app = express(),
  server = http.createServer(app),
  io = sockets(server);
app.use(
  helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }),
  cors({ origin: process.env.ORIGIN, credentials: true }),
  cookies(),
  express.json({ limit: "64kb" }),
);
app.use("/uploads", express.static("uploads"));
app.use("/api-docs", swagger.serve, swagger.setup(spec));
app.use(
  "/api/v1",
  rateLimit({ limit: 600, windowMs: 60000, message: { error: "Slow down" } }),
  (r, res, next) => {
    if (
      (r.headers.origin &&
        ![
          process.env.ORIGIN,
          "http://localhost:5001",
          "http://127.0.0.1:5000",
        ].includes(r.headers.origin)) ||
      (r.headers["sec-fetch-site"] === "cross-site" && r.cookies.refresh)
    )
      return res.status(403).json({ error: "Invalid origin" });
    next();
  },
);
app.use(
  "/api/v1/auth",
  rateLimit({ limit: 40, windowMs: 60000, message: { error: "Slow down" } }),
);
app.use("/api/v1/locations", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
app.use(
  ["/api/v1/locations/search", "/api/v1/locations/reverse"],
  rateLimit({
    limit: 10,
    windowMs: 60000,
    message: { error: "Please wait before searching again." },
  }),
);
for (const route of routes)
  app[route.method](
    "/api/v1/" + route.path,
    ...(route.fields === "file"
      ? [
          multer({ limits: { fileSize: 3000000, files: 1, fields: 0 } }).single(
            "file",
          ),
        ]
      : []),
    controller(route, io),
  );
app.use((r, res) => res.status(404).json({ error: "Not found" }));
app.use((e, r, res, next) => {
  const status =
    e.status ||
    (e.code === 11000
      ? 409
      : ["ValidationError", "CastError", "MulterError"].includes(e.name)
        ? 422
        : 500);
  if (status === 500) console.error(e.name, e.code, e.stack?.split("\n")[1]);
  res.status(status).json({
    error:
      e instanceof ApiError
        ? e.message
        : status === 409
          ? "Duplicate record"
          : status === 500
            ? "Server error"
            : "Invalid request",
  });
});


const port = Number(process.env.PORT || 5001);
const host = process.env.HOST || "127.0.0.1";

server.listen(port, host, () =>
  console.log(`API http://${host}:${port}`)
);
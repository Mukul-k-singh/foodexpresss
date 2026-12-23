import fs from "node:fs";
import crypto from "node:crypto";
if (!fs.existsSync(".env"))
  fs.writeFileSync(
    ".env",
    fs
      .readFileSync(".env.example", "utf8")
      .replace(
        "JWT_SECRET=",
        "JWT_SECRET=" + crypto.randomBytes(48).toString("hex"),
      )
      .replace(
        "DEMO_PASSWORD=",
        "DEMO_PASSWORD=" + crypto.randomBytes(12).toString("hex"),
      ),
    { mode: 0o600 },
  );

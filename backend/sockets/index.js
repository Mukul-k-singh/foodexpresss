import { Server } from "socket.io";
import { authenticate } from "../middleware/auth.js";
import { Order } from "../models/index.js";
import { scope } from "../services/orders.js";
export function sockets(server) {
  const io = new Server(server, { cors: { origin: process.env.ORIGIN } });
  io.use(async (s, next) => {
    try {
      s.u = await authenticate(s.handshake.auth.token);
      next();
    } catch {
      next(Error("Unauthorized"));
    }
  });
  io.on("connection", (s) => {
    s.join("user:" + s.u.id);
    s.on("watch", async (id) => {
      try {
        const u = await authenticate(s.handshake.auth.token);
        if (
          typeof id === "string" &&
          u.approval === "approved" &&
          (await Order.exists({ _id: id, ...(await scope(u)) }))
        )
          s.join("order:" + id);
      } catch {}
    });
    const timer = setInterval(async () => {
      try {
        await authenticate(s.handshake.auth.token);
      } catch {
        s.disconnect();
      }
    }, 60000);
    s.on("disconnect", () => clearInterval(timer));
  });
  return io;
}

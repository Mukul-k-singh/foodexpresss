import { useEffect, useRef } from "react";
import { call, set, store, useApp } from "./core";
import { toast } from "./toast";

// Serialize full-cart writes. Only the newest server quote may replace the
// optimistic quantities, even if a location change arrives during a write.
export function useCartSync(destination, selected) {
  const { user, revision } = useApp();
  const queue = useRef(Promise.resolve()),
    latest = useRef(0),
    active = useRef(true);
  const current = () =>
    active.current && store.getState().user?._id === user?._id;
  const read = () => store.getState().cart;
  const storageKey = "foodexpress:coupon:" + user?._id;
  function restoredCoupon() {
    if (read().loaded) return read().coupon;
    try {
      return sessionStorage.getItem(storageKey) || undefined;
    } catch {
      return undefined;
    }
  }
  function rememberCoupon(coupon) {
    try {
      if (coupon) sessionStorage.setItem(storageKey, coupon);
      else sessionStorage.removeItem(storageKey);
    } catch {
      /* Storage may be disabled. The server cart remains usable. */
    }
  }
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      latest.current++;
    };
  }, []);
  function sync({ lines, coupon = restoredCoupon(), apply = false } = {}) {
    if (store.getState().placing) return;
    const version = ++latest.current;
    const valid = () => current() && version === latest.current;
    const quote = (code) =>
      call("cart/quote", "post", { ...destination, coupon: code });
    set({ cart: { ...read(), pending: true, error: null } });
    queue.current = queue.current.then(async () => {
      if (!current()) return;
      let failure;
      if (lines) {
        try {
          await call("cart", "put", {
            lines: lines.map(({ item, qty }) => ({ item, qty })),
          });
        } catch (e) {
          failure = e.message;
        }
      }
      if (!valid()) return;
      try {
        let result;
        try {
          result = await quote(coupon);
        } catch (e) {
          if (!coupon || !valid()) throw e;
          failure = apply
            ? "Coupon could not be applied: " + e.message
            : e.message;
          result = await quote(apply ? read().coupon : undefined);
        }
        if (!valid()) return;
        rememberCoupon(result.coupon);
        set({ cart: { ...result, loaded: true } });
        if (failure) toast(failure);
        else if (apply) toast(coupon ? "Coupon applied" : "Coupon removed");
      } catch (e) {
        if (valid())
          set({
            cart: {
              ...read(),
              pending: false,
              error: e.message,
              deliverable: false,
            },
          });
      }
    });
    return queue.current;
  }
  const pin = JSON.stringify(destination);
  useEffect(() => {
    if (user?.role === "customer") sync();
  }, [user?._id, revision, pin, selected]);
  function change(food, shop, qty) {
    if (store.getState().placing) return;
    const cart = read(),
      swap = cart.restaurant && cart.restaurant !== shop._id;
    if (
      swap &&
      !confirm(
        "Replace the items from " +
          (cart.restaurantName || "your current restaurant") +
          " with items from " +
          shop.name +
          "?",
      )
    )
      return;
    const old = swap ? [] : cart.lines;
    const item = food._id || food.item;
    let lines = old
      .map((l) => (l.item === item ? { ...l, qty } : l))
      .filter((l) => l.qty);
    if (qty && !old.some((l) => l.item === item))
      lines.push({
        item,
        qty,
        price: food.price,
        name: food.name,
        image: food.image || shop.image,
        tile: food.tile,
      });
    const subtotal = lines.reduce((n, l) => n + l.qty * l.price, 0);
    const base = swap ? {} : cart;
    set({
      cart: lines.length
        ? {
            ...base,
            lines,
            subtotal,
            restaurant: shop._id,
            restaurantName: shop.name,
            loaded: true,
            pending: true,
          }
        : { lines: [], loaded: true, pending: true },
    });
    return sync({ lines });
  }
  async function place(method) {
    const cart = read();
    if (
      store.getState().placing ||
      cart.pending ||
      cart.error ||
      !cart.cartId ||
      !cart.deliverable ||
      !selected?._id ||
      selected._id !== cart.quotedAddress
    )
      return;
    set({ placing: true });
    ++latest.current;
    try {
      // A persisted cart gets a new MongoDB ID after each successful checkout.
      // Retries for the same cart must reuse its key, even across page reloads.
      const key =
        method === "Fail" ? crypto.randomUUID() : "checkout-" + cart.cartId;
      const order = await call("orders", "post", {
        key,
        method,
        cartId: cart.cartId,
        address: selected._id,
        coupon: cart.coupon,
        expectedTotal: cart.total,
      });
      if (!order?._id)
        throw Error(
          "Order was not confirmed. Check your orders before retrying.",
        );
      if (current()) {
        rememberCoupon(null);
        set({ cart: { lines: [], loaded: true }, drawer: false });
        return order;
      }
    } finally {
      if (store.getState().user?._id === user._id) set({ placing: false });
    }
  }
  return { change, sync, place };
}

import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  FiShoppingBag,
  FiTrash2,
  FiX,
  FiArrowRight,
  FiTag,
  FiMapPin,
  FiChevronRight,
  FiChevronDown,
  FiPlus,
  FiCheckCircle,
} from "react-icons/fi";
import { useSelector } from "react-redux";
import { useApp, useData, set, reload } from "./core";
import { useDelivery, completeAddress } from "./locations";
import { Picture, Qty } from "./discovery";
import "./cart.css";

const count = (cart) => cart.lines.reduce((sum, line) => sum + line.qty, 0);
const label = (n) => n + " " + (n === 1 ? "item" : "items");
const showDrawer = () => set({ drawer: true });
const close = () => set({ drawer: false });
const money = (n) => "₹" + n.toLocaleString("en-IN");
function Empty() {
  const { user } = useApp();
  return (
    <div className="bag-empty">
      <div className="bag-art" aria-hidden="true">
        <FiShoppingBag />
        <FiPlus />
        <i />
        <i />
      </div>
      <h3>Your cart is empty</h3>
      <p>Choose a dish from the menu to start your order.</p>
      <Link to={user ? "/menu" : "/login"} onClick={close}>
        {user ? "Explore menu" : "Sign in to order"}
        <FiArrowRight />
      </Link>
    </div>
  );
}
function Coupon() {
  const { cart } = useApp(),
    { sync } = useDelivery(),
    coupons = useData("coupons");
  const [code, C] = useState("");
  if (cart.coupon)
    return (
      <div className="bag-applied">
        <FiCheckCircle />
        {cart.coupon}
        <button
          disabled={cart.pending}
          onClick={() => sync({ coupon: null, apply: true })}
        >
          Remove
        </button>
      </div>
    );
  return (
    <>
      <form
        className="bag-code"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.trim()) sync({ coupon: code.trim(), apply: true });
        }}
      >
        <FiTag />
        <input
          aria-label="Coupon code"
          placeholder="Coupon code"
          maxLength={120}
          value={code}
          onChange={(e) => C(e.target.value)}
          required
        />
        <button disabled={cart.pending || !code.trim()}>Apply</button>
      </form>
      {coupons.data?.length > 0 && (
        <details className="bag-promos">
          <summary>Available coupons</summary>
          {coupons.data.map((c) => (
            <button
              key={c._id}
              disabled={cart.pending}
              onClick={() => sync({ coupon: c.code, apply: true })}
            >
              {c.code} · {c.percent}% off
            </button>
          ))}
        </details>
      )}
    </>
  );
}
function DeliveryDetails({ ready, placing }) {
  const { cart } = useApp();
  const { selected, openAddress, method, pay, report } = useDelivery();
  return (
    <section className="bag-checkout">
      <h3>Delivery address</h3>
      {selected?._id ? (
        <>
          <strong>
            {selected.addressType} · {selected.fullName}
          </strong>
          <p>{selected.address}</p>
          <p>{selected.mobile}</p>
        </>
      ) : (
        <p>
          {selected
            ? [selected.locality, selected.city, selected.pin]
                .filter(Boolean)
                .join(", ") || "Map pin selected"
            : "Choose a saved address or add a new one."}
        </p>
      )}
      <button disabled={placing} onClick={openAddress}>
        <FiMapPin />
        {selected?._id ? "Change address" : "Choose delivery address"}
      </button>
      {ready && (
        <p>
          Approx. {cart.distanceKm} km · {cart.minutes} minutes
        </p>
      )}
      <label>
        Payment method
        <select
          disabled={!ready || placing}
          value={method}
          onChange={(e) => {
            pay(e.target.value);
            report("");
          }}
        >
          <option value="COD">Cash on delivery</option>
          <option value="Online">Simulated online payment</option>
          <option value="Fail">Simulate payment failure</option>
        </select>
      </label>
    </section>
  );
}
function OrderAction({ ready, placing, reason }) {
  const { cart } = useApp();
  const { openAddress, place, orderError, report, selected, sync, method } =
    useDelivery();
  const go = useNavigate();
  const needsAddress =
    !completeAddress(selected) ||
    (cart.open && (!cart.deliverable || cart.quotedAddress !== selected._id));
  async function submit() {
    if (placing || cart.pending) return;
    if (!ready) {
      if (needsAddress) openAddress();
      return;
    }
    report("");
    try {
      const order = await place(method);
      if (order) {
        go("/orders/" + order._id + "/confirmation");
        reload();
      }
    } catch (e) {
      report(e.message);
      await sync();
    }
  }

  return (
    <div className="bag-bottom">
      {(orderError || reason) && (
        <p className="bag-hint" aria-live="polite">
          {orderError || reason}
        </p>
      )}
      <button
        className="primary"
        disabled={placing || cart.pending || (!ready && !needsAddress)}
        onClick={submit}
      >
        {placing
          ? "Placing order…"
          : cart.pending
            ? "Updating total…"
            : ready
              ? "Place order · " + money(cart.total)
              : needsAddress
                ? selected?._id
                  ? "Change delivery address"
                  : "Confirm delivery address"
                : "Checkout unavailable"}
        <FiArrowRight />
      </button>
    </div>
  );
}
function Contents({ drawer = false, onCollapse }) {
  const { cart, user } = useApp(),
    { change, sync, selected, openAddress } = useDelivery();
  const shop = {
    _id: cart.restaurant,
    name: cart.restaurantName || cart.pickup?.split(" · ")[0],
  };
  const clear = () => sync({ lines: [] });
  const placing = useSelector((s) => s.placing);
  const blocked = selected && !cart.pending && !cart.deliverable;
  const reason = cart.pending
    ? "Checking delivery and totals…"
    : !cart.open
      ? "This restaurant is closed. Choose an open kitchen."
      : !completeAddress(selected)
        ? selected
          ? "Your area is selected. Confirm your house and contact details."
          : "Choose a delivery address to continue."
        : cart.quotedAddress !== selected._id
          ? "Confirm the address to refresh delivery charges."
          : !cart.deliverable
            ? "Outside this kitchen’s delivery area. Choose another address."
            : !cart.cartId
              ? "Refresh the cart to confirm its contents."
              : "";
  const ready = !reason && !!cart.lines.length && !!user;
  return (
    <>
      <div className="bag-title">
        <FiShoppingBag />
        <h2>Your cart</h2>
        <span aria-live="polite">{label(count(cart))}</span>
        <button
          className="bag-icon"
          onClick={drawer ? close : onCollapse}
          aria-label={drawer ? "Close cart" : "Collapse cart"}
        >
          {drawer ? <FiX /> : <FiChevronRight />}
        </button>
      </div>
      {cart.error ? (
        <div className="bag-error">
          <p>{cart.error}</p>
          <button onClick={() => sync()}>Retry</button>
          {user && (
            <button onClick={openAddress}>Choose delivery address</button>
          )}
          <button onClick={clear}>Clear cart</button>
        </div>
      ) : user && !cart.loaded ? (
        <div className="animate-pulse h-32 rounded-xl bg-orange-50 m-4" />
      ) : !cart.lines.length ? (
        <Empty />
      ) : (
        <>
          <div className="bag-body" inert={placing || undefined}>
            <div className="bag-shop">
              <Link onClick={close} to={"/restaurant/" + shop._id}>
                {shop.name}
                <FiChevronRight />
              </Link>
              <button disabled={cart.pending} onClick={clear}>
                Clear cart
              </button>
            </div>
            <div className="bag-list">
              {cart.lines.map((line) => (
                <div className="bag-line" key={line.item}>
                  <Picture src={line.image} tile={line.tile} alt={line.name} />
                  <div className="bag-line-info">
                    <strong>{line.name}</strong>
                    <span>{money(line.price)} each</span>
                  </div>
                  <button
                    aria-label={"Remove " + line.name}
                    className="bag-icon"
                    onClick={() => change(line, shop, 0)}
                  >
                    <FiTrash2 />
                  </button>
                  <Qty food={line} shop={shop} />
                  <strong className="bag-price">
                    {money(line.price * line.qty)}
                  </strong>
                </div>
              ))}
            </div>
            <Coupon />
            <div className="bag-bill">
              {[
                ["Subtotal", "subtotal"],
                ["Discount", "discount"],
                ["Delivery charges", "fee"],
                ["Taxes", "tax"],
              ].map(([name, key]) => (
                <div key={key}>
                  <span>{name}</span>
                  <span
                    className={
                      key === "discount" && cart.discount ? "saving" : ""
                    }
                  >
                    {cart.pending && key !== "subtotal"
                      ? "…"
                      : blocked && key === "fee"
                        ? "Unavailable"
                        : (key === "discount" && cart.discount ? "−" : "") +
                          money(cart[key] ?? 0)}
                  </span>
                </div>
              ))}
            </div>
            <div className="bag-total">
              <strong>Grand total</strong>
              <strong>
                {cart.pending ? "Updating…" : blocked ? "—" : money(cart.total)}
              </strong>
            </div>
            <DeliveryDetails ready={ready} placing={placing} />
          </div>
          <OrderAction ready={ready} placing={placing} reason={reason} />
        </>
      )}
    </>
  );
}
const desktop = matchMedia("(min-width: 1101px)");
const mobile = matchMedia("(max-width: 680px)");
const preference = "foodexpress.cartCollapsed";

export function useCartVisibility(home, drawer) {
  const { pathname } = useLocation();
  const go = useNavigate();
  const display =
    home && /^\/(menu|restaurants|restaurant\/[^/]+)?\/?$/.test(pathname);
  const [wide, setWide] = useState(desktop.matches);
  const [small, setSmall] = useState(mobile.matches);
  const [tabletOpen, setTabletOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(preference) === "true";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    const resize = () => {
      setWide(desktop.matches);
      setSmall(mobile.matches);
      setTabletOpen(false);
    };
    desktop.addEventListener("change", resize);
    mobile.addEventListener("change", resize);
    return () => {
      desktop.removeEventListener("change", resize);
      mobile.removeEventListener("change", resize);
    };
  }, []);
  const expanded = wide ? !collapsed : !small && tabletOpen;
  function toggle(open) {
    if (!wide) return setTabletOpen(open);
    setCollapsed(!open);
    try {
      localStorage.setItem(preference, String(!open));
    } catch {
      // Keep the in-memory preference when storage is unavailable.
    }
  }
  // A reorder or a cart click on another page explicitly requests an open cart.
  useEffect(() => {
    if (!home || !drawer || mobile.matches) return;
    if (!display) {
      go("/menu");
      return;
    }
    close();
    toggle(true);
  }, [home, drawer, display, wide, go]);
  return {
    display,
    expanded,
    toggle,
    visible: small ? drawer : display && expanded,
    onNavClick: () => (small || !display ? showDrawer() : toggle(!expanded)),
  };
}

export function CartLayout({ children, visibility }) {
  const { cart } = useApp();
  const { display, expanded, toggle } = visibility;
  const { selected } = useDelivery();
  if (!display) return children;
  const n = count(cart);
  return (
    <div className={"shopping" + (expanded ? " expanded" : "")}>
      <div className="listing">{children}</div>
      <div className="bag-dock">
        <button
          className="bag-toggle"
          aria-expanded={expanded}
          aria-controls="shopping-cart"
          onClick={() => toggle(!expanded)}
        >
          <FiShoppingBag />
          {expanded ? "Hide cart" : "Cart"} · {n}
          <FiChevronDown />
        </button>
        <section
          className="bag-panel"
          id="shopping-cart"
          inert={!expanded}
          tabIndex={-1}
          aria-label="Shopping cart"
        >
          <Contents onCollapse={() => toggle(false)} />
        </section>
      </div>
      {!visibility.visible && (
        <div className="bag-bar">
          <FiShoppingBag />
          <div>
            <strong>{label(n)}</strong>
            <span>
              {cart.pending
                ? "Updating…"
                : cart.error || (n && selected && !cart.deliverable)
                  ? "Check cart"
                  : n
                    ? money(cart.total)
                    : "₹0"}
            </span>
          </div>
          <button onClick={showDrawer}>
            View Cart
            <FiArrowRight />
          </button>
        </div>
      )}
    </div>
  );
}
export function Drawer({ message }) {
  const [mobile, mobileSet] = useState(
    () => matchMedia("(max-width:680px)").matches,
  );
  useEffect(() => {
    const media = matchMedia("(max-width:680px)");
    const resize = () => {
      mobileSet(media.matches);
      if (!media.matches) close();
    };
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);
  return mobile ? <MobileDrawer message={message} /> : null;
}
function MobileDrawer({ message }) {
  const el = useRef();
  useEffect(() => {
    const node = el.current;
    node.showModal();

    return () => node.close();
  }, []);
  return (
    <dialog
      ref={el}
      className="bag-drawer"
      aria-label="Cart and checkout"
      onCancel={close}
      onClick={(e) => {
        if (e.target === el.current) close();
      }}
    >
      <div className="bag-inner">
        <Contents drawer />
        {message && (
          <div className="bag-feedback" role="status">
            {message}
          </div>
        )}
      </div>
    </dialog>
  );
}

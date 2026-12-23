import { OrderResult } from "./orders";
import { DeliveryProvider, LocationButton, useDelivery } from "./locations";
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  NavLink,
  Navigate,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { Provider, useSelector } from "react-redux";
import { FiShoppingBag, FiBell, FiMapPin, FiUser, FiZap } from "react-icons/fi";
import { io } from "socket.io-client";
import {
  store,
  set,
  Context,
  renew,
  session,
  useApp,
  Form,
  Rows,
  call,
  act,
  reload,
  token,
} from "./core";
import { Home } from "./discovery";
import { Footer, Info, ScrollReset, infoPages } from "./information";
import { Menu } from "./shop";
import { Drawer, CartLayout, useCartVisibility } from "./Cart";
import { Dashboard } from "./manage";
import { toast } from "./toast";
import "./style.css";
import "./discovery.css";
const pages = {
  customer: ["orders", "payments", "complaints", "refunds"],
  owner: ["orders", "restaurants", "analytics"],
  partner: ["orders", "assignments"],
  admin: [
    "analytics",
    "users",
    "restaurants",
    "orders",
    "payments",
    "coupons",
    "refunds",
    "complaints",
    "settings",
    "audit",
  ],
};
function Auth({ page }) {
  const [params] = useSearchParams(),
    go = useNavigate();
  const fields = {
    login: "email password",
    register: "name email password",
    forgot: "email",
    reset: "password",
  }[page];
  return (
    <div className="box auth">
      <h2>
        {
          {
            login: "Welcome back",
            register: "Create account",
            forgot: "Forgot password?",
            reset: "New password",
          }[page]
        }
      </h2>
      <Form
        fields={fields}
        label={
          {
            login: "Sign in",
            register: "Register",
            forgot: "Send reset link",
            reset: "Reset password",
          }[page]
        }
        on={(d) =>
          act(
            "auth/" + page,
            "post",
            { ...d, token: params.get("token") },
            (data) => {
              if (data.access) session(data);
              go(data.access ? "/" : "/login");
            },
            page === "forgot"
              ? "Check your email or local API console"
              : "Success",
          )
        }
      >
        {page === "register" && (
          <select name="role">
            <option value="customer">Customer</option>
            <option value="owner">Restaurant owner</option>
            <option value="partner">Delivery partner</option>
          </select>
        )}
      </Form>
      <div className="row">
        {page !== "login" && <Link to="/login">Sign in</Link>}
        {page === "login" && (
          <>
            <Link to="/register">Register</Link>
            <Link to="/forgot">Forgot password?</Link>
          </>
        )}
      </div>
    </div>
  );
}
function Profile() {
  const { open } = useDelivery();
  const { user } = useApp(),
    go = useNavigate();
  function leave() {
    session(null);
    go("/login");
  }
  return (
    <>
      <h2>My profile</h2>
      {user.role === "customer" && (
        <div className="row capitalize text-orange-700">
          {pages.customer.map((page) => (
            <NavLink key={page} to={"/" + page}>
              {page}
            </NavLink>
          ))}
        </div>
      )}
      <p>
        {user.email} · {user.role} · {user.approval}
      </p>
      <Form
        fields="name phone"
        values={user}
        on={(d) => act("users/me", "patch", d, (user) => set({ user }))}
      />
      <Form
        fields="current password"
        label="Change password"
        on={(d) => act("auth/change", "post", d, leave)}
      />
      {user.role === "customer" && (
        <>
          <h3>Delivery addresses</h3>
          <button onClick={open}>Manage delivery addresses</button>
        </>
      )}
      <button
        onClick={() => act("auth/logout", "post", {}, leave, "Signed out")}
      >
        Sign out
      </button>
    </>
  );
}
function App() {
  const user = useSelector((s) => s.user),
    cart = useSelector((s) => s.cart),
    revision = useSelector((s) => s.revision),
    drawer = useSelector((s) => s.drawer),
    ready = useSelector((s) => s.ready);
  const [message, M] = useState(""),
    [socket, S] = useState(null),
    [notes, N] = useState([]);
  const customer = user?.role === "customer",
    home = !user || customer,
    access = token(),
    links = pages[user?.role] || [];
  useEffect(() => {
    renew();
    let timer;
    const show = (e) => {
      M(e.detail);
      clearTimeout(timer);
      timer = setTimeout(() => M(""), 3500);
    };
    window.addEventListener("notice", show);
    return () => window.removeEventListener("notice", show);
  }, []);
  useEffect(() => {
    if (!access) return;
    const s = io({ auth: { token: access } });
    S(s);
    let timer;
    s.on("update", () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        call("users/me")
          .then((user) => set({ user }))
          .catch(() => {});
        reload();
        toast("Activity updated");
      }, 150);
    });
    s.on("disconnect", (reason) => {
      if (reason === "io server disconnect") renew();
    });
    const interval = setInterval(renew, 13 * 60000);
    return () => {
      clearInterval(interval);
      s.disconnect();
    };
  }, [access]);
  useEffect(() => {
    let live = true;
    if (user)
      call("notifications")
        .then((n) => live && N(n))
        .catch((e) => toast(e.message));
    return () => {
      live = false;
    };
  }, [revision, user]);
  const visibility = useCartVisibility(home, drawer);
  const itemCount = cart.lines.reduce((n, l) => n + l.qty, 0);
  if (!ready)
    return <div className="animate-pulse box">Loading FoodExpress…</div>;
  return (
    <Context.Provider value={{ user, revision, cart, socket }}>
      <DeliveryProvider key={user?._id || "guest"}>
        <ScrollReset />
        <header>
          <nav>
            <Link className="logo" to="/">
              <i>
                <FiZap />
              </i>
              Food<span>Express</span>
            </Link>
            {home && <LocationButton />}
            <div className="grow" />
            {user ? (
              <>
                <Link to="/orders">Orders</Link>
                <Link aria-label="Notifications" to="/notifications">
                  <FiBell />
                  {notes.some((n) => !n.read) ? "•" : ""}
                </Link>
                <Link aria-label="Profile" to="/profile">
                  <FiUser />
                </Link>
              </>
            ) : (
              <>
                <Link to="/login">Sign in</Link>
                <Link className="primary" to="/register">
                  Sign up
                </Link>
              </>
            )}
            {(customer || (!user && visibility.display)) && (
              <button
                className={user ? "primary" : "primary guest-cart-toggle"}
                aria-label={`${visibility.visible ? "Hide" : "Show"} cart, ${itemCount} ${itemCount === 1 ? "item" : "items"}`}
                aria-expanded={visibility.visible}
                onClick={visibility.onNavClick}
              >
                <FiShoppingBag /> {itemCount}
              </button>
            )}
          </nav>
        </header>
        <main className={!home ? "dash" : ""}>
          {!home && (
            <div className="side">
              <b>{user.role} workspace</b>
              {links.map((x) => (
                <NavLink key={x} to={"/" + x}>
                  {x}
                </NavLink>
              ))}
              <NavLink to="/profile">Profile</NavLink>
            </div>
          )}
          <div className="min-w-0">
            <CartLayout visibility={visibility}>
              <Routes>
                {customer && (
                  <>
                    <Route
                      path="/orders/:id/confirmation"
                      element={<OrderResult />}
                    />
                    <Route
                      path="/orders/:id/track"
                      element={<OrderResult tracking />}
                    />
                  </>
                )}
                {home &&
                  ["restaurants", "menu"].map((mode) => (
                    <Route
                      key={mode}
                      path={"/" + mode}
                      element={<Home key={mode} mode={mode} />}
                    />
                  ))}
                {home &&
                  infoPages.map((page) => (
                    <Route
                      key={page}
                      path={"/" + page}
                      element={<Info key={page} page={page} />}
                    />
                  ))}
                <Route
                  path="/"
                  element={
                    home ? <Home /> : <Navigate to={"/" + links[0]} replace />
                  }
                />
                {home && <Route path="/restaurant/:id" element={<Menu />} />}
                {["login", "register", "forgot", "reset"].map((page) => (
                  <Route
                    path={"/" + page}
                    key={page}
                    element={<Auth page={page} />}
                  />
                ))}
                {user && (
                  <>
                    <Route path="/profile" element={<Profile />} />
                    <Route
                      path="/notifications"
                      element={
                        <>
                          <h2>Notifications</h2>
                          <button onClick={() => act("notifications", "patch")}>
                            Mark all read
                          </button>
                          <Rows path="notifications">
                            {(x) => (
                              <Link to="/orders">
                                {!x.read && "● "}
                                {x.message} ·{" "}
                                {new Date(x.createdAt).toLocaleString()}
                              </Link>
                            )}
                          </Rows>
                        </>
                      }
                    />
                    {links.map((page) => (
                      <Route
                        path={"/" + page}
                        key={page}
                        element={
                          user.approval === "approved" ? (
                            <Dashboard key={page} page={page} />
                          ) : (
                            <div className="box">
                              Account {user.approval}. Admin approval required.
                            </div>
                          )
                        }
                      />
                    ))}
                  </>
                )}
                <Route
                  path="*"
                  element={<Navigate replace to={user ? "/" : "/login"} />}
                />
              </Routes>
            </CartLayout>
          </div>
        </main>
        {home && <Footer />}
        {drawer && home && <Drawer message={message} />}
        {message && !drawer && <div role="status">{message}</div>}
      </DeliveryProvider>
    </Context.Provider>
  );
}
createRoot(document.getElementById("root")).render(
  <Provider store={store}>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </Provider>,
);

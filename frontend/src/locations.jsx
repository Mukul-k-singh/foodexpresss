import { useCartSync } from "./useCartSync";
import React, {
  useState,
  useRef,
  useEffect,
  createContext,
  useContext,
} from "react";
import {
  FiMapPin,
  FiChevronDown,
  FiX,
  FiCrosshair,
  FiSearch,
  FiPlus,
} from "react-icons/fi";
const MapPicker = React.lazy(() => import("./MapPicker"));
import "./locations.css";
import { call, set, useApp, reload, store } from "./core";
import { toast } from "./toast";

const Delivery = createContext(null);
export const useDelivery = () => useContext(Delivery);
const valid = (p) =>
  Number.isFinite(p?.lat) &&
  Number.isFinite(p?.lng) &&
  Math.abs(p.lat) <= 90 &&
  Math.abs(p.lng) <= 180;
const summary = (a) =>
  [...new Set([a?.locality, a?.city, a?.pin].filter(Boolean))].join(", ") ||
  a?.label ||
  (valid(a) ? a.lat.toFixed(4) + ", " + a.lng.toFixed(4) : "Choose location");
const regions = [
  ["Noida", "Sector 62", "201309", "Uttar Pradesh", 28.627, 77.372],
  ["Noida", "Sector 18", "201301", "Uttar Pradesh", 28.5706, 77.3218],
  ["Ghaziabad", "Indirapuram", "201014", "Uttar Pradesh", 28.641, 77.371],
  ["Ghaziabad", "Raj Nagar", "201002", "Uttar Pradesh", 28.685, 77.442],
  ["New Delhi", "Connaught Place", "110001", "Delhi", 28.631, 77.217],
  ["Delhi", "Mayur Vihar", "110091", "Delhi", 28.607, 77.296],
  ["Greater Noida", "Pari Chowk", "201310", "Uttar Pradesh", 28.466, 77.511],
  ["Gurugram", "DLF Phase 2", "122002", "Haryana", 28.494, 77.089],
  ["Bengaluru", "Indiranagar", "560038", "Karnataka", 12.9784, 77.64],
].map(([city, locality, pin, state, lat, lng]) => ({
  city,
  locality,
  pin,
  state,
  lat,
  lng,
  demo: true,
}));
export const quoteLocation = (a) =>
  a?._id ? { address: a._id } : valid(a) ? { lat: a.lat, lng: a.lng } : {};
export function DeliveryProvider({ children }) {
  const { user, cart } = useApp(),
    customer = user?.role === "customer";
  const [addresses, A] = useState([]),
    [selected, select] = useState(null),
    [modal, show] = useState(false),
    [error, E] = useState(""),
    [version, V] = useState(0);
  const refresh = () => V((n) => n + 1);
  const selectionKey = "foodexpress:delivery:" + user?._id;
  const restored = useRef(false);
  const [method, pay] = useState("COD");
  const [orderError, report] = useState("");
  useEffect(() => {
    if (!cart.lines.length) {
      pay("COD");
      report("");
    }
  }, [cart.lines.length]);
  useEffect(() => {
    if (!customer) return;
    let live = true;
    async function read() {
      const all = [];
      for (let page = 1; ; page++) {
        const batch = await call("users/addresses?page=" + page);
        all.push(...batch);
        if (batch.length < 50) break;
      }
      if (live) {
        A(all);
        E("");
        let savedId;
        if (!restored.current) {
          try {
            savedId = sessionStorage.getItem(selectionKey);
          } catch {}
          restored.current = true;
        }
        select((old) => {
          if (old?._id) return all.find((a) => a._id === old._id) || null;
          return (
            old ??
            all.find((a) => a._id === savedId) ??
            all.find((a) => a._id === user.defaultAddress) ??
            null
          );
        });
      }
    }
    read().catch((e) => live && E(e.message));
    return () => {
      live = false;
    };
  }, [user?._id, user?.defaultAddress, version]);
  const [nearby, N] = useState({});
  useEffect(() => {
    if (!valid(selected)) return;
    let live = true;
    const { lat, lng } = selected;
    call("locations/nearby", "post", { lat, lng })
      .then((shops) => live && N({ selected, shops }))
      .catch((e) => live && N({ selected, error: e.message }));
    return () => {
      live = false;
    };
  }, [selected, version]);
  const area = selected === nearby.selected ? nearby : {};
  const choose = (address) => {
    report("");
    if (customer) {
      try {
        if (address?._id) sessionStorage.setItem(selectionKey, address._id);
        else sessionStorage.removeItem(selectionKey);
      } catch {}
      set({
        cart: {
          ...store.getState().cart,
          pending: true,
          quotedAddress: null,
          deliverable: false,
        },
      });
    }
    select(address ? { ...address } : null);
    show(false);
  };

  const cartActions = useCartSync(quoteLocation(selected), selected);
  return (
    <Delivery.Provider
      value={{
        ...cartActions,
        method,
        pay,
        orderError,
        report,
        openAddress: () => show("checkout"),
        addresses,
        selected,
        area,
        choose,
        open: () => show(true),
        refresh,
        error,
      }}
    >
      {children}
      {modal && (
        <LocationDialog
          checkout={modal === "checkout"}
          close={() => show(false)}
        />
      )}
    </Delivery.Provider>
  );
}
export function LocationButton() {
  const { selected, open } = useDelivery();
  return (
    <button
      className="where"
      onClick={open}
      aria-label={"Delivery location: " + summary(selected)}
    >
      <FiMapPin />
      <span>
        <small>
          {selected?.demo
            ? "Demo area"
            : selected?._id
              ? "Deliver to"
              : "Delivery area"}
        </small>
        <strong>{summary(selected)}</strong>
      </span>
      <FiChevronDown />
    </button>
  );
}
export function Estimate({ shop }) {
  return (
    <p className="estimate">
      {shop.demo && <span>Demo kitchen · </span>}
      {shop.distanceKm != null
        ? "Approx. " +
          shop.distanceKm +
          " km · " +
          shop.minutes +
          " min · ₹" +
          shop.deliveryFee +
          " delivery"
        : shop.address}
    </p>
  );
}
export function completeAddress(a) {
  return (
    !!a?._id &&
    valid(a) &&
    [
      "fullName",
      "mobile",
      "house",
      "street",
      "city",
      "locality",
      "state",
      "pin",
      "addressType",
    ].every((k) => a[k]?.trim())
  );
}
const labels = {
  fullName: "Full name",
  mobile: "Mobile number",
  house: "House / flat number",
  street: "Street",
  locality: "Locality",
  landmark: "Landmark (optional)",
  city: "City",
  state: "State",
  pin: "PIN code",
};
function LocationDialog({ close, checkout }) {
  const { user } = useApp(),
    customer = user?.role === "customer";
  const { addresses, selected, choose, refresh, error } = useDelivery();
  const fresh = (point) => ({
    ...point,
    _id: undefined,
    address: undefined,
    fullName: user?.name || "",
    mobile: user?.phone || "",
  });
  const prefill = checkout && valid(selected) && !selected._id;
  const dialog = useRef(),
    seq = useRef(0),
    [draft, D] = useState(prefill ? fresh(selected) : selected || {}),
    [edit, T] = useState(!!prefill),
    [message, M] = useState(""),
    [busy, B] = useState(false),
    [results, R] = useState([]),
    [query, Q] = useState(""),
    [saving, S] = useState(false);
  const update = (key, value) => D((d) => ({ ...d, [key]: value }));
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => {
      seq.current++;
      node.close();
    };
  }, []);
  const start = (a) => {
    seq.current++;
    B(false);
    R([]);
    D(a);
    M("");
    T(true);
    requestAnimationFrame(() =>
      dialog.current
        ?.querySelector(valid(a) ? ".address-form" : ".pinmap")
        ?.scrollIntoView({ block: "start" }),
    );
  };
  const usePoint = (p, notice = "") => {
    seq.current++;
    B(false);
    R([]);
    M(notice);
    D((old) =>
      edit
        ? {
            ...old,
            lat: p.lat,
            lng: p.lng,
            city: p.city || "",
            locality: p.locality || "",
            state: p.state || "",
            street: p.street || "",
            pin: p.pin || "",
            demo: p.demo || false,
          }
        : p,
    );
  };
  async function reverse(p) {
    const request = ++seq.current;
    B(true);
    D((old) =>
      edit
        ? {
            ...old,
            ...p,
            city: "",
            locality: "",
            pin: "",
            state: "",
            street: "",
          }
        : p,
    );
    M("Looking up this pin…");
    try {
      const [place] = await call("locations/reverse", "post", p);
      if (request === seq.current)
        usePoint(
          { ...place, ...p },
          place
            ? "Approximate address. Verify the pin and fill any missing details."
            : "No readable address found. Enter your details manually.",
        );
    } catch (e) {
      if (request === seq.current) {
        M(e.message);
        B(false);
      }
    }
  }
  function locate() {
    if (!navigator.geolocation) {
      M("Location is unavailable. Search or enter a pin manually.");
      return;
    }
    const request = ++seq.current;
    B(true);
    M("Waiting for your browser…");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (request === seq.current)
          reverse({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
      },
      (err) => {
        if (request !== seq.current) return;
        B(false);
        M(
          ({
            1: "Permission denied.",
            2: "GPS unavailable.",
            3: "Location timed out.",
          }[err.code] || "Location unavailable.") +
            " Search, tap the map or enter an address manually.",
        );
      },
      { timeout: 12000, maximumAge: 0, enableHighAccuracy: true },
    );
  }
  async function search(e) {
    e.preventDefault();
    const term = query.trim();
    if (term.length < 2) return M("Enter at least two characters.");
    const local = regions.filter((x) =>
      summary(x).toLowerCase().includes(term.toLowerCase()),
    );
    R(local);
    M("Searching…");
    B(true);
    const request = ++seq.current;
    try {
      const places = await call("locations/search", "post", { query: term });
      if (request === seq.current) {
        R([...local, ...places]);
        M(
          places.length
            ? "Choose a result and check the map."
            : "No provider matches. Tap the map or try another area.",
        );
      }
    } catch (e) {
      if (request === seq.current) M(e.message);
    } finally {
      if (request === seq.current) B(false);
    }
  }
  async function perform(fn) {
    S(true);
    M("");
    try {
      await fn();
      refresh();
      reload();
    } catch (e) {
      M(e.message);
    } finally {
      S(false);
    }
  }
  function save(e) {
    e.preventDefault();
    if (!valid(draft))
      return M("Select a map pin or enter valid latitude and longitude.");
    const data = Object.fromEntries(
      Object.keys(labels)
        .filter((k) => draft[k]?.trim())
        .map((k) => [k, draft[k].trim()]),
    );
    Object.assign(data, {
      lat: draft.lat,
      lng: draft.lng,
      mobile: (data.mobile || "").replace(/[ ()-]/g, ""),
      addressType: draft.addressType || "Home",
      makeDefault: e.currentTarget.makeDefault.checked,
    });
    perform(async () => {
      const doc = await call(
        "users/addresses" + (draft._id ? "/" + draft._id : ""),
        draft._id ? "patch" : "post",
        data,
      );
      if (data.makeDefault) set({ user: { ...user, defaultAddress: doc._id } });
      else if (user.defaultAddress === doc._id)
        set({ user: { ...user, defaultAddress: null } });
      choose(doc);
      toast("Delivery address saved");
    });
  }
  return (
    <dialog
      className="location-panel"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="spread">
        <h2>
          {checkout
            ? "Confirm delivery address"
            : edit
              ? draft._id
                ? "Edit address"
                : "Add new address"
              : "Delivery location"}
        </h2>
        <button onClick={close} aria-label="Close location selector">
          <FiX />
        </button>
      </div>
      <p>
        Location is requested once, only when you choose it. Photon receives
        area searches and rounded pins. OpenStreetMap serves map tiles. Keep
        personal details out of search.
      </p>
      <button className="locator" onClick={locate} disabled={busy || saving}>
        <FiCrosshair />
        Use Current Location
      </button>
      <form className="lookup" onSubmit={search}>
        <input
          value={query}
          onChange={(e) => Q(e.target.value)}
          placeholder="City, locality or PIN code"
          aria-label="Search city, locality or postal code"
          maxLength={100}
          required
        />
        <button className="primary" disabled={busy || saving}>
          <FiSearch />
          Search
        </button>
      </form>
      <div className="pin-message" aria-live="polite">
        {message}
      </div>
      {results.map((p, i) => (
        <button className="place-option" key={i} onClick={() => usePoint(p)}>
          {p.demo ? "Demo area · " + summary(p) : p.label}
        </button>
      ))}
      {(!edit || checkout) && customer && (
        <>
          <div className="spread">
            <h3>Saved addresses</h3>
            <button
              onClick={() =>
                start(
                  fresh(
                    draft._id
                      ? {
                          lat: draft.lat,
                          lng: draft.lng,
                          city: draft.city,
                          state: draft.state,
                          pin: draft.pin,
                          locality: draft.locality,
                          street: draft.street,
                        }
                      : draft,
                  ),
                )
              }
            >
              <FiPlus />
              Add new address
            </button>
          </div>
          {error && <button onClick={refresh}>{error} · Retry</button>}
          {!addresses.length && !error && <p>No saved addresses yet.</p>}
          {addresses.map((a) => (
            <div
              key={a._id}
              className={"address-row " + (draft._id === a._id ? "chosen" : "")}
            >
              <button
                className="place-option"
                disabled={saving}
                onClick={() =>
                  !valid(a) || !completeAddress(a)
                    ? start(a)
                    : checkout
                      ? choose(a)
                      : usePoint(a)
                }
              >
                <span>
                  {a.addressType || "Add a pin"} {a.demo ? "· Demo" : ""}{" "}
                  {user.defaultAddress === a._id ? "· Default" : ""}
                  <br />
                  {a.address}
                  {checkout && (
                    <b className="use-saved">
                      {completeAddress(a)
                        ? "Use this address →"
                        : "Complete address →"}
                    </b>
                  )}
                </span>
              </button>
              <div className="row">
                <button onClick={() => start(a)}>Edit</button>
                {valid(a) && user.defaultAddress !== a._id && (
                  <button
                    disabled={saving}
                    onClick={() =>
                      perform(async () => {
                        await call(
                          "users/addresses/" + a._id + "/default",
                          "patch",
                        );
                        set({ user: { ...user, defaultAddress: a._id } });
                        usePoint(a);
                      })
                    }
                  >
                    Make default
                  </button>
                )}
                <button
                  disabled={saving}
                  onClick={() =>
                    confirm("Remove this saved address?") &&
                    perform(async () => {
                      await call("users/addresses/" + a._id, "delete");
                      if (user.defaultAddress === a._id)
                        set({ user: { ...user, defaultAddress: null } });
                      if (selected?._id === a._id) choose(null);
                      if (draft._id === a._id) D({});
                    })
                  }
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </>
      )}
      {checkout && edit && (
        <p className="area-summary">
          <strong>{draft._id ? "Edit address" : "New address"}</strong> ·{" "}
          {summary(draft)}
          <br />
          Check the pin and complete the details below.
        </p>
      )}
      <h3>Select on map</h3>
      <p>Tap to place a pin. The initial map shows India for browsing.</p>
      <React.Suspense
        fallback={<div className="pinmap animate-pulse">Loading map…</div>}
      >
        <MapPicker point={draft} onPick={reverse} />
      </React.Suspense>
      <div className="coords">
        {["lat", "lng"].map((k) => (
          <label key={k}>
            {k === "lat" ? "Latitude" : "Longitude"}
            <input
              type="number"
              step="any"
              min={k === "lat" ? -90 : -180}
              max={k === "lat" ? 90 : 180}
              value={draft[k] ?? ""}
              onChange={(e) => {
                seq.current++;
                B(false);
                D((old) => ({
                  ...(edit ? old : { lat: old.lat, lng: old.lng }),
                  _id: edit ? old._id : undefined,
                  [k]:
                    e.target.value === "" ? undefined : Number(e.target.value),
                  ...(edit
                    ? {}
                    : { label: "", locality: "", city: "", pin: "" }),
                }));
              }}
            />
          </label>
        ))}
      </div>
      <p>
        ©{" "}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          OpenStreetMap contributors
        </a>{" "}
        · Photon
      </p>
      {edit ? (
        <form className="address-form" onSubmit={save} key={draft._id || "new"}>
          <label>
            Address type
            <select
              value={draft.addressType || "Home"}
              onChange={(e) => update("addressType", e.target.value)}
            >
              {["Home", "Work", "Other"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          {Object.entries(labels).map(([k, label]) => (
            <label key={k}>
              {label}
              <input
                required={k !== "landmark"}
                maxLength={120}
                type={k === "mobile" ? "tel" : "text"}
                pattern={
                  k === "pin"
                    ? "[1-9][0-9]{5}"
                    : k === "mobile"
                      ? "(\\+91)?[6-9][0-9]{9}"
                      : undefined
                }
                placeholder={k === "mobile" ? "10 digits" : undefined}
                value={draft[k] || ""}
                onChange={(e) =>
                  update(
                    k,
                    k === "mobile"
                      ? e.target.value.replace(/[ ()-]/g, "")
                      : e.target.value,
                  )
                }
              />
            </label>
          ))}
          <label className="row">
            <input
              type="checkbox"
              name="makeDefault"
              defaultChecked={!!draft._id && draft._id === user.defaultAddress}
            />
            Make default
          </label>
          {message && <div className="pin-message actions">{message}</div>}
          <div className="row actions">
            <button
              type="button"
              onClick={() => {
                T(false);
                D(selected || {});
                seq.current++;
                B(false);
              }}
            >
              Cancel
            </button>
            <button className="primary" disabled={busy || saving}>
              {saving ? "Saving…" : "Save & confirm address"}
            </button>
          </div>
        </form>
      ) : (
        <div className="confirm-pin">
          <strong>
            {draft.demo ? "Demo · " : ""}
            {summary(draft)}
          </strong>
          {!checkout && customer && valid(draft) && !draft._id && (
            <button
              onClick={() =>
                start({
                  ...draft,
                  fullName: user.name,
                  mobile: user.phone || "",
                })
              }
            >
              Save as delivery address
            </button>
          )}
          <button
            className="primary"
            disabled={!valid(draft) || busy || saving}
            onClick={() =>
              checkout && !completeAddress(draft)
                ? start(fresh(draft))
                : choose(draft)
            }
          >
            {draft._id
              ? "Confirm address"
              : checkout
                ? "Complete address"
                : "Browse this area"}
          </button>
          {!checkout && selected && (
            <button onClick={() => choose(null)}>Browse all restaurants</button>
          )}
        </div>
      )}
    </dialog>
  );
}

import { useDelivery, Estimate } from "./locations";
import React, { useEffect, useState, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FiSearch,
  FiHeart,
  FiClock,
  FiChevronLeft,
  FiChevronRight,
  FiArrowRight,
  FiStar,
  FiShoppingBag,
} from "react-icons/fi";
import { useApp, act, set, call, State } from "./core";

const fallback = "/photos/9.jpg";
export function Picture({ src, tile, alt }) {
  const [failed, fail] = useState(false);
  const index = tile % 10;
  const sheet = !failed && index >= 0 && index < 9;
  return (
    <div className="photo-frame">
      <img
        loading="lazy"
        src={
          failed
            ? fallback
            : sheet
              ? tile >= 30
                ? "/photos/vegetarian.jpg"
                : "/photos/atlas.jpg"
              : src || fallback
        }
        alt={alt}
        onError={() => fail(true)}
        style={
          sheet
            ? {
                position: "absolute",
                width: "306%",
                height: "306%",
                maxWidth: "none",
                left: -(index % 3) * 102 - 1 + "%",
                top: -Math.floor(index / 3) * 102 - 1 + "%",
                objectFit: "fill",
              }
            : {}
        }
      />
    </div>
  );
}
export function Favorite({ id, food = false }) {
  const { user } = useApp(),
    go = useNavigate(),
    on = (food ? user?.favoriteFoods : user?.favorites)?.includes(id);
  return (
    <button
      className="heart"
      aria-pressed={!!on}
      aria-label={
        (on ? "Remove from" : "Add to") +
        (food ? " favourite dishes" : " favourite restaurants")
      }
      onClick={() =>
        user
          ? act(
              food ? "users/food-favorites" : "users/favorites",
              "post",
              food ? { item: id } : { restaurant: id },
              (user) => set({ user }),
              on ? "Removed from favourites" : "Saved to favourites",
            )
          : go("/login")
      }
    >
      <FiHeart fill={on ? "currentColor" : "none"} />
    </button>
  );
}
export function Qty({ food, shop }) {
  const { cart, user } = useApp(),
    go = useNavigate(),
    actions = useDelivery();
  const qty =
    cart.lines.find((l) => l.item === (food._id || food.item))?.qty || 0;
  function change(n) {
    if (!user) return go("/login");
    if (!cart.loaded || cart.error) return;
    actions.change(food, shop, n);
  }
  return (
    <div className="stepper">
      {qty > 0 && (
        <>
          <button
            disabled={!!cart.error}
            aria-label="Decrease quantity"
            onClick={() => change(qty - 1)}
          >
            −
          </button>
          {qty}
        </>
      )}
      <button
        aria-label={qty ? "Increase quantity" : "Add to cart"}
        disabled={qty === 50 || (!!user && (!cart.loaded || !!cart.error))}
        onClick={() => change(qty + 1)}
      >
        {qty ? (
          "+"
        ) : (
          <>
            Add to cart <span>+</span>
          </>
        )}
      </button>
    </div>
  );
}
export function Dish({ f, s }) {
  const discount =
    f.originalPrice > f.price
      ? Math.round(100 * (1 - f.price / f.originalPrice))
      : 0;
  const ready = s.open && f.active;
  return (
    <article className="dish">
      <Picture src={f.image || s.image} tile={f.tile} alt={f.name} />
      <Favorite id={f._id} food />
      {f.bestseller && (
        <span className="best">
          <FiStar /> Bestseller
        </span>
      )}
      <div className="dish-copy">
        <div className="spread">
          <Link to={"/restaurant/" + s._id}>{s.name}</Link>
          <span className={f.veg ? "veg" : "meat"}>
            ● {f.veg ? "Veg" : "Non-veg"}
          </span>
        </div>
        <h3>{f.name}</h3>
        <p>{f.description || s.cuisine + " from " + s.name + "."}</p>
        <div className="spread metadata">
          <span>
            ★ {f.dishRating || s.rating || "New"}{" "}
            {f.dishRating ? "dish" : "restaurant"}
          </span>
          <span>
            <FiClock />{" "}
            {s.minutes
              ? "Approx. " + s.minutes + " min · ₹" + s.deliveryFee
              : f.minutes
                ? "~" + f.minutes + " min"
                : "ETA unavailable"}
          </span>
        </div>
        <div className="spread purchase">
          <div>
            <strong>₹{f.price}</strong>
            {discount > 0 && (
              <>
                {" "}
                <del>₹{f.originalPrice}</del>
                <div className="saving">{discount}% off</div>
              </>
            )}
          </div>
          {ready && <Qty shop={s} food={f} />}
        </div>
        <span className={ready ? "ready" : "unavailable"}>
          {ready ? "Available" : s.open ? "Sold out" : "Restaurant closed"}
        </span>
      </div>
    </article>
  );
}
async function all(path) {
  const rows = [];
  for (let page = 1; ; page++) {
    const batch = await call(path + "?page=" + page);
    rows.push(...batch);
    if (batch.length < 50) return rows;
  }
}
function useDiscovery() {
  const { revision } = useApp(),
    [result, put] = useState({});
  useEffect(() => {
    let live = true;
    Promise.all([all("restaurants"), all("food-items")])
      .then(([shops, foods]) => {
        if (live) put({ data: { shops, foods } });
      })
      .catch((e) => live && put({ error: e.message }));
    return () => {
      live = false;
    };
  }, [revision]);
  return result;
}
export function Home({ mode = "home" }) {
  const result = useDiscovery();
  const { selected, area, open, refresh } = useDelivery();
  if (selected && area.error)
    return (
      <div className="box">
        {area.error}
        <button onClick={refresh}>Retry</button>
      </div>
    );
  if (selected && !area.shops)
    return <div className="box animate-pulse">Checking nearby kitchens…</div>;
  if (selected && !area.shops.length)
    return (
      <div className="box">
        <h2>No restaurants deliver here yet</h2>
        <p>
          Try another address. Fictional kitchens cover parts of Delhi NCR and
          Bengaluru.
        </p>
        <button className="primary" onClick={open}>
          Change location
        </button>
      </div>
    );
  if (!result.data && !result.error)
    return (
      <div className="cards animate-pulse">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="rounded-2xl bg-orange-50 h-72" />
        ))}
      </div>
    );
  return (
    <State result={result}>
      {(data) => (
        <Discover
          {...data}
          shops={selected ? area.shops : data.shops}
          mode={mode}
          key={selected ? [selected.lat, selected.lng].join() : mode}
        />
      )}
    </State>
  );
}
function Discover({ shops, foods, mode }) {
  const { user } = useApp(),
    rail = useRef(),
    [q, Q] = useState(""),
    [group, G] = useState(""),
    [sort, S] = useState("Recommended"),
    [filters, F] = useState([]),
    [limit, L] = useState(12);
  const home = mode === "home",
    restaurants = mode === "restaurants",
    menu = mode === "menu";
  const byId = new Map(shops.map((s) => [s._id, s]));
  const valid = foods.filter((f) => byId.has(f.restaurant));
  const section = (f) => f.foodGroup || byId.get(f.restaurant).cuisine;
  const groups = [...new Set(valid.map(section))].sort();
  const saved = (f) => user?.favoriteFoods?.includes(f._id);
  const favorite = (s) => user?.favorites?.includes(s._id);
  const active = (f) => byId.get(f.restaurant).open && f.active;
  const match = (t) => t.toLowerCase().includes(q.trim().toLowerCase());
  const matches = (f) =>
    (!group || group === section(f)) &&
    match(
      [
        f.name,
        section(f),
        byId.get(f.restaurant).name,
        byId.get(f.restaurant).cuisine,
      ].join(" "),
    );
  const enabled = (x) => filters.includes(x);
  const matchedShops = new Set(valid.filter(matches).map((f) => f.restaurant));
  const rows = shops
    .filter(
      (s) =>
        (matchedShops.has(s._id) ||
          (!group && match(s.name + " " + s.cuisine))) &&
        (!enabled("Open now") || s.open) &&
        (!enabled("Under ₹200") || s.cost < 200) &&
        (!enabled("★ 4.5+") || s.rating >= 4.5) &&
        (!enabled("Favourite restaurants") || favorite(s)),
    )
    .sort((a, b) =>
      sort === "Price low to high"
        ? a.cost - b.cost
        : sort === "Price high to low"
          ? b.cost - a.cost
          : sort === "Top rated"
            ? b.rating - a.rating
            : b.open - a.open || b.rating - a.rating,
    );
  const selected = new Set(rows.map((s) => s._id));
  const dishes = valid.filter(
    (f) =>
      selected.has(f.restaurant) &&
      matches(f) &&
      (!enabled("Veg only") || f.veg) &&
      (!enabled("Saved dishes") || saved(f)) &&
      (!enabled("Available") || active(f)) &&
      (!enabled("Under ₹150") || f.price < 150),
  );
  const filterMode = q.trim() || group || filters.length;
  const reset = () => {
    Q("");
    G("");
    F([]);
    L(12);
    S("Recommended");
  };
  const available = valid.filter(active);
  const best = available
    .filter((f) => f.bestseller)
    .sort((a, b) => b.delivered - a.delivered);
  const preference = (f) =>
    saved(f) ? 2 : favorite(byId.get(f.restaurant)) ? 1 : 0;
  const picks = [...available].sort(
    (a, b) =>
      preference(b) - preference(a) ||
      byId.get(b.restaurant).rating - byId.get(a.restaurant).rating,
  );
  const curated = [
    ...new Set([
      ...shops
        .map((s) =>
          picks.find(
            (f) =>
              f.restaurant === s._id &&
              !f.originalPrice &&
              !f.delivered &&
              section(f) !== "Desserts",
          ),
        )
        .filter(Boolean),
      ...picks,
    ]),
  ].sort((a, b) => preference(b) - preference(a));
  function grid(title, data, full = false) {
    return (
      <section className="food-section" key={title}>
        <div className="spread">
          <h2>{title}</h2>
          {!full && (
            <Link className="more" to="/menu">
              Explore menu <FiArrowRight />
            </Link>
          )}
        </div>
        {data.length ? (
          <div className="cards">
            {data.slice(0, full ? limit : 3).map((f) => (
              <Dish key={f._id} f={f} s={byId.get(f.restaurant)} />
            ))}
          </div>
        ) : (
          <p className="box">
            {full
              ? "No dishes match your filters."
              : "No items available right now."}
          </p>
        )}
        {full && limit < data.length && (
          <button className="mx-auto mt-5" onClick={() => L(limit + 12)}>
            Show more dishes
          </button>
        )}
      </section>
    );
  }
  const search = (
    <form
      className="search"
      onSubmit={(e) => {
        e.preventDefault();
        document
          .getElementById("results")
          ?.scrollIntoView({ behavior: "smooth" });
      }}
    >
      <FiSearch />
      <input
        aria-label="Search restaurants or dishes"
        placeholder="Search restaurants or dishes"
        value={q}
        onChange={(e) => {
          Q(e.target.value);
          L(12);
        }}
      />
      <button className="primary">Search</button>
    </form>
  );
  return (
    <>
      {home ? (
        <section className="hero">
          <div className="relative z-10">
            <small>FRESH FROM YOUR NEIGHBOURHOOD</small>
            <h1>
              Good food,
              <br />
              <em>delivered fast.</em>
            </h1>
            {search}
          </div>
          <img
            src="/photos/11.jpg"
            alt="Freshly baked pizza"
            onError={(e) => (e.target.src = fallback)}
          />
        </section>
      ) : (
        <>
          <h1 className="page-title">
            {menu ? "Explore menu" : "Restaurants"}
          </h1>
          {search}
        </>
      )}
      <div className="spread category-title">
        <div>
          <small>Popular food categories</small>
          <h2>What’s on your mind?</h2>
        </div>
        <div className="row">
          {[-1, 1].map((n) => (
            <button
              key={n}
              aria-label={n === 1 ? "Next categories" : "Previous categories"}
              onClick={() =>
                rail.current.scrollBy({
                  left: n * rail.current.clientWidth * 0.75,
                  behavior: "smooth",
                })
              }
            >
              {n === 1 ? <FiChevronRight /> : <FiChevronLeft />}
            </button>
          ))}
        </div>
      </div>
      <div className="rail" ref={rail}>
        {groups.map((name) => {
          const f = valid.find((f) => section(f) === name);
          return (
            <button
              key={name}
              aria-pressed={group === name}
              onClick={() => {
                G(group === name ? "" : name);
                L(12);
              }}
            >
              <Picture src={f.image} tile={f.tile} alt="" />
              {name}
            </button>
          );
        })}
      </div>
      <div id="results" className="spread">
        <h2>
          {menu
            ? "All dishes"
            : home && !filterMode && sort === "Recommended"
              ? "Top-rated restaurants"
              : "Restaurants"}
        </h2>
        {!menu && (
          <select
            aria-label="Sort restaurants"
            value={sort}
            onChange={(e) => S(e.target.value)}
          >
            {[
              "Recommended",
              "Top rated",
              "Price low to high",
              "Price high to low",
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        )}
      </div>
      <div className="row mb-5">
        {(menu
          ? [
              "Veg only",
              "Available",
              "Under ₹150",
              ...(user ? ["Saved dishes"] : []),
            ]
          : [
              "★ 4.5+",
              "Open now",
              "Under ₹200",
              ...(user ? ["Favourite restaurants"] : []),
            ]
        ).map((x) => (
          <button
            className={enabled(x) ? "selected" : ""}
            key={x}
            onClick={() => {
              F(enabled(x) ? filters.filter((y) => y !== x) : [...filters, x]);
              L(12);
            }}
          >
            {x}
          </button>
        ))}
        <button className="link" onClick={reset}>
          Clear filters
        </button>
      </div>
      {!menu && (
        <div className="cards">
          {rows.length ? (
            rows.map((s) => (
              <article key={s._id}>
                <Favorite id={s._id} />
                <Link to={"/restaurant/" + s._id}>
                  <Picture src={s.image} alt={s.name} />
                  <div className="p-4">
                    <strong className="stars">★ {s.rating || "New"}</strong>
                    <h3>{s.name}</h3>
                    <p>
                      {s.cuisine} · ₹{s.cost} per person
                    </p>
                    <Estimate shop={s} />
                    <b>{s.open ? "Open now" : "Closed"}</b>
                  </div>
                </Link>
              </article>
            ))
          ) : (
            <p>No restaurants match your search.</p>
          )}
        </div>
      )}
      {!restaurants &&
        (menu || filterMode ? (
          grid(group || "Menu results", dishes, true)
        ) : (
          <>
            {grid("Bestselling food items", best)}
            {grid(
              "Today’s special offers",
              available.filter((f) => f.originalPrice > f.price),
            )}
            {grid("Recommended for you", curated)}
            {grid(
              "Budget-friendly meals",
              available
                .filter(
                  (f) =>
                    f.price < 150 &&
                    !["Beverages", "Desserts"].includes(section(f)),
                )
                .sort((a, b) => a.price - b.price),
            )}
            {grid(
              "Pure vegetarian options",
              available
                .filter(
                  (f) =>
                    f.veg && !["Desserts", "Beverages"].includes(section(f)),
                )
                .reverse(),
            )}
            {grid(
              "Popular desserts",
              available
                .filter((f) => section(f) === "Desserts")
                .sort((a, b) => b.delivered - a.delivered || a.price - b.price),
            )}
          </>
        ))}
    </>
  );
}

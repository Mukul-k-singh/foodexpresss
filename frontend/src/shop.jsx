import { useDelivery, Estimate } from "./locations";
import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";

import { useData, State } from "./core";
import { Dish, Favorite } from "./discovery";
export function Menu() {
  const { selected, area, open } = useDelivery();
  const { id } = useParams(),
    result = useData("restaurants/" + id),
    [diet, D] = useState("All"),
    [query, Q] = useState("");
  return (
    <State result={result}>
      {({ shop, categories, items, reviews }) => {
        const s = selected ? area.shops?.find((x) => x._id === id) : shop;
        if (!s)
          return (
            <div className="box">
              {area.error ||
                (!area.shops
                  ? "Checking delivery…"
                  : "This restaurant does not deliver to the selected area.")}
              <button onClick={open}>Change location</button>
              <Link to="/">Browse restaurants</Link>
            </div>
          );
        return (
          <>
            <Link to="/">← Explore</Link>
            <div className="box relative">
              <Favorite id={id} />
              <h2>{s.name}</h2>
              <Estimate shop={s} />
              {s.cuisine} · ★ {s.rating} · {s.address}
              <p>
                {s.open ? "Open" : "Closed"} · {s.opens} – {s.closes} IST
              </p>
            </div>
            <div className="row">
              <input
                placeholder="Find a dish"
                onChange={(e) => Q(e.target.value)}
              />
              {["All", "Veg", "Non-veg"].map((x) => (
                <button
                  key={x}
                  className={diet === x ? "selected" : ""}
                  onClick={() => D(x)}
                >
                  {x}
                </button>
              ))}
            </div>
            {(() => {
              const matched = items.filter(
                (f) =>
                  (diet === "All" || f.veg === (diet === "Veg")) &&
                  f.name.toLowerCase().includes(query.toLowerCase()),
              );
              if (!matched.length)
                return <p className="box">No matching dishes.</p>;
              return categories.map((c) => {
                const dishes = matched.filter((f) => f.category === c._id);
                return dishes.length ? (
                  <section key={c._id}>
                    <h2>{c.name}</h2>
                    <div className="cards">
                      {dishes.map((f) => (
                        <Dish key={f._id} f={f} s={s} />
                      ))}
                    </div>
                  </section>
                ) : null;
              });
            })()}
            <Reviews {...{ items, reviews }} />
          </>
        );
      }}
    </State>
  );
}
export function Reviews({ items, reviews }) {
  return (
    <>
      <h2>Reviews</h2>
      {!reviews.length && "No reviews yet"}
      {reviews.map((r) => (
        <p key={r._id}>
          ★ {r.rating} ·{" "}
          {items.find((f) => f._id === r.item)?.name || "Restaurant"} —{" "}
          {r.message}
        </p>
      ))}
    </>
  );
}

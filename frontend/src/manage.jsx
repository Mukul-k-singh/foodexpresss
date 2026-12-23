import React, { useState } from "react";
import { Form, act, useApp, useData, State, Rows, call } from "./core";
import { Reviews } from "./shop";
import { Orders } from "./orders";
const remove = (path) => (
  <button onClick={() => confirm("Delete this record?") && act(path, "delete")}>
    Delete
  </button>
);
function save(path, id, d) {
  return act(path + (id ? "/" + id : ""), id ? "patch" : "post", d);
}
function ShopForm({ s = {} }) {
  return (
    <Form
      key={s.updatedAt}
      fields="name cuisine address cost:number opens:time closes:time image active:checkbox"
      values={{ opens: "09:00", closes: "22:00", ...s }}
      label={s._id ? "Save restaurant" : "Register restaurant"}
      on={(d) => save("restaurants", s._id, d)}
    >
      <label>
        Latitude
        <input
          type="number"
          name="lat"
          min="-90"
          max="90"
          step="any"
          required
          defaultValue={s.geo?.coordinates?.[1]}
        />
      </label>
      <label>
        Longitude
        <input
          type="number"
          name="lng"
          min="-180"
          max="180"
          step="any"
          required
          defaultValue={s.geo?.coordinates?.[0]}
        />
      </label>
      <label>
        Radius (km)
        <input
          type="number"
          name="radiusKm"
          min="1"
          max="50"
          required
          defaultValue={s.radiusKm || 10}
        />
      </label>
    </Form>
  );
}
function FoodForm({ f = {}, id, categories }) {
  return (
    <Form
      key={f.updatedAt}
      fields="name price:number image veg:checkbox active:checkbox"
      values={f}
      on={async (d) => {
        if (d.file?.size) {
          const fd = new FormData();
          fd.append("file", d.file);
          d.image = await call("food-items/upload", "post", fd);
        }
        delete d.file;
        return save("food-items", f._id, { ...d, restaurant: id });
      }}
    >
      <select name="category" defaultValue={f.category} required>
        {categories.map((x) => (
          <option key={x._id} value={x._id}>
            {x.name}
          </option>
        ))}
      </select>
      <label>
        Photo
        <input type="file" name="file" accept="image/png,image/jpeg" />
      </label>
    </Form>
  );
}
function ShopEdit({ s, admin }) {
  const id = s._id,
    result = useData("restaurants/" + id);
  return (
    <>
      <h3>
        {s.name} · {s.approval}
      </h3>
      {admin ? (
        <Approve path={"admin/restaurants/" + id} />
      ) : (
        <ShopForm s={s} />
      )}
      <State result={result}>
        {({ categories, items, reviews }) => (
          <>
            <details>
              <summary>Categories ({categories.length})</summary>
              {categories.map((c) => (
                <div className="row" key={c._id}>
                  <Form
                    values={c}
                    fields="name"
                    on={(d) => save("categories", c._id, d)}
                  />
                  {remove("categories/" + c._id)}
                </div>
              ))}
              <Form
                fields="name"
                label="Add category"
                on={(d) => save("categories", null, { ...d, restaurant: id })}
              />
            </details>
            {!admin && (
              <>
                <details>
                  <summary>Menu ({items.length})</summary>
                  {categories.length ? (
                    <details>
                      <summary>Add dish</summary>
                      <FoodForm {...{ id, categories }} />
                    </details>
                  ) : (
                    "Add a category first"
                  )}
                  {items.map((f) => (
                    <details key={f._id}>
                      <summary>
                        {f.name} · ₹{f.price} ·{" "}
                        {f.active ? "Available" : "Hidden"}
                      </summary>
                      <FoodForm {...{ f, id, categories }} />
                      {remove("food-items/" + f._id)}
                    </details>
                  ))}
                </details>
                <Reviews {...{ items, reviews }} />
              </>
            )}
          </>
        )}
      </State>
    </>
  );
}
function Approve({ path }) {
  return (
    <div className="row">
      {["approved", "rejected"].map((approval) => (
        <button
          key={approval}
          onClick={() =>
            confirm("Set " + approval + "?") && act(path, "patch", { approval })
          }
        >
          {approval === "approved" ? "Approve" : "Reject"}
        </button>
      ))}
    </div>
  );
}
function Stats() {
  const data = useData("admin/stats");
  return (
    <State result={data}>
      {(s) => (
        <>
          <div className="metrics">
            {Object.entries(s)
              .filter(([, v]) => typeof v === "number")
              .map(([k, v]) => (
                <div className="box" key={k}>
                  {{ today: "24h sales", week: "7d sales", month: "30d sales" }[
                    k
                  ] || k}
                  <h2>
                    {["users", "restaurants", "orders"].includes(k) ? "" : "₹"}
                    {v}
                  </h2>
                </div>
              ))}
          </div>
          {Object.entries({
            daily: "Daily orders",
            monthly: "Monthly revenue (₹)",
            popular: "Popular restaurants",
            statuses: "Order status",
          }).map(([k, title]) => (
            <section key={k} className="box">
              <h3>{title}</h3>
              {Object.entries(s[k])
                .slice(-30)
                .map(([label, n]) => (
                  <div key={label} className="my-2">
                    {label} · {n}
                    <div
                      className="bar"
                      style={{
                        width:
                          (100 * n) / Math.max(...Object.values(s[k])) + "%",
                      }}
                    />
                  </div>
                ))}
            </section>
          ))}
        </>
      )}
    </State>
  );
}
export function Dashboard({ page }) {
  const { user } = useApp(),
    admin = user.role === "admin",
    settings = useData(page === "settings" ? "admin/settings" : null),
    delivery = useData(user.role === "partner" ? "delivery" : null);
  return (
    <>
      {user.role === "partner" && (
        <State result={delivery}>
          {(p) => (
            <div className="box row justify-between">
              <h3>Earnings · ₹{p.earnings}</h3>
              <button
                onClick={() => act("delivery", "patch", { online: !p.online })}
              >
                {p.online ? "Online · go offline" : "Offline · go online"}
              </button>
            </div>
          )}
        </State>
      )}
      {page === "orders" ? <Orders /> : <h2 className="capitalize">{page}</h2>}
      {page === "analytics" && <Stats />}
      {page === "restaurants" && (
        <>
          {!admin && (
            <details>
              <summary>New restaurant</summary>
              <ShopForm />
            </details>
          )}
          <Rows path={admin ? "restaurants" : "restaurants?mine=1"}>
            {(s) => <ShopEdit {...{ s, admin }} />}
          </Rows>
        </>
      )}
      {page === "users" && (
        <Rows path="admin/users">
          {(u) => (
            <>
              <h3>
                {u.name} · {u.role}
              </h3>
              <p>
                {u.email} · {u.approval} · {u.active ? "Active" : "Suspended"}
              </p>
              {u.role !== "admin" && (
                <div className="row">
                  {u.role !== "customer" && (
                    <Approve path={"admin/users/" + u._id} />
                  )}
                  <button
                    onClick={() =>
                      act("admin/users/" + u._id, "patch", {
                        active: !u.active,
                      })
                    }
                  >
                    {u.active ? "Suspend" : "Activate"}
                  </button>
                </div>
              )}
            </>
          )}
        </Rows>
      )}
      {page === "coupons" && (
        <>
          <Form
            fields="code percent:number"
            label="Add coupon"
            on={(d) => save(page, null, d)}
          />
          <Rows path={page}>
            {(c) => (
              <>
                <h3>{c.code}</h3>
                <Form
                  fields="percent:number active:checkbox"
                  values={c}
                  on={(d) => save(page, c._id, d)}
                />
                {remove(page + "/" + c._id)}
              </>
            )}
          </Rows>
        </>
      )}
      {page === "settings" && (
        <State result={settings}>
          {(x) => (
            <Form
              fields="fee:number tax:number"
              values={x}
              on={(d) => act("admin/settings", "patch", d)}
            />
          )}
        </State>
      )}
      {["refunds", "complaints", "payments", "audit", "assignments"].includes(
        page,
      ) && (
        <Rows
          path={
            page === "payments"
              ? page
              : page === "assignments"
                ? "delivery/history"
                : admin
                  ? "admin/" + page
                  : page === "refunds"
                    ? "payments/refunds"
                    : "users/complaints"
          }
        >
          {(x) => (
            <>
              <h3>
                {x.action || x.message || x.method || "Delivery"}{" "}
                {x.amount != null ? "₹" + x.amount : ""} · {x.status}
              </h3>
              <p>
                {new Date(x.createdAt).toLocaleString()} ·{" "}
                {x.order || x.target || x.key} {admin && x.user}
              </p>
              {admin &&
                x.status === "Pending" &&
                ["refunds", "complaints"].includes(page) &&
                (page === "refunds"
                  ? ["Approved", "Rejected"]
                  : ["Resolved"]
                ).map((status) => (
                  <button
                    key={status}
                    onClick={() =>
                      confirm(status + "?") &&
                      act("admin/" + page + "/" + x._id, "patch", { status })
                    }
                  >
                    {status}
                  </button>
                ))}
            </>
          )}
        </Rows>
      )}
    </>
  );
}

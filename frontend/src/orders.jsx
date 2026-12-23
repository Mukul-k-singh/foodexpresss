import { Link, useParams } from "react-router-dom";
import { FiCheckCircle } from "react-icons/fi";
import React, { useState, useEffect } from "react";
import { useApp, Rows, Form, act, useData, set } from "./core";
import { toast } from "./toast";
const steps =
  "PLACED ACCEPTED PREPARING READY_FOR_PICKUP PICKED_UP OUT_FOR_DELIVERY DELIVERED".split(
    " ",
  );
function paymentStatus(o) {
  if (o.paid) return "Paid";
  if (o.method === "COD" && steps.slice(0, -1).includes(o.status))
    return "Due on delivery";
  return "Unpaid or reversed";
}
export function Orders() {
  const {
      user: { role },
      socket,
    } = useApp(),
    partners = useData(role === "admin" ? "admin/partners" : null);
  return (
    <>
      <h2>Orders & history</h2>
      <Rows path="orders">
        {(o) => <Order {...{ o, role, socket, partners }} />}
      </Rows>
    </>
  );
}
function Order({ o, role, socket, partners }) {
  const id = o._id,
    i = steps.indexOf(o.status),
    customer = role === "customer",
    partner = role === "partner",
    admin = role === "admin",
    owner = role === "owner",
    url = "delivery/" + id + "/",
    change = (d) => act("orders/" + id, "patch", d),
    next = (status) => (
      <button
        key={status}
        onClick={() =>
          confirm("Change to " + status + "?") && change({ status })
        }
      >
        {status.replaceAll("_", " ")}
      </button>
    );
  useEffect(() => {
    if (i >= 0 && i < 6) socket?.emit("watch", id);
  }, [id, socket, i]);
  return (
    <>
      <strong className="tag">{o.status.replaceAll("_", " ")}</strong>
      <h3>
        #{id.slice(-6)} · ₹{o.total}
      </h3>
      <p>
        {new Date(o.createdAt).toLocaleString()} · {o.method} ·{" "}
        {paymentStatus(o)}
      </p>
      <h4>{o.pickup}</h4>
      <p>Deliver to {o.address}</p>
      {o.lines.map((l) => (
        <div key={l.item}>
          {l.qty} × {l.name} · ₹{l.price * l.qty}
        </div>
      ))}
      <ol>
        {o.history.map((h) => (
          <li key={h._id}>
            {h.status.replaceAll("_", " ")}{" "}
            <span>{new Date(h.at).toLocaleTimeString()}</span>
          </li>
        ))}
      </ol>
      {o.assignment && (
        <p>
          Delivery · {o.assignment} {admin && o.partner}
        </p>
      )}
      {o.location && (
        <p>
          GPS · {o.location.lat}, {o.location.lng} ·{" "}
          {new Date(o.location.at).toLocaleString()}
        </p>
      )}
      <div className="row">
        {customer && i >= 0 && i < 6 && <strong>Delivery OTP {o.otp}</strong>}
        {((customer && i === 0) || (admin && i >= 0 && i < 4)) &&
          next("CANCELLED")}
        {owner && i >= 0 && i <= 2 && next(steps[i + 1])}
        {owner && i === 0 && next("REJECTED")}
        {partner &&
          o.assignment === "Offered" &&
          ["Accepted", "Declined"].map((answer) => (
            <button
              key={answer}
              onClick={() => act(url + "respond", "patch", { answer })}
            >
              {answer === "Accepted" ? "Accept" : "Decline"}
            </button>
          ))}
        {partner && o.assignment === "Accepted" && (
          <>
            <button
              onClick={() =>
                navigator.geolocation?.getCurrentPosition(
                  ({ coords: { latitude: lat, longitude: lng } }) =>
                    act(url + "location", "patch", { lat, lng }),
                  () => toast("GPS unavailable. Check location permissions."),
                )
              }
            >
              Share current GPS
            </button>
            {(i === 3 || i === 4) && next(steps[i + 1])}
            {i === 5 && (
              <Form
                fields="otp"
                label="Complete delivery"
                on={(d) => change({ ...d, status: "DELIVERED" })}
              />
            )}
          </>
        )}
        {admin && i >= 1 && i <= 3 && (
          <Form
            label="Assign partner"
            on={(d) => act(url + "assign", "patch", d)}
          >
            <select required name="partner">
              <option value="">Online partners</option>
              {partners.data
                ?.filter(
                  (p) => p.user?.active && p.user.approval === "approved",
                )
                .map((p) => (
                  <option key={p.user._id} value={p.user._id}>
                    {p.user.name}
                  </option>
                ))}
            </select>
          </Form>
        )}
        {customer && (
          <button
            onClick={() =>
              confirm("Replace cart with this order?") &&
              act("cart/reorder", "post", { order: id }, () =>
                set({ drawer: true }),
              )
            }
          >
            Reorder
          </button>
        )}
      </div>
      {customer && (
        <details>
          <summary>Help & reviews</summary>
          <Form
            fields="message"
            label="File complaint"
            on={(d) => act("users/complaints", "post", { ...d, order: id })}
          />
          {i === 6 && (
            <>
              {o.paid && (
                <Form
                  fields="message"
                  label="Request refund"
                  on={(d) =>
                    act("payments/refunds", "post", { ...d, order: id })
                  }
                />
              )}
              <Form
                fields="message"
                label="Review"
                on={(d) =>
                  act("reviews", "post", { ...d, rating: +d.rating, order: id })
                }
              >
                <select name="item">
                  <option value="">Restaurant</option>
                  {o.lines.map((l) => (
                    <option key={l.item} value={l.item}>
                      {l.name}
                    </option>
                  ))}
                </select>
                <select name="rating">
                  {[5, 4, 3, 2, 1].map((x) => (
                    <option value={x} key={x}>
                      {x} stars
                    </option>
                  ))}
                </select>
              </Form>
            </>
          )}
        </details>
      )}
    </>
  );
}

export function OrderResult({ tracking = false }) {
  const { id } = useParams();
  const { socket, user } = useApp();
  const result = useData("orders/" + id);
  if (!result.data)
    return (
      <div className="box receipt">
        {result.error ? (
          <>
            {result.error}
            <Link to="/orders"> · Open my orders</Link>
          </>
        ) : (
          "Loading order…"
        )}
      </div>
    );
  const o = result.data;
  if (tracking)
    return (
      <section className="receipt">
        <Link to="/orders">← My orders</Link>
        <h2>Track order</h2>
        <div className="box">
          <Order o={o} role={user.role} socket={socket} />
        </div>
      </section>
    );
  const ended = ["REJECTED", "CANCELLED", "DELIVERED"].includes(o.status);
  const eta = new Date(Date.parse(o.createdAt) + o.estimatedMinutes * 60000);
  return (
    <section className="box receipt">
      <FiCheckCircle className="success-icon" />
      <h1>{ended ? "Order details" : "Order confirmed"}</h1>
      <p>{o.pickup}</p>
      <dl>
        <div>
          <dt>Order ID</dt>
          <dd>{o._id}</dd>
        </div>
        <div>
          <dt>Order status</dt>
          <dd>{o.status.replaceAll("_", " ")}</dd>
        </div>
        <div>
          <dt>Payment status</dt>
          <dd>
            ₹{o.total} ·{" "}
            {paymentStatus(o)}{" "}
            · {o.method === "COD" ? "Cash on delivery" : "Simulated online"}
          </dd>
        </div>
        <div>
          <dt>Delivery address</dt>
          <dd>{o.address}</dd>
        </div>
        <div>
          <dt>Estimated delivery</dt>
          <dd>
            {o.estimatedMinutes
              ? eta.toLocaleTimeString("en-IN", {
                  hour: "numeric",
                  minute: "2-digit",
                }) +
                " · about " +
                o.estimatedMinutes +
                " minutes from placement"
              : "Unavailable"}
          </dd>
        </div>
      </dl>
      <Link className="primary" to={"/orders/" + o._id + "/track"}>
        Track order →
      </Link>
      <Link className="block mt-4 text-center" to="/orders">
        All my orders
      </Link>
    </section>
  );
}

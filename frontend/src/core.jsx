import React, { useState, useEffect, useContext, createContext } from "react";
import { configureStore, createSlice } from "@reduxjs/toolkit";
import axios from "axios";
import { toast } from "./toast";
const slice = createSlice({
  name: "app",
  initialState: {
    user: null,
    cart: { lines: [] },
    revision: 0,
    drawer: false,
    placing: false,
    ready: false,
  },
  reducers: {
    set: (state, { payload }) => Object.assign(state, payload),
    reload: (s) => {
      s.revision++;
    },
  },
});
export const store = configureStore({ reducer: slice.reducer });
export const set = (x) => store.dispatch(slice.actions.set(x)),
  reload = () => store.dispatch(slice.actions.reload());
export const Context = createContext(),
  useApp = () => useContext(Context);
const api = axios.create({ baseURL: "/api/v1/", timeout: 15000 });
let access, refresh;
export function session(data) {
  access = data?.access;
  set({
    user: data?.user || null,
    ready: true,
    drawer: false,
    placing: false,
    cart: { lines: [] },
  });
  reload();
}
export const token = () => access;
export async function renew() {
  refresh ??= api
    .post("auth/refresh")
    .then(({ data }) => {
      access = data.data.access;
      set({ user: data.data.user, ready: true });
      return true;
    })
    .catch(() => {
      session(null);
      return false;
    })
    .finally(() => (refresh = null));
  return refresh;
}
export async function call(url, method = "get", data, retry = true) {
  try {
    return (
      await api({
        url,
        method,
        data,
        headers: access ? { Authorization: "Bearer " + access } : {},
      })
    ).data.data;
  } catch (e) {
    if (retry && access && e.response?.status === 401 && (await renew()))
      return call(url, method, data, false);
    throw Error(e.response?.data?.error || "Unable to reach FoodExpress");
  }
}
export async function act(url, method, data, done, msg = "Saved") {
  try {
    const result = await call(url, method, data);
    done?.(result);
    reload();
    if (msg) toast(msg);
    return result;
  } catch (e) {
    toast(e.message);
    return null;
  }
}
export function useData(url) {
  const { revision } = useApp(),
    [result, put] = useState({});
  useEffect(() => {
    let live = true;
    if (url)
      call(url)
        .then((data) => {
          if (live) put({ url, data });
        })
        .catch((e) => {
          if (live) put({ url, error: e.message });
        });
    return () => {
      live = false;
    };
  }, [url, revision]);
  return result.url === url ? result : {};
}
export function State({ result, children }) {
  if (result.error)
    return (
      <div className="box">
        {result.error} <button onClick={reload}>Retry</button>
      </div>
    );
  if (!result.data)
    return <div className="box animate-pulse h-32 bg-orange-50" />;
  if (!result.data.length && Array.isArray(result.data))
    return <p className="box">Nothing here yet.</p>;
  return children(result.data);
}
export function Rows({ path, children }) {
  const [page, P] = useState(1),
    result = useData(path + (path.includes("?") ? "&" : "?") + "page=" + page);
  return (
    <>
      <State result={result}>
        {(rows) =>
          rows.map((x) => (
            <div className="box" key={x._id}>
              {children(x)}
            </div>
          ))
        }
      </State>
      <div className="row">
        {page > 1 && <button onClick={() => P(page - 1)}>Previous</button>}
        {result.data?.length === 50 && (
          <button onClick={() => P(page + 1)}>Next</button>
        )}
      </div>
    </>
  );
}
export function Form({
  fields = "",
  values = {},
  on,
  label = "Save",
  children,
}) {
  const [busy, B] = useState(false);
  return (
    <form
      className="row"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget,
          d = Object.fromEntries(new FormData(form));
        for (const input of form.elements) {
          if (input.type === "number") d[input.name] = Number(input.value);
          if (input.type === "checkbox") d[input.name] = input.checked;
          if (d[input.name] === "") delete d[input.name];
        }
        B(true);
        try {
          if ((await on(d)) && !Object.keys(values).length) form.reset();
        } catch (e) {
          toast(e.message);
        } finally {
          B(false);
        }
      }}
    >
      {fields
        .split(" ")
        .filter(Boolean)
        .map((f) => {
          const [name, t] = f.split(":"),
            type =
              t ||
              (["current", "password"].includes(name)
                ? "password"
                : name === "email"
                  ? "email"
                  : "text");
          return (
            <label key={name}>
              {name === "veg"
                ? "Vegetarian"
                : name === "current"
                  ? "Current password"
                  : name}
              {type === "checkbox" ? (
                <input
                  name={name}
                  type={type}
                  defaultChecked={values[name] ?? true}
                />
              ) : (
                <input
                  name={name}
                  type={type}
                  defaultValue={values[name]}
                  required={!["phone", "image"].includes(name)}
                  minLength={type === "password" ? 8 : undefined}
                  min={type === "number" ? 0 : undefined}
                />
              )}
            </label>
          );
        })}
      {children}
      <button className="primary" disabled={busy}>
        {busy ? "Saving…" : label}
      </button>
    </form>
  );
}

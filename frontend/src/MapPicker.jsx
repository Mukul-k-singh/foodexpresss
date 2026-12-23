import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
const valid = (p) =>
  Number.isFinite(p?.lat) &&
  Number.isFinite(p?.lng) &&
  Math.abs(p.lat) <= 90 &&
  Math.abs(p.lng) <= 180;
export default function MapPicker({ point, onPick }) {
  const host = useRef(),
    mapRef = useRef(),
    dot = useRef(),
    callback = useRef(onPick),
    [broken, B] = useState(false);
  callback.current = onPick;
  useEffect(() => {
    const map = L.map(host.current, { scrollWheelZoom: false }).setView(
      [22.8, 79],
      4,
    );
    mapRef.current = map;
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    })
      .on("tileerror", () => B(true))
      .addTo(map);
    map.on("click", ({ latlng }) => {
      const { lat, lng } = latlng.wrap();
      callback.current({ lat, lng });
    });
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(host.current);
    return () => {
      observer.disconnect();
      map.remove();
    };
  }, []);
  useEffect(() => {
    const map = mapRef.current;
    if (dot.current) dot.current.remove();
    if (valid(point)) {
      const ll = [point.lat, point.lng];
      dot.current = L.circleMarker(ll, {
        color: "#fff",
        weight: 3,
        fillColor: "#e44812",
        fillOpacity: 1,
        radius: 10,
      }).addTo(map);
      map.setView(ll, Math.max(15, map.getZoom()), { animate: false });
    }
  }, [point?.lat, point?.lng]);
  return (
    <>
      <div className="pinmap" ref={host} aria-label="Delivery map" />
      {broken && (
        <p>
          Some map tiles are unavailable. Use search or enter coordinates
          manually.
        </p>
      )}
    </>
  );
}

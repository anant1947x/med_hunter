import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, CircleMarker, useMap } from "react-leaflet";
import L from "./leafletFix";

// Auto-fit map bounds to markers
function FitBounds({ positions }) {
  const map = useMap();
  useEffect(() => {
    if (positions.length > 0) {
      const bounds = L.latLngBounds(positions.map((p) => [p.lat, p.lng]));
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
    }
  }, [positions, map]);
  return null;
}

// Custom colored marker icon
function createIcon(color) {
  return L.divIcon({
    className: "custom-marker",
    html: `<div style="
      background:${color};
      width:28px; height:28px; border-radius:50%;
      border:3px solid #fff;
      box-shadow:0 2px 6px rgba(0,0,0,.35);
      display:flex; align-items:center; justify-content:center;
    "><div style="background:#fff;width:8px;height:8px;border-radius:50%;"></div></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -16],
  });
}

/**
 * MapView — display markers + optional routes on a map.
 *
 * Props:
 *   userLocation: { lat, lng } — user's current position (blue dot)
 *   markers: [{ lat, lng, label, details, color }]
 *   routes: [{ points: [{lat,lng},...], color, label }] — polylines
 *   height: string
 */
export default function MapView({ userLocation, markers = [], routes = [], height = "450px" }) {
  const allPositions = [
    ...(userLocation ? [userLocation] : []),
    ...markers.map((m) => ({ lat: m.lat, lng: m.lng })),
  ];

  const defaultCenter = userLocation
    ? [userLocation.lat, userLocation.lng]
    : markers.length > 0
    ? [markers[0].lat, markers[0].lng]
    : [20.5937, 78.9629];

  return (
    <div className="map-view-wrapper" style={{ height, borderRadius: "var(--radius)", overflow: "hidden" }}>
      <MapContainer
        center={defaultCenter}
        zoom={12}
        style={{ height: "100%", width: "100%" }}
        scrollWheelZoom={true}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {allPositions.length > 1 && <FitBounds positions={allPositions} />}

        {/* User location — blue pulse */}
        {userLocation && (
          <CircleMarker
            center={[userLocation.lat, userLocation.lng]}
            radius={10}
            pathOptions={{ color: "#2563eb", fillColor: "#2563eb", fillOpacity: 0.6, weight: 3 }}
          >
            <Popup>📍 Your Location</Popup>
          </CircleMarker>
        )}

        {/* Shop markers */}
        {markers.map((m, i) => (
          <Marker
            key={i}
            position={[m.lat, m.lng]}
            icon={createIcon(m.color || "#2563eb")}
          >
            <Popup>
              <div style={{ minWidth: 160 }}>
                <strong>{m.label}</strong>
                {m.details && <div style={{ fontSize: 12, marginTop: 4 }}>{m.details}</div>}
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Route polylines */}
        {routes.map((r, i) => (
          <Polyline
            key={i}
            positions={r.points.map((p) => [p.lat, p.lng])}
            pathOptions={{
              color: r.color || "#2563eb",
              weight: 5,
              opacity: 0.75,
              lineCap: "round",
              lineJoin: "round",
            }}
          />
        ))}
      </MapContainer>
    </div>
  );
}

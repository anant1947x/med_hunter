import { useState, useEffect } from "react";
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from "react-leaflet";
import "./leafletFix";

// Inner component to handle map click events
function ClickHandler({ onPick }) {
  useMapEvents({
    click(e) {
      onPick({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });
  return null;
}

// Recenter map when position changes externally (e.g. detect location)
function Recenter({ lat, lng }) {
  const map = useMap();
  useEffect(() => {
    if (lat && lng) map.flyTo([lat, lng], 15);
  }, [lat, lng, map]);
  return null;
}

/**
 * LocationPicker — click on the map to select a lat/lng.
 * Props:
 *   value: { lat: number, lng: number } — current selected location
 *   onChange: ({ lat, lng }) => void
 *   height: string — CSS height (default 300px)
 */
export default function LocationPicker({ value, onChange, height = "300px" }) {
  const defaultCenter = [20.5937, 78.9629]; // India center
  const [position, setPosition] = useState(
    value?.lat && value?.lng ? [value.lat, value.lng] : null
  );

  useEffect(() => {
    if (value?.lat && value?.lng) {
      setPosition([value.lat, value.lng]);
    }
  }, [value?.lat, value?.lng]);

  const handlePick = ({ lat, lng }) => {
    setPosition([lat, lng]);
    onChange({ lat, lng });
  };

  return (
    <div className="map-picker-wrapper" style={{ height, borderRadius: "var(--radius)", overflow: "hidden" }}>
      <MapContainer
        center={position || defaultCenter}
        zoom={position ? 15 : 5}
        style={{ height: "100%", width: "100%" }}
        scrollWheelZoom={true}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ClickHandler onPick={handlePick} />
        {position && <Recenter lat={position[0]} lng={position[1]} />}
        {position && <Marker position={position} />}
      </MapContainer>
    </div>
  );
}

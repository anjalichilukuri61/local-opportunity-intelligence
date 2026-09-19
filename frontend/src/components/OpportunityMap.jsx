import { MapContainer, TileLayer, Marker, Popup, Circle } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl:       "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl:     "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

// Matches your model's category enum: "Job","Internship","Scholarship","Training","Event"
const CATEGORY_COLORS = {
  "job":         "#3b82f6",  // blue
  "internship":  "#a855f7",  // purple
  "scholarship": "#f59e0b",  // amber
  "training":    "#f97316",  // orange
  "event":       "#22c55e",  // green
};

const LEGEND = [
  { color: "#3b82f6", label: "Job" },
  { color: "#a855f7", label: "Internship" },
  { color: "#22c55e", label: "Event" },
  { color: "#f97316", label: "Training" },
  { color: "#f59e0b", label: "Scholarship" },
  { color: "#6366f1", label: "You" },
];

const CITY_COORDS = {
  hyderabad: { lat: 17.3850, lng: 78.4867 },
  bangalore: { lat: 12.9716, lng: 77.5946 },
  bengaluru: { lat: 12.9716, lng: 77.5946 },
  chennai:   { lat: 13.0827, lng: 80.2707 },
  mumbai:    { lat: 19.0760, lng: 72.8777 },
  delhi:     { lat: 28.6139, lng: 77.2090 },
  pune:      { lat: 18.5204, lng: 73.8567 },
  kolkata:   { lat: 22.5726, lng: 88.3639 },
  remote:    { lat: 20.5937, lng: 78.9629 },
  online:    { lat: 20.5937, lng: 78.9629 },
  india:     { lat: 20.5937, lng: 78.9629 },
  various:   { lat: 20.5937, lng: 78.9629 },
  us:        { lat: 37.0902, lng: -95.7129 },
  usa:       { lat: 37.0902, lng: -95.7129 },
  uk:        { lat: 51.5074, lng: -0.1278  },
  europe:    { lat: 50.8503, lng: 4.3517   },
  germany:   { lat: 52.5200, lng: 13.4050  },
};

function jitter(val, amt = 0.8) {
  return val + (Math.random() - 0.5) * amt;
}

function resolveCoords(opp, userLocation) {
  const coords = opp?.coordinates?.coordinates;
  if (Array.isArray(coords) && coords.length === 2) {
    const [lng, lat] = coords;
    if (isValidLL(lat, lng) && !(Math.abs(lat) < 0.01 && Math.abs(lng) < 0.01))
      return { lat, lng };
  }
  if (opp?.location) {
    const loc = opp.location.toLowerCase();
    for (const [city, c] of Object.entries(CITY_COORDS)) {
      if (loc.includes(city)) return { lat: jitter(c.lat), lng: jitter(c.lng) };
    }
  }
  const base = userLocation || { lat: 20.5937, lng: 78.9629 };
  return { lat: jitter(base.lat, 2), lng: jitter(base.lng, 2) };
}

function isValidLL(lat, lng) {
  return typeof lat === "number" && !isNaN(lat) &&
         typeof lng === "number" && !isNaN(lng) &&
         lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

function svgDotIcon(category) {
  // category from DB is "Job", "Internship" etc — lowercase for lookup
  const color = CATEGORY_COLORS[category?.toLowerCase()] || "#6b7280";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">
    <circle cx="8" cy="8" r="6" fill="${color}" stroke="white" stroke-width="2.5"/>
  </svg>`;
  return L.divIcon({
    className:   "",
    html:        svg,
    iconSize:    [16, 16],
    iconAnchor:  [8, 8],
    popupAnchor: [0, -10],
  });
}

function userDotIcon() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 22 22">
    <circle cx="11" cy="11" r="9" fill="#6366f1" stroke="white" stroke-width="3"/>
    <circle cx="11" cy="11" r="3.5" fill="white"/>
  </svg>`;
  return L.divIcon({
    className:  "",
    html:       svg,
    iconSize:   [22, 22],
    iconAnchor: [11, 11],
  });
}

export default function OpportunityMap({ opportunities, userLocation, radius }) {
  const center = userLocation
    ? [userLocation.lat, userLocation.lng]
    : [20.5937, 78.9629];

  const oppsWithCoords = (opportunities || []).map((opp) => ({
    opp,
    pos: resolveCoords(opp, userLocation),
  }));

  return (
    <div style={{ borderRadius: "12px", overflow: "hidden", border: "1px solid #e5e7eb" }}>

      {/* Legend */}
      <div style={{
        display: "flex", flexWrap: "wrap", gap: "14px",
        padding: "10px 14px", background: "white",
        borderBottom: "1px solid #e5e7eb", fontSize: "12px",
      }}>
        {LEGEND.map(({ color, label }) => (
          <span key={label} style={{ display: "flex", alignItems: "center", gap: "5px" }}>
            <svg width="12" height="12" viewBox="0 0 12 12">
              <circle cx="6" cy="6" r="5" fill={color} stroke="white" strokeWidth="1.5" />
            </svg>
            {label}
          </span>
        ))}
      </div>

      <MapContainer
        center={center}
        zoom={userLocation ? 6 : 5}
        style={{ height: "500px", width: "100%" }}
      >
        <TileLayer
          attribution='&copy; <a href="https://osm.org">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {userLocation && radius && (
          <Circle
            center={[userLocation.lat, userLocation.lng]}
            radius={radius * 1000}
            pathOptions={{ color: "#6366f1", fillOpacity: 0.07, weight: 2 }}
          />
        )}

        {userLocation && (
          <Marker position={[userLocation.lat, userLocation.lng]} icon={userDotIcon()}>
            <Popup><strong>📍 You are here</strong></Popup>
          </Marker>
        )}

        {oppsWithCoords.map(({ opp, pos }) => (
          <Marker
            key={opp._id}
            position={[pos.lat, pos.lng]}
            icon={svgDotIcon(opp.category)}
          >
            <Popup>
              <div style={{ minWidth: "200px", fontFamily: "sans-serif" }}>
                <div style={{ fontWeight: "700", fontSize: "13px", marginBottom: "5px", lineHeight: 1.3 }}>
                  {(opp.title || "").substring(0, 70)}{opp.title?.length > 70 ? "…" : ""}
                </div>
                <div style={{ fontSize: "12px", color: "#555", marginBottom: "3px" }}>
                  🏢 {opp.organization || "Unknown"}
                </div>
                <div style={{ display: "flex", gap: "6px", alignItems: "center", marginBottom: "6px" }}>
                  <span style={{
                    background: CATEGORY_COLORS[opp.category?.toLowerCase()] || "#6b7280",
                    color: "white", padding: "2px 7px",
                    borderRadius: "999px", fontSize: "11px", fontWeight: "600",
                  }}>
                    {opp.category || "Opportunity"}
                  </span>
                  <span style={{ fontSize: "11px", color: "#888" }}>
                    📍 {opp.location || "Remote"}
                  </span>
                </div>
                {opp.sourceUrl && (
                  <a href={opp.sourceUrl} target="_blank" rel="noreferrer"
                    style={{ color: "#6366f1", fontSize: "12px", fontWeight: "600" }}>
                    View opportunity →
                  </a>
                )}
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>

      <div style={{
        padding: "8px 14px", background: "#f9fafb",
        borderTop: "1px solid #e5e7eb", fontSize: "12px", color: "#6b7280",
      }}>
        📍 {oppsWithCoords.length} opportunities on map
        {userLocation && " · 🎯 Near your location"}
      </div>
    </div>
  );
}
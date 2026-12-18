import { useState, useRef, useEffect } from "react";
import { MapPin, Search, X, Navigation } from "lucide-react";

const CITIES = [
  "Hyderabad", "Bangalore", "Chennai", "Mumbai", "Delhi",
  "Pune", "Kolkata", "Ahmedabad", "Jaipur", "Lucknow",
  "Chandigarh", "Bhopal", "Indore", "Nagpur", "Visakhapatnam",
  "Coimbatore", "Kochi", "Surat", "Vadodara", "Patna",
  "Remote", "Online",
];

export default function LocationSelector({
  value,
  onChange,
  onCoordsChange,
  onDetect,          // called with the city name after a successful GPS lookup
  gpsLabel = "📍 GPS",
  placeholder = "Search or select city...",
  autoGPS = false,   // ← if true, detect location on mount automatically
}) {
  const [query,    setQuery]    = useState(value || "");
  const [open,     setOpen]     = useState(false);
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState("");
  const wrapperRef              = useRef(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClick(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target))
        setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  // Sync if parent changes value
  useEffect(() => { setQuery(value || ""); }, [value]);

  // Auto-trigger GPS on mount if autoGPS prop is true
  useEffect(() => {
    if (autoGPS && !value) {
      detectGPS();
    }
  }, []);  // eslint-disable-line

  const detectGPS = () => {
    setLocating(true);
    setGpsError("");

    if (!navigator.geolocation) {
      setGpsError("GPS not supported in this browser.");
      setLocating(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;

        // Pass raw coords up immediately
        onCoordsChange?.({ lat, lng });

        // Reverse geocode to get city name
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&accept-language=en`
          );
          const data = await res.json();
          const city =
            data.address?.city            ||
            data.address?.town            ||
            data.address?.village         ||
            data.address?.county          ||
            data.address?.state_district  ||
            `${lat.toFixed(2)}, ${lng.toFixed(2)}`;

          setQuery(city);
          onChange(city);
          if (data.address) onDetect?.(city);
        } catch {
          const label = `${lat.toFixed(3)}, ${lng.toFixed(3)}`;
          setQuery(label);
          onChange(label);
        } finally {
          setLocating(false);
          setOpen(false);
        }
      },
      (err) => {
        setLocating(false);
        if (err.code === 1)      setGpsError("Location access denied.");
        else if (err.code === 2) setGpsError("Location unavailable. Type your city.");
        else                     setGpsError("GPS timed out. Type your city.");
      },
      { timeout: 15000, enableHighAccuracy: true, maximumAge: 0 }
    );
  };

  const handleSelect = (city) => {
    setQuery(city);
    onChange(city);
    setOpen(false);
    setGpsError("");
  };

  const handleInput = (e) => {
    setQuery(e.target.value);
    onChange(e.target.value);
    setOpen(true);
    setGpsError("");
  };

  const handleClear = () => {
    setQuery("");
    onChange("");
    onCoordsChange?.(null);
    setOpen(false);
    setGpsError("");
  };

  const filtered = CITIES.filter((c) =>
    c.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div ref={wrapperRef} style={{ position: "relative", width: "100%" }}>
      {/* Input row */}
      <div style={{
        display: "flex", alignItems: "center",
        border: `1px solid ${gpsError ? "#fca5a5" : "#d1d5db"}`,
        borderRadius: "8px", background: "white", overflow: "hidden",
      }}>
        <MapPin style={{ width: 16, height: 16, color: "#9ca3af", marginLeft: 10, flexShrink: 0 }} />

        <input
          type="text"
          value={query}
          onChange={handleInput}
          onFocus={() => setOpen(true)}
          placeholder={locating ? "Detecting your location..." : placeholder}
          style={{
            flex: 1, padding: "10px 8px",
            border: "none", outline: "none",
            fontSize: "14px", background: "transparent",
          }}
        />

        {query && !locating && (
          <button type="button" onClick={handleClear} style={{
            background: "none", border: "none",
            cursor: "pointer", padding: "0 6px", color: "#9ca3af",
          }}>
            <X style={{ width: 14, height: 14 }} />
          </button>
        )}

        {/* GPS button */}
        <button
          type="button"
          onClick={detectGPS}
          disabled={locating}
          title="Detect my location"
          style={{
            background: locating ? "#f3f4f6" : "#eef2ff",
            border: "none", borderLeft: "1px solid #e5e7eb",
            cursor: locating ? "wait" : "pointer",
            padding: "10px 12px", color: "#6366f1",
            display: "flex", alignItems: "center", gap: 4,
            fontSize: "12px", fontWeight: 600, whiteSpace: "nowrap",
          }}
        >
          <Navigation style={{
            width: 14, height: 14,
            animation: locating ? "spin 1s linear infinite" : "none",
          }} />
          {locating ? "Detecting..." : gpsLabel}
        </button>
      </div>

      {/* GPS error */}
      {gpsError && (
        <p style={{ color: "#dc2626", fontSize: "11px", marginTop: 4 }}>⚠️ {gpsError}</p>
      )}

      {/* Dropdown */}
      {open && !locating && (
        <div style={{
          position: "absolute", top: "calc(100% + 4px)", left: 0, right: 0,
          background: "white", border: "1px solid #e5e7eb",
          borderRadius: "8px", boxShadow: "0 4px 16px rgba(0,0,0,0.1)",
          zIndex: 9999, maxHeight: "220px", overflowY: "auto",
        }}>
          {query && !CITIES.map(c => c.toLowerCase()).includes(query.toLowerCase()) && (
            <div
              onClick={() => handleSelect(query)}
              style={{
                padding: "10px 14px", cursor: "pointer", fontSize: "13px",
                color: "#6366f1", borderBottom: "1px solid #f3f4f6",
                display: "flex", alignItems: "center", gap: 6,
              }}
              onMouseEnter={(e) => e.currentTarget.style.background = "#f5f3ff"}
              onMouseLeave={(e) => e.currentTarget.style.background = "white"}
            >
              <Search style={{ width: 13, height: 13 }} />
              Use "{query}"
            </div>
          )}

          {filtered.length > 0 ? filtered.map((city) => (
            <div
              key={city}
              onClick={() => handleSelect(city)}
              style={{
                padding: "9px 14px", cursor: "pointer", fontSize: "13px",
                color: "#374151", display: "flex", alignItems: "center", gap: 8,
                background: city === value ? "#eef2ff" : "white",
              }}
              onMouseEnter={(e) => e.currentTarget.style.background = "#f9fafb"}
              onMouseLeave={(e) => e.currentTarget.style.background = city === value ? "#eef2ff" : "white"}
            >
              <MapPin style={{ width: 13, height: 13, color: "#9ca3af" }} />
              {city}
              {city === value && (
                <span style={{ marginLeft: "auto", color: "#6366f1", fontSize: 11 }}>✓</span>
              )}
            </div>
          )) : (
            <div style={{ padding: "12px 14px", color: "#9ca3af", fontSize: "13px" }}>
              No match — click "Use "{query}"" above
            </div>
          )}
        </div>
      )}

      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
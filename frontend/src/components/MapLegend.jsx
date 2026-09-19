const types = [
  { color: "#3b82f6", label: "Jobs" },
  { color: "#ef4444", label: "Hackathons" },
  { color: "#22c55e", label: "Events" },
  { color: "#f97316", label: "Workshops" },
  { color: "#a855f7", label: "Internships" },
  { color: "#6366f1", label: "Your Location" },
];

export default function MapLegend() {
  return (
    <div style={{
      display: "flex", flexWrap: "wrap", gap: "12px",
      padding: "10px 0", fontSize: "13px"
    }}>
      {types.map(({ color, label }) => (
        <span key={label} style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <span style={{
            background: color, width: "12px", height: "12px",
            borderRadius: "50%", display: "inline-block",
            border: "2px solid white", boxShadow: "0 0 4px rgba(0,0,0,0.3)"
          }} />
          {label}
        </span>
      ))}
    </div>
  );
}
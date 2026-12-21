import { useState, useEffect } from "react";
import axios from "axios";
import OpportunityCard from "./OpportunityCard";
import { getEntry, isFresh, fetchQuery, STALE_MS } from "../utils/queryCache";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

// The same keys the Dashboard uses, so a list loaded there is reused here. The location is
// rounded (about 1 km) so a tiny GPS difference does not count as a new place.
const PROFILE_KEY = "/auth/profile";
const recommendedKey = (loc) =>
  loc?.lat && loc?.lng
    ? `/opportunities/recommended?lat=${loc.lat.toFixed(2)}&lng=${loc.lng.toFixed(2)}&radius=1000`
    : "/opportunities/recommended";

export default function RecommendedSection({ userLocation }) {
  const [recommendations, setRecommendations] = useState(() => getEntry(recommendedKey(userLocation))?.data ?? []);
  const [profile, setProfile]                 = useState(() => getEntry(PROFILE_KEY)?.data ?? null);
  const [loading, setLoading]                 = useState(() => !getEntry(recommendedKey(userLocation)));

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) { setLoading(false); return; }

    const recKey = recommendedKey(userLocation);
    const recStored = getEntry(recKey);
    const profileStored = getEntry(PROFILE_KEY);
    if (recStored) { setRecommendations(recStored.data); setLoading(false); }
    if (profileStored) setProfile(profileStored.data);
    if (isFresh(recStored, STALE_MS) && isFresh(profileStored, STALE_MS)) return; // nothing to fetch

    let cancelled = false; // a newer request (for example after GPS) replaces this one

    const fetchData = async () => {
      try {
        const headers = { Authorization: `Bearer ${token}` };

        // Build params — add 1000km radius if we have GPS coords
        const params = {};
        if (userLocation?.lat && userLocation?.lng) {
          params.lat    = userLocation.lat;
          params.lng    = userLocation.lng;
          params.radius = 1000;
        }

        const [profileData, recData] = await Promise.all([
          isFresh(profileStored, STALE_MS)
            ? profileStored.data
            : fetchQuery(PROFILE_KEY, () => axios.get(`${API_URL}/api/auth/profile`, { headers }).then((res) => res.data)),
          isFresh(recStored, STALE_MS)
            ? recStored.data
            : fetchQuery(recKey, () => axios.get(`${API_URL}/api/opportunities/recommended`, { headers, params }).then((res) => res.data)),
        ]);

        if (cancelled) return;
        setProfile(profileData);
        setRecommendations(recData || []);
      } catch (err) {
        console.error("Recommendation error:", err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchData();
    return () => { cancelled = true; };
  }, [userLocation]); // re-fetch when GPS location becomes available

  // Don't show section if no profile interests/skills set AND no location
  const hasPreferences =
    profile?.interests?.length > 0 ||
    profile?.skills?.length > 0 ||
    profile?.preferredLocation ||
    userLocation;

  if (loading || !hasPreferences || recommendations.length === 0) return null;

  return (
    <div style={{ marginBottom: "32px" }}>
      {/* Section header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "14px" }}>
        <div>
          <h2 className="text-xl font-bold text-gray-900">
            ✨ Recommended for You
          </h2>
          <p style={{ fontSize: "13px", color: "#6b7280", marginTop: 2 }}>
            {profile?.preferredLocation
              ? `Prioritising opportunities in ${profile.preferredLocation}`
              : userLocation
              ? `Based on your interests & opportunities within 1000km of your location`
              : `Based on your interests and skills`}
          </p>
        </div>

        {/* Tags */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, justifyContent: "flex-end" }}>
          {profile?.interests?.slice(0, 3).map((i) => (
            <span key={i} style={{
              background: "#eef2ff", color: "#4338ca",
              padding: "2px 10px", borderRadius: "999px",
              fontSize: "11px", fontWeight: 600, textTransform: "capitalize",
            }}>{i}</span>
          ))}
          {profile?.skills?.slice(0, 2).map((s) => (
            <span key={s} style={{
              background: "#dcfce7", color: "#15803d",
              padding: "2px 10px", borderRadius: "999px",
              fontSize: "11px", fontWeight: 600,
            }}>{s}</span>
          ))}
          {userLocation && (
            <span style={{
              background: "#fef9c3", color: "#a16207",
              padding: "2px 10px", borderRadius: "999px",
              fontSize: "11px", fontWeight: 600,
            }}>📡 1000km radius</span>
          )}
        </div>
      </div>

      {/* Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {recommendations.slice(0, 6).map((opp) => (
          <OpportunityCard key={opp._id} opportunity={opp} />
        ))}
      </div>

      {/* Divider */}
      <div style={{ margin: "28px 0 8px 0", borderTop: "1px solid #e5e7eb" }} />
    </div>
  );
}
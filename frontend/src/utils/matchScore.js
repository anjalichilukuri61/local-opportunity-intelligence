// frontend/src/utils/matchScore.js
// Calculates match % between a user profile and an opportunity

export function calculateMatchScore(opportunity, profile) {
  if (!profile) return null;

  const { skills = [], interests = [], preferredLocation = "" } = profile;
  if (!skills.length && !interests.length && !preferredLocation) return null;

  const title       = (opportunity.title       || "").toLowerCase();
  const description = (opportunity.description || "").toLowerCase();
  const location    = (opportunity.location    || "").toLowerCase();
  const category    = (opportunity.category    || opportunity.type || "").toLowerCase();

  let score    = 0;
  let maxScore = 0;

  // ── Skills (50% weight) ───────────────────────────────────
  if (skills.length > 0) {
    maxScore += 50;
    const matched = skills.filter((skill) => {
      const s = skill.toLowerCase();
      return title.includes(s) || description.includes(s);
    });
    score += Math.round((matched.length / skills.length) * 50);
  }

  // ── Interests / Category (30% weight) ────────────────────
  if (interests.length > 0) {
    maxScore += 30;
    const categoryMap = {
      job:        ["job"],
      internship: ["internship"],
      hackathon:  ["event", "hackathon"],
      event:      ["event"],
      workshop:   ["training", "workshop"],
    };
    const userCategories = interests.flatMap((i) => categoryMap[i.toLowerCase()] || []);
    const matched = userCategories.some((c) => category.includes(c));
    if (matched) score += 30;
  }

  // ── Location (20% weight) ─────────────────────────────────
  if (preferredLocation) {
    maxScore += 20;
    const pref = preferredLocation.toLowerCase();
    if (
      location.includes(pref) ||
      pref.includes(location)  ||
      location.includes("remote") ||
      location.includes("online")
    ) {
      score += 20;
    }
  }

  if (maxScore === 0) return null;

  const percent = Math.min(100, Math.round((score / maxScore) * 100));
  return percent;
}

export function getScoreColor(score) {
  if (score >= 80) return { bg: "#dcfce7", text: "#15803d", label: "Great match" };
  if (score >= 60) return { bg: "#dbeafe", text: "#1d4ed8", label: "Good match"  };
  if (score >= 40) return { bg: "#fef9c3", text: "#a16207", label: "Fair match"  };
  return              { bg: "#fee2e2", text: "#dc2626", label: "Low match"   };
}
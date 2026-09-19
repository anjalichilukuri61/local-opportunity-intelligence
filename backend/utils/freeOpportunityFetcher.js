const axios = require("axios");
const Parser = require("rss-parser");
const parser = new Parser({ timeout: 10000, headers: { "User-Agent": "Mozilla/5.0" } });

// ── 1. Remotive (Remote Jobs) ─────────────────────────────────
async function fetchRemotive() {
  try {
    const res = await axios.get("https://remotive.com/api/remote-jobs", {
      params: { limit: 25 }, headers: { "User-Agent": "Mozilla/5.0" },
    });
    return (res.data?.jobs || []).map((j) => ({
      title: j.title || "Job", description: j.description || "",
      organization: j.company_name || "Unknown", category: "Job",
      location: j.candidate_required_location || "Remote",
      deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      sourceUrl: j.url, source: "remotive",
    }));
  } catch (e) { console.error("Remotive:", e.message); return []; }
}

// ── 2. RemoteOK (Remote Jobs) ─────────────────────────────────
async function fetchRemoteOK() {
  try {
    const res = await axios.get("https://remoteok.io/api", {
      headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" },
    });
    return (Array.isArray(res.data) ? res.data.filter(j => j.id && j.position) : [])
      .slice(0, 20).map((j) => ({
        title: j.position || "Job", description: (j.tags || []).join(", "),
        organization: j.company || "Unknown", category: "Job",
        location: j.location || "Remote",
        deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        sourceUrl: j.url || `https://remoteok.io/jobs/${j.id}`, source: "remoteok",
      }));
  } catch (e) { console.error("RemoteOK:", e.message); return []; }
}

// ── 3. Arbeitnow (Jobs) ───────────────────────────────────────
async function fetchArbeitnow() {
  try {
    const res = await axios.get("https://www.arbeitnow.com/api/job-board-api", {
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    return (res.data?.data || []).slice(0, 20).map((j) => ({
      title: j.title || "Job", description: j.description || "",
      organization: j.company_name || "Unknown", category: "Job",
      location: j.location || "Remote",
      deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      sourceUrl: j.url, source: "arbeitnow",
    }));
  } catch (e) { console.error("Arbeitnow:", e.message); return []; }
}

// ── 4. HackerNews Who Is Hiring ───────────────────────────────
async function fetchHackerNews() {
  try {
    const userRes = await axios.get("https://hacker-news.firebaseio.com/v0/user/whoishiring.json");
    const threadId = userRes.data?.submitted?.[0];
    if (!threadId) return [];
    const threadRes = await axios.get(`https://hacker-news.firebaseio.com/v0/item/${threadId}.json`);
    const ids = (threadRes.data?.kids || []).slice(0, 15);
    const jobs = await Promise.all(
      ids.map(id => axios.get(`https://hacker-news.firebaseio.com/v0/item/${id}.json`).then(r => r.data).catch(() => null))
    );
    return jobs.filter(j => j && j.text && !j.deleted).map(j => {
      const plain = j.text.replace(/<[^>]+>/g, " ").replace(/&#x2F;/g, "/").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
      const parts = plain.split("|").map(s => s.trim()).filter(Boolean);
      const title = parts.length >= 2 ? `${parts[0]} · ${parts[1]}` : plain.slice(0, 80);
      const urlMatch = j.text.match(/href="([^"]+)"/);
      const jobUrl = urlMatch ? urlMatch[1].replace(/&#x2F;/g, "/") : `https://news.ycombinator.com/item?id=${j.id}`;
      return {
        title, description: plain.slice(0, 300),
        organization: parts[0] || "HN", category: "Job",
        location: parts[2] || "Remote",
        deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        sourceUrl: jobUrl, source: "hackernews",
      };
    });
  } catch (e) { console.error("HackerNews:", e.message); return []; }
}

// ── 5. HackerEarth (Hackathons) ───────────────────────────────
async function fetchHackerEarth() {
  try {
    const res = await axios.get("https://www.hackerearth.com/chrome-extension/events/", {
      headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" },
    });
    return (res.data?.response || []).slice(0, 20).map((e) => ({
      title: e.title || "Hackathon", description: e.description || "Hackathon on HackerEarth",
      organization: "HackerEarth", category: "Event",
      location: e.location || "Online",
      deadline: e.end_utc_tz ? new Date(e.end_utc_tz) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      sourceUrl: e.url || "https://www.hackerearth.com/challenges/", source: "hackerearth",
    }));
  } catch (e) { console.error("HackerEarth:", e.message); return []; }
}

// ── 6. CTFtime (Security Competitions) ───────────────────────
async function fetchCTFtime() {
  try {
    const now = Math.floor(Date.now() / 1000);
    const later = now + 60 * 24 * 3600;
    const res = await axios.get("https://ctftime.org/api/v1/events/", {
      params: { limit: 15, start: now, finish: later },
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    return (res.data || []).map((e) => ({
      title: e.title || "CTF Competition",
      description: `${e.format || "CTF"} competition. ${e.onsite ? "On-site" : "Online"}.`,
      organization: e.organizers?.[0]?.name || "CTFtime", category: "Event",
      location: e.onsite ? (e.location || "Various") : "Online",
      deadline: e.finish ? new Date(e.finish * 1000) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      sourceUrl: e.url || e.ctftime_url, source: "ctftime",
    }));
  } catch (e) { console.error("CTFtime:", e.message); return []; }
}

// ── 7. Dev.to (Hackathons + Workshops) ───────────────────────
async function fetchDevTo() {
  try {
    const [r1, r2] = await Promise.all([
      axios.get("https://dev.to/api/articles", { params: { tag: "hackathon", per_page: 10 }, headers: { "User-Agent": "Mozilla/5.0" } }),
      axios.get("https://dev.to/api/articles", { params: { tag: "career", per_page: 10 }, headers: { "User-Agent": "Mozilla/5.0" } }),
    ]);
    const hackathons = (r1.data || []).map(a => ({
      title: a.title || "Hackathon", description: a.description || "",
      organization: a.organization?.name || a.user?.name || "Dev.to",
      category: "Event", location: "Online",
      deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      sourceUrl: a.url, source: "devto",
    }));
    const workshops = (r2.data || []).map(a => ({
      title: a.title || "Workshop", description: a.description || "",
      organization: a.organization?.name || a.user?.name || "Dev.to",
      category: "Training", location: "Online",
      deadline: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
      sourceUrl: a.url, source: "devto",
    }));
    return [...hackathons, ...workshops];
  } catch (e) { console.error("Dev.to:", e.message); return []; }
}

// ── 8. Internships — Jobicy (real internship API) ────────────
async function fetchJobicy() {
  try {
    const res = await axios.get("https://jobicy.com/api/v2/remote-jobs", {
      params: { count: 20, jobType: "internship" },
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    const jobs = res.data?.jobs || [];
    if (jobs.length > 0) {
      return jobs.map(j => ({
        title: j.jobTitle || "Internship",
        description: j.jobDescription || j.jobExcerpt || "",
        organization: j.companyName || "Unknown", category: "Internship",
        location: j.jobGeo || "Remote",
        deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        sourceUrl: j.url, source: "jobicy",
      }));
    }
    // fallback — all job types
    const res2 = await axios.get("https://jobicy.com/api/v2/remote-jobs", {
      params: { count: 20, jobLevel: "Junior" },
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    return (res2.data?.jobs || []).map(j => ({
      title: j.jobTitle || "Junior Job",
      description: j.jobDescription || j.jobExcerpt || "",
      organization: j.companyName || "Unknown", category: "Internship",
      location: j.jobGeo || "Remote",
      deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      sourceUrl: j.url, source: "jobicy",
    }));
  } catch (e) { console.error("Jobicy:", e.message); return []; }
}

// ── 9. Scholarships — Opportunity Desk RSS ───────────────────
async function fetchOpportunityDesk() {
  try {
    const feed = await parser.parseURL("https://opportunitydesk.org/feed/");
    return (feed.items || [])
      .filter(i => {
        const t = (i.title || "").toLowerCase();
        return t.includes("scholarship") || t.includes("fellowship") || t.includes("grant") || t.includes("fund");
      })
      .slice(0, 15)
      .map(item => ({
        title: item.title || "Scholarship",
        description: item.contentSnippet || "Scholarship opportunity",
        organization: "Opportunity Desk", category: "Scholarship",
        location: "International",
        deadline: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
        sourceUrl: item.link, source: "opportunitydesk",
      }));
  } catch (e) { console.error("OpportunityDesk:", e.message); return []; }
}

// ── 10. More Scholarships — Youth Opportunities RSS ──────────
async function fetchYouthOpportunities() {
  try {
    const feed = await parser.parseURL("https://youthop.com/feed");
    return (feed.items || []).slice(0, 15).map(item => ({
      title: item.title || "Opportunity",
      description: item.contentSnippet || "Youth opportunity",
      organization: "Youth Opportunities", category: "Scholarship",
      location: "International",
      deadline: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
      sourceUrl: item.link, source: "youthop",
    }));
  } catch (e) { console.error("YouthOp:", e.message); return []; }
}

// ── 11. Training — Coursera Free Courses RSS ─────────────────
async function fetchCourseraFree() {
  try {
    const feed = await parser.parseURL("https://blog.coursera.org/feed/");
    return (feed.items || [])
      .filter(i => {
        const t = (i.title || "").toLowerCase();
        return t.includes("free") || t.includes("course") || t.includes("learn") || t.includes("certificate");
      })
      .slice(0, 10)
      .map(item => ({
        title: item.title || "Free Course",
        description: item.contentSnippet || "Free course on Coursera",
        organization: "Coursera", category: "Training",
        location: "Online",
        deadline: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
        sourceUrl: item.link, source: "coursera",
      }));
  } catch (e) { console.error("Coursera:", e.message); return []; }
}

// ── 12. Training — Google Dev RSS ────────────────────────────
async function fetchGoogleDev() {
  try {
    const feed = await parser.parseURL("https://developers.googleblog.com/feeds/posts/default");
    return (feed.items || [])
      .filter(i => {
        const t = (i.title || "").toLowerCase();
        return t.includes("program") || t.includes("challenge") || t.includes("training") || t.includes("learn") || t.includes("workshop") || t.includes("event");
      })
      .slice(0, 10)
      .map(item => ({
        title: item.title || "Google Dev Event",
        description: item.contentSnippet || "Google developer event",
        organization: "Google Developers", category: "Training",
        location: "Online",
        deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        sourceUrl: item.link, source: "googledev",
      }));
  } catch (e) { console.error("GoogleDev:", e.message); return []; }
}

module.exports = {
  fetchRemotive, fetchRemoteOK, fetchArbeitnow, fetchHackerNews,
  fetchHackerEarth, fetchCTFtime, fetchDevTo,
  fetchJobicy, fetchOpportunityDesk, fetchYouthOpportunities,
  fetchCourseraFree, fetchGoogleDev,
};


// ── EXTRA: We Work Remotely (Internships RSS) ─────────────────
async function fetchWWRInternships() {
  try {
    const feed = await parser.parseURL("https://weworkremotely.com/remote-internships.rss");
    return (feed.items || []).slice(0, 20).map(item => {
      const parts = (item.title || "").split(" at ");
      return {
        title: item.title || "Internship",
        description: item.contentSnippet || "Remote internship opportunity",
        organization: parts[1]?.trim() || "Remote Company",
        category: "Internship",
        location: "Remote",
        deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        sourceUrl: item.link,
        source: "wwr_internships",
      };
    });
  } catch (e) { console.error("WWR Internships:", e.message); return []; }
}

// ── EXTRA: We Work Remotely (All Jobs RSS) ────────────────────
async function fetchWWRJobs() {
  try {
    const feed = await parser.parseURL("https://weworkremotely.com/categories/remote-jobs.rss");
    return (feed.items || []).slice(0, 20).map(item => {
      const parts = (item.title || "").split(" at ");
      return {
        title: item.title || "Remote Job",
        description: item.contentSnippet || "Remote job on We Work Remotely",
        organization: parts[1]?.trim() || "Remote Company",
        category: "Job",
        location: "Remote",
        deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        sourceUrl: item.link,
        source: "wwr_jobs",
      };
    });
  } catch (e) { console.error("WWR Jobs:", e.message); return []; }
}

// ── EXTRA: Scholarships via Opportunity Desk category ─────────
async function fetchMoreScholarships() {
  try {
    const feed = await parser.parseURL("https://opportunitydesk.org/category/scholarships/feed/");
    return (feed.items || []).slice(0, 15).map(item => ({
      title: item.title || "Scholarship",
      description: item.contentSnippet || "Scholarship opportunity",
      organization: "Opportunity Desk",
      category: "Scholarship",
      location: "International",
      deadline: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
      sourceUrl: item.link,
      source: "opportunitydesk_scholarships",
    }));
  } catch (e) { console.error("More Scholarships:", e.message); return []; }
}

// ── EXTRA: Fellowship & Grants RSS ───────────────────────────
async function fetchFellowships() {
  try {
    const feed = await parser.parseURL("https://opportunitydesk.org/category/fellowships/feed/");
    return (feed.items || []).slice(0, 10).map(item => ({
      title: item.title || "Fellowship",
      description: item.contentSnippet || "Fellowship opportunity",
      organization: "Opportunity Desk",
      category: "Scholarship",
      location: "International",
      deadline: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
      sourceUrl: item.link,
      source: "fellowships",
    }));
  } catch (e) { console.error("Fellowships:", e.message); return []; }
}

// ── EXTRA: Tech Workshops — Eventbrite India (no auth) ────────
async function fetchTechWorkshops() {
  try {
    // Use TheProtocol.it jobs API (free, no auth)
    const res = await axios.get("https://theprotocol.it/api/offers", {
      params: { limit: 15, typeOfWork: "remote" },
      headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" },
    });
    return (res.data?.data || []).map(j => ({
      title: j.title || "Tech Job",
      description: j.description || "Tech opportunity",
      organization: j.employer?.name || "Unknown",
      category: "Job",
      location: "Remote",
      deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      sourceUrl: j.offerUrls?.canonical,
      source: "theprotocol",
    }));
  } catch (e) {
    // fallback: Remotive workshops tag
    try {
      const res2 = await axios.get("https://remotive.com/api/remote-jobs", {
        params: { category: "all-others", limit: 15 },
        headers: { "User-Agent": "Mozilla/5.0" },
      });
      return (res2.data?.jobs || []).map(j => ({
        title: j.title || "Workshop",
        description: j.description || "",
        organization: j.company_name || "Unknown",
        category: "Training",
        location: "Online",
        deadline: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
        sourceUrl: j.url,
        source: "remotive_training",
      }));
    } catch { return []; }
  }
}

module.exports = {
  fetchRemotive, fetchRemoteOK, fetchArbeitnow, fetchHackerNews,
  fetchHackerEarth, fetchCTFtime, fetchDevTo,
  fetchJobicy, fetchOpportunityDesk, fetchYouthOpportunities,
  fetchCourseraFree, fetchGoogleDev,
  // extras
  fetchWWRInternships, fetchWWRJobs,
  fetchMoreScholarships, fetchFellowships, fetchTechWorkshops,
};
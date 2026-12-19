// Normalises a job link so the same posting shared twice can be recognised.
const TRACKING = /^(utm_.*|fbclid|gclid|mc_cid|mc_eid|igshid|si|ref|refid|trk|trackingid)$/i;

const parseHttpUrl = (value) => {
  try {
    const url = new URL(String(value).trim());
    return ["http:", "https:"].includes(url.protocol) ? url : null;
  } catch {
    return null;
  }
};

const urlKey = (value) => {
  const url = parseHttpUrl(value);
  if (!url) return undefined;
  const params = [...url.searchParams]
    .filter(([name]) => !TRACKING.test(name))
    .sort(([a], [b]) => a.localeCompare(b));
  const query = new URLSearchParams(params).toString();
  const host = url.host.toLowerCase().replace(/^www\./, "");
  return host + url.pathname.replace(/\/+$/, "") + (query ? `?${query}` : "");
};

module.exports = { urlKey, parseHttpUrl };

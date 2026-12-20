// Job link extraction tests. Needs MongoDB on this computer and makes no internet requests.
// Uses its own temporary local database, which is deleted afterwards. Never reads .env.
const test = require("node:test");
const assert = require("node:assert");
const http = require("node:http");
const dns = require("node:dns");
const zlib = require("node:zlib");
const { PassThrough } = require("node:stream");
const express = require("express");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-only-secret";
const DB = `mongodb://127.0.0.1:27017/oi_extraction_test_${process.pid}`;

const safeFetch = require("../utils/safeFetch");
const { extractJob, extractMessage, toDate } = require("../utils/extractJob");
const User = require("../models/User");
const Opportunity = require("../models/opportunity");
const Admin = require("../models/Admin");
const { signAdminToken } = require("../utils/adminToken");

const NEXT_MONTH = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
const posting = (extra = {}) => `<html><head><title>Careers</title>
<script type="application/ld+json">{ broken</script>
<script type="application/ld+json">${JSON.stringify({ "@graph": [{
  "@type": "JobPosting", title: "Backend Intern",
  hiringOrganization: { name: "Globex" }, description: "<p>Write APIs.</p><ul><li>Node</li></ul>",
  skills: ["Node", "MongoDB"], employmentType: "INTERN", validThrough: `${NEXT_MONTH}T23:59:00Z`,
  jobLocation: { address: { addressLocality: "Hyderabad", addressRegion: "Telangana", addressCountry: "IN" } },
  baseSalary: { currency: "INR", value: { minValue: 10000, maxValue: 15000, unitText: "MONTH" } },
  experienceRequirements: { monthsOfExperience: 6 }, educationRequirements: { credentialCategory: "B.Tech" },
  ...extra,
}] })}</script></head><body><a href="/apply/42">Apply now</a></body></html>`;

// ── Extraction rules ──

test("reads a JobPosting block", () => {
  const { fields, warnings } = extractJob(posting(), "https://globex.test/jobs/42");
  assert.deepStrictEqual(fields, {
    title: "Backend Intern", organization: "Globex", description: "Write APIs.\nNode",
    skills: "Node, MongoDB", location: "Hyderabad, Telangana, IN", jobType: "Internship",
    stipend: "INR 10000 - 15000 per month", experience: "6 months", eligibility: "B.Tech",
    deadline: NEXT_MONTH, applyUrl: "https://globex.test/apply/42", category: "Internship",
  });
  assert.deepStrictEqual(warnings, []);
});

test("leaves unknown details empty on an ordinary page", () => {
  const { fields, warnings } = extractJob(
    `<head><meta property="og:title" content="We are hiring"><meta property="og:site_name" content="SomeBoard"></head>
     <body><p>Company: Initech</p><p>Location - Pune</p><p>Last date: 05/06/2027</p></body>`, "https://initech.test/x");
  assert.strictEqual(fields.title, "We are hiring");
  assert.strictEqual(fields.organization, "Initech");
  assert.strictEqual(fields.location, "Pune");
  for (const name of ["deadline", "stipend", "skills", "workMode", "jobType", "category"]) {
    assert.ok(!fields[name], `${name} should not be guessed`);
  }
  assert.match(warnings[0], /no structured job information/);
});

test("reads a forwarded message and only unambiguous dates", () => {
  const fields = extractMessage(`🚀 *Role:* Data Analyst
*Company:* Umbrella
📍 Location: Remote
Stipend: ₹20,000
Last date: 25 December 2026
Apply link: https://umbrella.test/apply`);
  assert.deepStrictEqual(
    [fields.title, fields.organization, fields.workMode, fields.stipend, fields.deadline, fields.applyUrl],
    ["Data Analyst", "Umbrella", "Remote", "₹20,000", "2026-12-25", "https://umbrella.test/apply"]);
  assert.strictEqual(toDate("Dec 5, 2026"), "2026-12-05");
  assert.strictEqual(toDate("05/06/2027"), "");
  assert.strictEqual(toDate("soon"), "");
});

test("warns about closed or expired postings", () => {
  const closed = extractJob(posting({ validThrough: "2020-01-01" }).replace("Apply now", "Applications are closed"), "https://g.test/1");
  assert.ok(closed.warnings.some((w) => /already passed/.test(w)));
  assert.ok(closed.warnings.some((w) => /closed/.test(w)));
});

// ── Protection against reaching private addresses ──

test("refuses unsafe links and addresses", () => {
  for (const link of [
    "ftp://example.com/a", "javascript:alert(1)", "file:///etc/passwd", "not a link",
    "http://localhost/", "http://app.localhost/", "http://intranet/", "http://db.internal/",
    "http://127.0.0.1/", "http://127.1/", "http://2130706433/", "http://0x7f000001/", "http://0.0.0.0/",
    "http://10.0.0.5/", "http://172.20.1.1/", "http://192.168.1.1/", "http://169.254.169.254/latest",
    "http://[::1]/", "http://[::ffff:127.0.0.1]/", "http://[fd00::1]/", "http://[fe80::1]/",
    "http://user:pass@example.com/", "http://example.com:5000/",
  ]) assert.strictEqual(safeFetch.publicUrl(link), null, link);
  for (const link of ["https://example.com/jobs?id=1", "http://93.184.216.34/", "https://[2606:4700::1111]/"]) {
    assert.ok(safeFetch.publicUrl(link), link);
  }
});

// Stands in for the network, so no request leaves the computer
const fakeWeb = (t, pages) => {
  t.mock.method(http, "get", (url, options, callback) => {
    const [status, headers, body] = pages[url.href] || [404, {}, ""];
    const res = new PassThrough();
    Object.assign(res, { statusCode: status, headers });
    process.nextTick(() => { callback(res); res.end(body); });
    return { on() {} };
  });
};
const html = { "content-type": "text/html" };
const code = (promise) => promise.then(() => "ok", (error) => error.code);

test("checks every redirect, and reports broken, blocked and oversized pages", async (t) => {
  fakeWeb(t, {
    "http://a.example/to-private": [302, { location: "http://169.254.169.254/" }, ""],
    "http://a.example/loop": [302, { location: "/loop" }, ""],
    "http://a.example/moved": [301, { location: "/job" }, ""],
    "http://a.example/job": [200, { ...html, "content-encoding": "gzip" }, zlib.gzipSync("<h1>Job</h1>")],
    "http://a.example/huge": [200, html, "x".repeat(3 * 1024 * 1024)],
    "http://a.example/pdf": [200, { "content-type": "application/pdf" }, "%PDF"],
    "http://a.example/forbidden": [403, {}, ""],
  });
  const get = (path) => safeFetch.fetchPage(`http://a.example/${path}`);
  assert.strictEqual(await code(get("to-private")), "unsafe");
  assert.strictEqual(await code(get("loop")), "unreachable");
  assert.strictEqual(await code(get("gone")), "broken");
  assert.strictEqual(await code(get("forbidden")), "blocked");
  assert.strictEqual(await code(get("pdf")), "unsupported");
  assert.deepStrictEqual(await get("moved"), { html: "<h1>Job</h1>", finalUrl: "http://a.example/job" });
  assert.strictEqual((await get("huge")).html.length, 2 * 1024 * 1024);
});

test("refuses a public name that resolves to a private address", async (t) => {
  t.mock.method(dns, "lookup", (host, options, callback) => callback(null, [{ address: "127.0.0.1", family: 4 }]));
  assert.strictEqual(await code(safeFetch.fetchPage("http://rebind.example/")), "unsafe");
});

// ── The whole workflow through the API ──

let server, base, user, other, admin;
const api = async (method, path, who, body) => {
  const token = who instanceof Admin ? signAdminToken(who) : who && jwt.sign({ id: who._id }, process.env.JWT_SECRET);
  const res = await new Promise((resolve, reject) => {
    const req = http.request(base + path, {
      method,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    }, resolve);
    req.on("error", reject);
    req.end(body ? JSON.stringify(body) : undefined);
  });
  let text = "";
  for await (const chunk of res) text += chunk;
  return { status: res.statusCode, body: JSON.parse(text) };
};

test.before(async () => {
  await mongoose.connect(DB, { serverSelectionTimeoutMS: 5000 });
  await mongoose.connection.db.dropDatabase();
  [user, other] = await User.create(["a", "b"].map((n) => ({ name: n, email: `${n}@test.local`, password: "x" })));
  admin = await Admin.create({ name: "admin", email: "admin@test.local", password: "x" });
  const app = express();
  app.use(express.json());
  app.use("/api/opportunities", require("../routes/opportunityRoutes"));
  app.use("/api/admin", require("../routes/adminRoutes"));
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  server?.close();
  if (mongoose.connection.readyState === 1) await mongoose.connection.db.dropDatabase();
  await mongoose.disconnect();
});

const preview = (url, who = user) => api("POST", "/api/opportunities/preview", who, { url });
const serve = (t, page) => t.mock.method(safeFetch, "fetchPage", async (url) => {
  if (page instanceof Error) throw page;
  return { html: page, finalUrl: url };
});
const LINK = "https://globex.test/jobs/42";

test("preview needs a signed-in user and a supported link, and saves nothing", async (t) => {
  serve(t, posting());
  assert.strictEqual((await preview(LINK, null)).status, 401);
  for (const bad of ["", "hello", "http://localhost:5000/api", "http://192.168.0.1/job"]) {
    assert.strictEqual((await preview(bad)).status, 400, bad);
  }
  const ok = await preview(`See this opening: ${LINK}.`);
  assert.strictEqual(ok.status, 200);
  assert.strictEqual(ok.body.fields.sourceUrl, LINK);
  assert.strictEqual(ok.body.fields.organization, "Globex");
  assert.ok(ok.body.missing.includes("workMode"));
  assert.strictEqual(await Opportunity.countDocuments(), 0);
});

test("a page that cannot be read still opens a form to fill by hand", async (t) => {
  serve(t, new safeFetch.FetchError("blocked", "The website did not allow the page to be read."));
  const res = await preview("Company: Initech\nRole: Tester\nhttps://blocked.test/job", other);
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.body.linkStatus, "blocked");
  assert.deepStrictEqual(res.body.fields, { organization: "Initech", title: "Tester", sourceUrl: "https://blocked.test/job" });
});

test("extract, edit, post, verify, approve and reject", async (t) => {
  serve(t, posting());
  const { fields } = (await preview(LINK)).body;
  const edited = { ...fields, location: "Bengaluru", workMode: "Hybrid", status: "APPROVED", extraction: { linkStatus: "forged" } };
  const posted = await api("POST", "/api/opportunities/submit", user, edited);
  assert.strictEqual(posted.status, 201);
  assert.strictEqual(posted.body.status, "PENDING");
  assert.match(posted.body.message, /waiting for admin approval/);
  const id = posted.body._id;
  const publicList = async () => (await api("GET", "/api/opportunities")).body.opportunities;
  assert.strictEqual((await publicList()).length, 0, "hidden while pending");
  assert.strictEqual((await api("GET", "/api/opportunities/my-submissions", user)).body[0].status, "PENDING");

  const [row] = (await api("GET", "/api/admin/opportunities?view=pending", admin)).body.opportunities;
  assert.strictEqual(row.location, "Bengaluru");
  assert.strictEqual(row.workMode, "Hybrid");
  assert.strictEqual(row.extraction.fields.location, "Hyderabad, Telangana, IN");
  assert.strictEqual(row.extraction.linkStatus, "ok");

  assert.strictEqual((await api("GET", `/api/admin/opportunities/${id}/verify`, user)).status, 401);
  const check = (await api("GET", `/api/admin/opportunities/${id}/verify`, admin)).body;
  assert.strictEqual(check.source.status, "ok");
  assert.strictEqual(check.apply.status, "ok");
  assert.deepStrictEqual(check.duplicates, []);

  assert.strictEqual((await api("PATCH", `/api/admin/opportunities/${id}/approve`, user)).status, 401);
  assert.strictEqual((await api("PATCH", `/api/admin/opportunities/${id}/approve`, admin)).status, 200);
  const [shown] = await publicList();
  assert.strictEqual(shown.applyUrl, "https://globex.test/apply/42");
  assert.ok(!("extraction" in shown));

  // The same job again: a different link, but the same title and company
  const again = (await preview("https://other.test/reposted", other)).body;
  assert.strictEqual(again.duplicates[0].sameLink, false);
  const second = await api("POST", "/api/opportunities/submit", other, again.fields);
  assert.strictEqual(second.body.status, "PENDING");
  const similar = (await api("GET", `/api/admin/opportunities/${second.body._id}/verify`, admin)).body.duplicates;
  assert.strictEqual(String(similar[0]._id), id);
  await api("PATCH", `/api/admin/opportunities/${second.body._id}/reject`, admin, { reason: "Already listed" });
  assert.strictEqual((await publicList()).length, 1);
  const mine = (await api("GET", "/api/opportunities/my-submissions", other)).body[0];
  assert.deepStrictEqual([mine.status, mine.rejectionReason], ["REJECTED", "Already listed"]);
});

test("the server validates the new fields itself", async () => {
  for (const bad of [{ workMode: "Moon" }, { jobType: "x" }, { applyUrl: "http://127.0.0.1/a" }, { applyUrl: "javascript:1" }]) {
    const res = await api("POST", "/api/opportunities/submit", user, { sourceUrl: "https://v.test/1", ...bad });
    assert.strictEqual(res.status, 400, JSON.stringify(bad));
  }
});

test("too many previews in a minute are refused", async (t) => {
  serve(t, posting());
  const [busy] = await User.create([{ name: "c", email: "c@test.local", password: "x" }]);
  for (let i = 0; i < 10; i += 1) assert.strictEqual((await preview(LINK, busy)).status, 200);
  assert.strictEqual((await preview(LINK, busy)).status, 429);
});

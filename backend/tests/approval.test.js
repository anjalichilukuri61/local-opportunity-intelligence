// Approval workflow tests. Run with: npm test  (needs MongoDB on this computer)
// Uses its own temporary local database, which is deleted afterwards. Never reads .env.
const test = require("node:test");
const assert = require("node:assert");
const express = require("express");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-only-secret";
const DB = `mongodb://127.0.0.1:27017/oi_approval_test_${process.pid}`;

const User = require("../models/User");
const Opportunity = require("../models/opportunity");
const Application = require("../models/application");
const Admin = require("../models/Admin");
const { signAdminToken } = require("../utils/adminToken");
const { hashPassword } = require("../utils/adminCredentials");
const migrateStatus = require("../utils/migrateStatus");
const saveOpportunities = require("../utils/saveOpportunities");

let server, base, user, other, admin, admin2, twin;
const PASSWORD = "correct-horse-battery";
const DAY = 864e5;
const inDays = (n) => new Date(Date.now() + n * DAY).toISOString();

const userToken = (u) => jwt.sign({ id: u._id }, process.env.JWT_SECRET);
const tokenFor = (who) =>
  typeof who === "string" ? who : who instanceof Admin ? signAdminToken(who) : userToken(who);

const api = async (method, path, who, body) => {
  const res = await fetch(base + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(who ? { Authorization: `Bearer ${tokenFor(who)}` } : {}),
    },
    body: body && method !== "GET" ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json() };
};

// Every place in the main application that lists opportunities
const publicIds = async () => {
  const paths = [
    "/api/opportunities?limit=100", "/api/opportunities?keyword=Acme&limit=100",
    "/api/opportunities/search?keyword=Acme&limit=100", "/api/opportunities/location/Pune?limit=100",
    "/api/opportunities/type/Job?limit=100", "/api/opportunities/trending",
    "/api/opportunities/closing-soon", "/api/opportunities/recommended", "/api/dashboard",
  ];
  const ids = new Set();
  for (const p of paths) {
    const { body } = await api("GET", p, user);
    const list = Array.isArray(body) ? body : body.opportunities || body.latestOpportunities;
    list.forEach((o) => ids.add(o._id));
  }
  return ids;
};

const details = (extra = {}) => ({
  title: "Acme Developer", organization: "Acme", location: "Pune", category: "Job",
  description: "Build things", deadline: inDays(3), ...extra,
});

test.before(async () => {
  await mongoose.connect(DB, { serverSelectionTimeoutMS: 5000 });
  await mongoose.connection.db.dropDatabase();
  await Opportunity.init();
  await Admin.init();
  // "twin" is the normal account of the person who is also admin@test.local
  [user, other, twin] = await User.create(
    [["user", "user"], ["other", "other"], ["twin", "admin"]].map(([name, mail]) => ({
      name, email: `${mail}@test.local`, password: "x", preferredLocation: "Pune",
    }))
  );
  const password = await hashPassword(PASSWORD);
  [admin, admin2] = await Admin.create(
    ["admin", "admin2"].map((n) => ({ name: n, email: `${n}@test.local`, password }))
  );

  const app = express();
  app.use(express.json());
  for (const [path, file] of [["opportunities", "opportunity"], ["admin", "admin"], ["applications", "application"],
    ["bookmarks", "bookmark"], ["dashboard", "dashboard"], ["auth", "auth"]]) {
    app.use(`/api/${path}`, require(`../routes/${file}Routes`));
  }
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  server?.close();
  if (mongoose.connection.readyState === 1) await mongoose.connection.db.dropDatabase();
  await mongoose.disconnect();
});

test("existing records stay visible after migration", async () => {
  // Inserted directly, the way records looked before this feature
  const { insertedId } = await Opportunity.collection.insertOne({
    ...details({ title: "Acme Legacy" }), deadline: new Date(inDays(2)),
    coordinates: { type: "Point", coordinates: [0, 0] },
    sourceUrl: "https://acme.test/legacy", createdAt: new Date(), updatedAt: new Date(),
  });
  assert.ok((await publicIds()).has(String(insertedId)), "visible even before migration");
  await migrateStatus();
  await migrateStatus();
  const doc = await Opportunity.collection.findOne({ _id: insertedId });
  assert.strictEqual(doc.status, "APPROVED");
  assert.strictEqual(doc.urlKey, "acme.test/legacy");
  assert.ok((await publicIds()).has(String(insertedId)));
});

test("a submission is PENDING and hidden everywhere, whatever the request claims", async () => {
  const res = await api("POST", "/api/opportunities/submit", user, {
    ...details(), sourceUrl: "https://acme.test/job/1", status: "APPROVED", reviewedBy: user._id,
  });
  assert.strictEqual(res.status, 201);
  assert.strictEqual(res.body.status, "PENDING");
  const id = res.body._id;
  assert.ok(!(await publicIds()).has(id));
  assert.strictEqual((await api("POST", `/api/bookmarks/${id}`, user)).status, 404);
  assert.strictEqual((await api("POST", `/api/applications/apply/${id}`, user)).status, 404);
});

test("bad or repeated submissions are refused", async () => {
  for (const sourceUrl of [undefined, "javascript:alert(1)", "not a link"]) {
    assert.strictEqual((await api("POST", "/api/opportunities/submit", user, { sourceUrl })).status, 400);
  }
  assert.strictEqual((await api("POST", "/api/opportunities/submit", null, { sourceUrl: "https://a.test" })).status, 401);
  assert.strictEqual((await api("POST", "/api/opportunities/submit", user, { sourceUrl: "https://acme.test/job/1" })).status, 409);
});

test("user accounts and user tokens cannot use admin APIs", async () => {
  const id = (await Opportunity.findOne({ status: "PENDING" }))._id;
  const calls = [
    ["GET", "/api/admin/stats"], ["GET", "/api/admin/opportunities"], ["GET", "/api/admin/users"],
    ["GET", `/api/admin/opportunities/${id}/applications`], ["PUT", `/api/admin/opportunities/${id}`],
    ["PATCH", `/api/admin/opportunities/${id}/approve`], ["PATCH", `/api/admin/opportunities/${id}/reject`],
    ["PATCH", `/api/admin/opportunities/${id}/duplicate`], ["DELETE", `/api/admin/opportunities/${id}`],
    ["POST", "/api/opportunities"], ["DELETE", `/api/opportunities/${id}`],
  ];
  for (const [method, path] of calls) {
    assert.strictEqual((await api(method, path, user, {})).status, 401, `user ${method} ${path}`);
    assert.strictEqual((await api(method, path, null, {})).status, 401, `guest ${method} ${path}`);
  }
  // Even the old "admin" role on a user account gives no access
  await User.updateOne({ _id: other._id }, { role: "admin" });
  assert.strictEqual((await api("GET", "/api/admin/stats", other)).status, 401);
  // A forged token signed like a user token but shaped like an admin one
  const forged = jwt.sign({ id: String(admin._id), v: 0 }, process.env.JWT_SECRET, { audience: "admin" });
  assert.strictEqual((await api("GET", "/api/admin/stats", forged)).status, 401);
  // And an admin session is not a user session
  assert.strictEqual((await api("GET", "/api/auth/profile", admin)).status, 401);
});

test("approval publishes it, records the admin, and feeds Trending and Closing Soon", async () => {
  const doc = await Opportunity.findOne({ status: "PENDING" });
  const res = await api("PATCH", `/api/admin/opportunities/${doc._id}/approve`, admin);
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.body.status, "APPROVED");
  assert.strictEqual(res.body.reviewedBy.email, admin.email);
  assert.ok(res.body.reviewedAt);
  assert.ok((await publicIds()).has(String(doc._id)));
  assert.strictEqual((await api("POST", `/api/applications/apply/${doc._id}`, user)).status, 201);
  assert.ok((await api("GET", "/api/opportunities/trending")).body.some((o) => o._id === String(doc._id)));
  assert.ok((await api("GET", "/api/opportunities/closing-soon")).body.some((o) => o._id === String(doc._id)));
  const listed = (await api("GET", "/api/opportunities?limit=100")).body.opportunities[0];
  for (const secret of ["submittedBy", "reviewedBy", "rejectionReason"]) assert.ok(!(secret in listed));
});

test("incomplete or expired submissions must be fixed before approval", async () => {
  const { body } = await api("POST", "/api/opportunities/submit", user, { sourceUrl: "https://acme.test/job/2" });
  const url = `/api/admin/opportunities/${body._id}`;
  assert.strictEqual((await api("PATCH", `${url}/approve`, admin)).status, 400);
  await api("PUT", url, admin, details({ deadline: inDays(-2), status: "APPROVED" }));
  assert.strictEqual((await Opportunity.findById(body._id)).status, "PENDING", "editing cannot change status");
  assert.strictEqual((await api("PATCH", `${url}/approve`, admin)).status, 400);
  assert.strictEqual((await api("PUT", url, admin, { deadline: inDays(5), skills: "React, Node" })).status, 200);
  assert.strictEqual((await api("PATCH", `${url}/approve`, admin)).status, 200);
});

test("company, link, category and location are each needed for approval", async () => {
  for (const field of ["organization", "sourceUrl", "category", "location"]) {
    const data = { ...details(), sourceUrl: `https://acme.test/need/${field}`, status: "PENDING" };
    data.title = `Needs ${field}`;
    delete data[field];
    const { _id } = await Opportunity.create(data);
    const res = await api("PATCH", `/api/admin/opportunities/${_id}/approve`, admin);
    assert.strictEqual(res.status, 400, field);
    await Opportunity.deleteOne({ _id });
  }
});

test("an admin cannot approve what their own user account sent in; another admin can", async () => {
  const { body } = await api("POST", "/api/opportunities/submit", twin, { ...details(), sourceUrl: "https://acme.test/job/3" });
  const url = `/api/admin/opportunities/${body._id}/approve`;
  assert.strictEqual((await api("PATCH", url, admin)).status, 403);
  assert.strictEqual((await api("PATCH", url, admin2)).status, 200);
});

test("rejection needs a reason and removes it from the main application", async () => {
  const { body } = await api("POST", "/api/opportunities/submit", user, { ...details(), sourceUrl: "https://acme.test/job/4" });
  const url = `/api/admin/opportunities/${body._id}/reject`;
  assert.strictEqual((await api("PATCH", url, admin, {})).status, 400);
  assert.strictEqual((await api("PATCH", url, admin, { reason: "Looks fake" })).status, 200);
  assert.ok(!(await publicIds()).has(body._id));
  const mine = (await api("GET", "/api/opportunities/my-submissions", user)).body;
  assert.strictEqual(mine.find((o) => o._id === body._id).rejectionReason, "Looks fake");

  // Taking down something already approved, which a user had saved and applied to
  const live = await Application.findOne({ user: user._id });
  await api("POST", `/api/bookmarks/${live.opportunity}`, user);
  await api("PATCH", `/api/admin/opportunities/${live.opportunity}/reject`, admin, { reason: "Removed" });
  assert.ok(!(await publicIds()).has(String(live.opportunity)));
  assert.deepStrictEqual((await api("GET", "/api/bookmarks", user)).body, []);
  assert.deepStrictEqual((await api("GET", "/api/applications/my-applications", user)).body, []);
});

test("duplicates are never published", async () => {
  const first = await api("POST", "/api/opportunities/submit", user, { ...details(), sourceUrl: "https://acme.test/job/5" });
  const same = await api("POST", "/api/opportunities/submit", other, { sourceUrl: "https://www.acme.test/job/5/?utm_source=whatsapp" });
  assert.strictEqual(same.body.status, "DUPLICATE");
  assert.ok(!(await publicIds()).has(same.body._id));

  await api("PATCH", `/api/admin/opportunities/${first.body._id}/approve`, admin);
  // Even if moved by hand, the same link cannot be published twice
  await api("PUT", `/api/admin/opportunities/${same.body._id}`, admin, details());
  assert.strictEqual((await api("PATCH", `/api/admin/opportunities/${same.body._id}/approve`, admin)).status, 409);
  assert.strictEqual((await api("PATCH", `/api/admin/opportunities/${same.body._id}/duplicate`, admin, { duplicateOf: first.body._id })).status, 200);
});

test("the daily fetcher publishes new imports but never restores a rejected one", async () => {
  const post = { ...details({ title: "Acme Imported" }), deadline: new Date(inDays(4)), sourceUrl: "https://jobs.test/9", source: "remotive" };
  await saveOpportunities([post]);
  const saved = await Opportunity.findOne({ sourceUrl: post.sourceUrl });
  assert.strictEqual(saved.status, "APPROVED");
  assert.strictEqual((await api("DELETE", `/api/admin/opportunities/${saved._id}`, admin)).status, 400);
  await api("PATCH", `/api/admin/opportunities/${saved._id}/reject`, admin, { reason: "Spam" });
  await saveOpportunities([post]);
  assert.strictEqual(await Opportunity.countDocuments({ sourceUrl: post.sourceUrl }), 1);
  assert.strictEqual((await Opportunity.findById(saved._id)).status, "REJECTED");
});

test("admin totals, lists, direct add and delete", async () => {
  const added = await api("POST", "/api/opportunities", admin, details({ title: "Acme Direct" }));
  assert.strictEqual(added.status, 201);
  assert.ok((await publicIds()).has(added.body._id));
  const stats = (await api("GET", "/api/admin/stats", admin)).body;
  assert.strictEqual(stats.total, await Opportunity.countDocuments());
  assert.strictEqual(stats.total, stats.pending + stats.approved + stats.rejected + stats.duplicates);
  const found = (await api("GET", "/api/admin/opportunities?view=approved&search=Direct", admin)).body;
  assert.strictEqual(found.total, 1);
  assert.strictEqual((await api("DELETE", `/api/admin/opportunities/${added.body._id}`, admin)).status, 200);
});

const login = (email, password) => api("POST", "/api/admin/login", null, { email, password });

test("admin login accepts only admin accounts", async () => {
  await User.updateOne({ _id: user._id }, { password: await hashPassword(PASSWORD) });
  assert.strictEqual((await login(user.email, PASSWORD)).status, 401, "a normal user is refused");
  assert.strictEqual((await login("nobody@test.local", PASSWORD)).status, 401);
  assert.strictEqual((await login(admin.email, "wrong-password-here")).status, 401);
  assert.strictEqual((await login({ $ne: null }, PASSWORD)).status, 400);
  const ok = await login("ADMIN@test.local", PASSWORD);
  assert.strictEqual(ok.status, 200);
  assert.ok(!("password" in ok.body.admin));
  assert.strictEqual((await api("GET", "/api/admin/me", ok.body.token)).body.email, admin.email);
});

test("admins are created only by admins, with hashed passwords, and never by sign-up", async () => {
  const details = { name: "New", email: "new@test.local", password: "another-long-password" };
  for (const who of [null, user]) assert.strictEqual((await api("POST", "/api/admin/admins", who, details)).status, 401);
  assert.strictEqual((await api("POST", "/api/admin/register", null, details)).status, 401);

  await api("POST", "/api/auth/register", null, { ...details, email: "signup@test.local", role: "admin" });
  assert.strictEqual(await Admin.countDocuments(), 2);
  assert.strictEqual((await login("signup@test.local", details.password)).status, 401);

  assert.strictEqual((await api("POST", "/api/admin/admins", admin, { ...details, password: "short" })).status, 400);
  const made = await api("POST", "/api/admin/admins", admin, details);
  assert.strictEqual(made.status, 201);
  const stored = await Admin.findById(made.body._id).select("+password");
  assert.notStrictEqual(stored.password, details.password);
  assert.match(stored.password, /^\$2[aby]\$12\$/);
  assert.strictEqual((await api("POST", "/api/admin/admins", admin, details)).status, 409);
});

test("disabling, password change and logout end sessions", async () => {
  const newLogin = () => login("new@test.local", "another-long-password");
  const { token, admin: account } = (await newLogin()).body;
  const url = `/api/admin/admins/${account._id}`;
  assert.strictEqual((await api("PATCH", `/api/admin/admins/${admin._id}`, admin, { active: false })).status, 400);
  await api("PATCH", url, admin, { active: false });
  assert.strictEqual((await api("GET", "/api/admin/me", token)).status, 401);
  assert.strictEqual((await newLogin()).status, 401);
  await api("PATCH", url, admin, { active: true });

  const first = (await newLogin()).body.token;
  const changed = await api("PUT", "/api/admin/password", first, {
    currentPassword: "another-long-password", newPassword: "yet-another-long-password",
  });
  assert.strictEqual(changed.status, 200);
  assert.strictEqual((await api("GET", "/api/admin/me", first)).status, 401);
  assert.strictEqual((await api("POST", "/api/admin/logout", changed.body.token)).status, 200);
  assert.strictEqual((await api("GET", "/api/admin/me", changed.body.token)).status, 401);
});

test("repeated wrong passwords are blocked", async () => {
  for (let i = 0; i < 5; i += 1) await login(admin2.email, "wrong-password-here");
  assert.strictEqual((await login(admin2.email, PASSWORD)).status, 429);
});

test("the setup script creates only the first admin", async () => {
  const { spawnSync } = require("node:child_process");
  const run = (input) => spawnSync(process.execPath, ["scripts/createAdmin.js"], {
    cwd: require("node:path").join(__dirname, ".."), input, encoding: "utf8",
    env: { ...process.env, MONGO_URI: DB },
  });
  const answers = "yes\nfirst@test.local\nFirst\nfirst-admin-password\nfirst-admin-password\n";
  assert.match(run(answers).stderr, /already exists/);
  await Admin.deleteMany({});
  assert.strictEqual(run("no\n").status, 1);
  assert.strictEqual(await Admin.countDocuments(), 0);
  const created = run(answers);
  assert.strictEqual(created.status, 0, created.stderr);
  assert.ok(!created.stdout.includes("first-admin-password"));
  assert.strictEqual((await login("first@test.local", "first-admin-password")).status, 200);
});

test("the batch import saves each link once, skips handled ones, and keeps the order stable", async () => {
  const post = (n, extra = {}) => ({
    ...details({ title: `Batch ${n}` }), deadline: new Date(inDays(6)),
    sourceUrl: `https://batch.test/job/${n}`, source: "remotive", ...extra,
  });
  // A person already handled /job/2 (the import links it with different tracking)
  await Opportunity.create({ ...details({ title: "Handled by admin" }), sourceUrl: "https://batch.test/job/2", source: "manual", reviewedBy: admin._id });

  await saveOpportunities([
    post(1), post(1, { title: "Batch 1 (newer copy)" }), // same link twice: the later one wins
    post(2, { sourceUrl: "https://www.batch.test/job/2?utm_source=feed" }), // handled: left alone
    post(3), { ...post(4), sourceUrl: undefined }, // no link: skipped
  ]);
  const saved = await Opportunity.find({ sourceUrl: /batch\.test/ }).sort({ sourceUrl: 1 });
  assert.deepStrictEqual(saved.map((o) => o.title), ["Batch 1 (newer copy)", "Handled by admin", "Batch 3"]);
  assert.ok(saved.every((o) => o.status === "APPROVED"));
  assert.strictEqual(saved[0].urlKey, "batch.test/job/1");

  await saveOpportunities([post(1)]); // a second run updates, never duplicates
  assert.strictEqual(await Opportunity.countDocuments({ sourceUrl: "https://batch.test/job/1" }), 1);

  // Many jobs saved within the same millisecond still page without repeats or gaps
  await saveOpportunities(Array.from({ length: 25 }, (_, i) => post(100 + i)));
  const seen = new Set();
  for (let page = 1; page <= 5; page += 1) {
    const { body } = await api("GET", `/api/opportunities?keyword=Batch&limit=6&page=${page}`, user);
    body.opportunities.forEach((o) => seen.add(o._id));
  }
  assert.strictEqual(seen.size, 27);
});

// Downloads a web page from a link a user typed, without letting that link reach
// this server or its private network (SSRF).
const http = require("http");
const https = require("https");
const net = require("net");
const dns = require("dns");
const zlib = require("zlib");

const MAX_BYTES = 2 * 1024 * 1024;
const TIMEOUT_MS = 10000;
const MAX_REDIRECTS = 4;

const blocked = new net.BlockList();
[
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16],
  ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
].forEach(([address, prefix]) => blocked.addSubnet(address, prefix, "ipv4"));
[["2001::", 32], ["2001:db8::", 32], ["2002::", 16]]
  .forEach(([address, prefix]) => blocked.addSubnet(address, prefix, "ipv6"));

// IPv6: only ordinary global addresses, which also rules out ::1, fe80::, fc00:: and ::ffff:x
const globalV6 = new net.BlockList();
globalV6.addSubnet("2000::", 3, "ipv6");

const isPublicIp = (ip) => {
  if (net.isIPv4(ip)) return !blocked.check(ip, "ipv4");
  if (net.isIPv6(ip)) return globalV6.check(ip, "ipv6") && !blocked.check(ip, "ipv6");
  return false;
};

class FetchError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const unsafe = () => new FetchError("unsafe", "This link points to an address that is not allowed");

// Checks that need no network. Returns a URL object, or null if the link is not acceptable.
const publicUrl = (value) => {
  let url;
  try {
    url = new URL(String(value).trim());
  } catch {
    return null;
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.port) return null;
  const host = url.hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "").toLowerCase();
  if (net.isIP(host)) return isPublicIp(host) ? url : null;
  if (!host.includes(".") || /\.(localhost|local|internal|lan|home|corp)$/.test(host)) return null;
  return url;
};

// Runs at connection time, so the address that was checked is the one connected to
const safeLookup = (hostname, options, callback) => {
  dns.lookup(hostname, { all: true }, (error, addresses) => {
    if (error) return callback(error);
    if (!addresses.length || !addresses.every((a) => isPublicIp(a.address))) return callback(unsafe());
    if (options.all) return callback(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  });
};

const request = (url, signal) =>
  new Promise((resolve, reject) => {
    const client = url.protocol === "https:" ? https : http;
    const req = client.get(url, {
      agent: false,
      lookup: safeLookup,
      signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; OpportunityHubBot/1.0)",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en",
        "Accept-Encoding": "gzip, deflate, br",
      },
    }, resolve);
    req.on("error", reject);
  });

// Reads at most MAX_BYTES; a longer page is cut off there
const readBody = (res) =>
  new Promise((resolve, reject) => {
    const encoding = res.headers["content-encoding"];
    const decoder = { gzip: zlib.createGunzip, deflate: zlib.createInflate, br: zlib.createBrotliDecompress }[encoding];
    const stream = decoder ? res.pipe(decoder()) : res;
    const chunks = [];
    let size = 0;
    const done = () => {
      res.destroy();
      resolve(Buffer.concat(chunks).subarray(0, MAX_BYTES).toString("utf8"));
    };
    stream.on("data", (chunk) => {
      chunks.push(chunk);
      size += chunk.length;
      if (size >= MAX_BYTES) done();
    });
    stream.on("end", done);
    stream.on("error", reject);
    res.on("error", reject);
  });

async function fetchPage(link) {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let url = publicUrl(link);
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      if (!url) throw unsafe();
      const res = await request(url, signal);
      const status = res.statusCode;

      if (status >= 300 && status < 400 && res.headers.location) {
        res.destroy();
        url = publicUrl(new URL(res.headers.location, url).href); // checked on the next turn
        continue;
      }
      if (status === 404 || status === 410) {
        res.destroy();
        throw new FetchError("broken", "The page was not found. The job may have been removed.");
      }
      if (status < 200 || status >= 300) {
        res.destroy();
        throw new FetchError("blocked", `The website did not allow the page to be read (code ${status}).`);
      }
      if (/\/(login|signin|sign-in|authwall)\b/i.test(url.pathname)) {
        res.destroy();
        throw new FetchError("blocked", "The website asks you to sign in to see this page.");
      }
      if (!/html/i.test(res.headers["content-type"] || "")) {
        res.destroy();
        throw new FetchError("unsupported", "The link is not a web page, so it cannot be read.");
      }
      return { html: await readBody(res), finalUrl: url.href };
    }
    throw new FetchError("unreachable", "The link redirects too many times.");
  } catch (error) {
    if (error instanceof FetchError) throw error;
    if (signal.aborted) throw new FetchError("unreachable", "The website took too long to answer.");
    if (error.cause instanceof FetchError) throw error.cause;
    throw new FetchError("unreachable", "The website could not be reached.");
  }
}

module.exports = { fetchPage, publicUrl, isPublicIp, safeLookup, FetchError };

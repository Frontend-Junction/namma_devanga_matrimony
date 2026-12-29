import { createServer } from "node:http";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import { SetupError } from "./provisioning.mjs";

const MAX_BYTES = 4096;
const headers = {
  "Cache-Control": "no-store",
  "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

function send(res, status, body, type = "application/json; charset=utf-8") {
  if (res.destroyed || res.writableEnded) return;
  res.writeHead(status, { ...headers, "Content-Type": type, "Connection": "close" });
  res.end(type.startsWith("application/json") ? JSON.stringify(body) : body);
}
const fail = (res, status, message) => send(res, status, { message });

async function readBody(req) {
  const declared = req.headers["content-length"];
  if (declared !== undefined && (!/^\d+$/.test(declared) || Number(declared) > MAX_BYTES)) {
    throw new SetupError("Request too large.", 413);
  }
  const chunks = [];
  let size = 0;
  // Bounded streaming: stop collecting immediately beyond the limit.
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > MAX_BYTES) throw new SetupError("Request too large.", 413);
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw new SetupError("Invalid JSON request."); }
}

export async function startLocalServer({ provision, onSuccess = () => {}, lifetimeMs = 600_000 }) {
  const assets = new Map(await Promise.all([
    ["/", "index.html", "text/html; charset=utf-8"],
    ["/setup.css", "setup.css", "text/css; charset=utf-8"],
    ["/setup.js", "setup.js", "text/javascript; charset=utf-8"],
  ].map(async ([path, file, type]) => [path, [await readFile(new URL(file, import.meta.url)), type]])));
  const key = randomBytes(32).toString("base64url");
  const keyBuffer = Buffer.from(key);
  let origin, timer, closing = false, attempts = 0, busy = false, active = Promise.resolve();
  let resolveClosed;
  const closed = new Promise(resolve => { resolveClosed = resolve; });
  function authorized(value) {
    if (typeof value !== "string") return false;
    const candidate = Buffer.from(value);
    return candidate.length === keyBuffer.length && timingSafeEqual(candidate, keyBuffer);
  }
  const server = createServer({ maxHeaderSize: 8192, requestTimeout: 15_000, headersTimeout: 10_000 }, (req, res) => {
    void handle(req, res).catch(() => fail(res, 500, "Setup request failed. Please retry."));
  });
  async function handle(req, res) {
    if (req.socket.remoteAddress !== "127.0.0.1" || req.headers.host !== new URL(origin).host ||
        req.headers["sec-fetch-site"] === "cross-site") return fail(res, 403, "Local setup only.");
    if (closing) return fail(res, 410, "Setup has closed. Start it again.");
    if (req.method === "GET" && assets.has(req.url)) {
      const [body, type] = assets.get(req.url);
      return send(res, 200, body, type);
    }
    if (req.method !== "POST" || req.url !== "/api/setup") return fail(res, 404, "Not found.");
    if (req.headers.origin !== origin || !authorized(req.headers["x-admin-setup-key"])) {
      return fail(res, 403, "Invalid or expired setup link. Open the private link from your terminal.");
    }
    if (req.headers["content-type"]?.split(";")[0].trim().toLowerCase() !== "application/json") {
      return fail(res, 415, "JSON required.");
    }
    if (busy) return fail(res, 409, "An operation is already running.");
    if (attempts >= 10) {
      fail(res, 429, "Too many attempts. Restart the setup tool.");
      close();
      return;
    }
    attempts++;
    busy = true;
    let done;
    active = new Promise(resolve => { done = resolve; });
    try {
      const body = await readBody(req);
      if (closing) throw new SetupError("Setup link expired. Restart the tool.", 410);
      const result = await provision(body);
      // No later request may run after commit, even if the browser disconnects.
      send(res, 200, result);
      close();
      try { onSuccess(result); } catch { /* logging must not change a committed result */ }
    } catch (error) {
      if (error instanceof SetupError) fail(res, error.status, error.message);
      else fail(res, 500, "Unable to complete setup. Check the terminal and database.");
    } finally {
      busy = false;
      done();
    }
  }
  server.setTimeout(20_000, socket => socket.destroy());
  function close() {
    if (closing) return closed;
    closing = true;
    clearTimeout(timer);
    server.close(async () => {
      await active;
      resolveClosed();
    });
    server.closeIdleConnections();
    return closed;
  }
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      server.removeListener("error", reject);
      origin = "http://127.0.0.1:" + server.address().port;
      resolve();
    });
  });
  timer = setTimeout(close, lifetimeMs);
  return { url: origin + "/#" + key, close, closed };
}

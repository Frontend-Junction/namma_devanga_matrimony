import { AppError } from "../../utils/apiResponse.js";

const localHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);
const loopback = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

// This credential-free form is ONLY for deliberate, direct local development
// bootstrap. Never enable it on a publicly proxied service.
export function assertLocalAdminBootstrap(req, config, port) {
  const reject = () => { throw new AppError("First-administrator creation is available only from the trusted local development UI.",403,"LOCAL_SETUP_REQUIRED"); };
  if (config.environment !== "development" || !loopback.has(req.socket?.remoteAddress)) reject();
  let origin;
  try { origin = new URL(config.frontendUrl); } catch { reject(); }
  if (!localHosts.has(origin.hostname) || req.get("Origin") !== origin.origin ||
      !["http:","https:"].includes(origin.protocol)) reject();
  // Require the actual backend's local Host, not just a loopback socket on a proxy.
  if (![...localHosts].map(host => host + ":" + port).includes(req.get("Host"))) reject();
  if (Object.keys(req.headers ?? {}).some(header =>
      header.toLowerCase() === "forwarded" || header.toLowerCase().startsWith("x-forwarded-") ||
      ["x-real-ip","via","cf-connecting-ip","true-client-ip"].includes(header.toLowerCase()))) reject();
}

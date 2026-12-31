const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const SECRET = process.env.NEXUS_LICENSE_SECRET || "nexus-forge-ke-2026-master-hmac-key";

function verifyKey(key, expectedSlug) {
  try {
    if (!key || !key.startsWith("NXF-")) return { valid: false, mode: "DEMO" };
    const tail = key.slice(key.lastIndexOf("-") + 1);
    const [encoded, sig] = tail.split(".");
    const payload = Buffer.from(encoded, "base64url").toString("utf8");
    const expected = crypto.createHmac("sha256", SECRET).update(payload).digest("hex").slice(0, 16).toUpperCase();
    if (sig !== expected) return { valid: false, mode: "DEMO" };
    const [clientName, productSlug, tier, expiresAt] = payload.split("|");
    if (expectedSlug && productSlug !== expectedSlug) return { valid: false, mode: "DEMO" };
    if (expiresAt !== "PERPETUAL" && new Date(expiresAt) < new Date()) return { valid: false, mode: "EXPIRED" };
    return { valid: true, mode: "LICENSED", clientName, productSlug, tier, expiresAt };
  } catch {
    return { valid: false, mode: "DEMO" };
  }
}

module.exports = { verifyKey };

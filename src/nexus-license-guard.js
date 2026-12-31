import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const DEFAULT_SECRET = process.env.NEXUS_LICENSE_SECRET || 'nexus-forge-ke-2026-master-hmac-key';

export class NexusLicenseGuard {
  constructor(options = {}) {
    this.productSlug = String(options.productSlug || 'pesapayroll-ke').toLowerCase();
    this.secret = options.secret || DEFAULT_SECRET;
    this.licenseFile = options.licenseFile || path.join(process.cwd(), 'config', 'license.json');
    this.hubUrl = options.hubUrl || process.env.NEXUS_HUB_URL || 'http://127.0.0.1:4000';
  }
  verifyOffline(rawKey) {
    const key = String(rawKey || '').trim();
    if (!key) return { valid: false, mode: 'OFFLINE', reason: 'No license key provided' };
    try {
      const parts = key.split('-');
      if (parts.length < 3 || parts[0] !== 'NXF') return { valid: false, mode: 'OFFLINE', reason: 'Invalid key prefix' };
      const tail = key.slice(key.lastIndexOf('-') + 1);
      const dotIdx = tail.lastIndexOf('.');
      if (dotIdx === -1) return { valid: false, mode: 'OFFLINE', reason: 'Malformed signature' };
      const payload = Buffer.from(tail.slice(0, dotIdx), 'base64url').toString('utf8');
      const sig = tail.slice(dotIdx + 1).toUpperCase();
      const expected = crypto.createHmac('sha256', this.secret).update(payload).digest('hex').slice(0, 16).toUpperCase();
      if (sig !== expected) return { valid: false, mode: 'OFFLINE', reason: 'Signature mismatch' };
      const [clientName, licensedSlug, tier, expiresAt] = payload.split('|');
      if (licensedSlug && licensedSlug.toLowerCase() !== this.productSlug) {
        return { valid: false, mode: 'OFFLINE', reason: 'Product slug mismatch' };
      }
      if (expiresAt && expiresAt !== 'PERPETUAL' && new Date(expiresAt) < new Date()) {
        return { valid: false, mode: 'OFFLINE', reason: 'License expired' };
      }
      return { valid: true, mode: 'OFFLINE', clientName, productSlug: licensedSlug, tier: tier || 'SELF_HOSTED_PRO', expiresAt: expiresAt || 'PERPETUAL' };
    } catch {
      return { valid: false, mode: 'OFFLINE', reason: 'Corrupted license token' };
    }
  }
  async verifyHybrid(rawKey) {
    const offline = this.verifyOffline(rawKey);
    if (!offline.valid) return offline;
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 500);
      const r = await fetch(this.hubUrl + '/api/license/verify', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ licenseKey: rawKey }), signal: ctrl.signal
      });
      clearTimeout(t);
      if (r.ok) {
        const remote = await r.json();
        if (remote && remote.valid === false) return { valid: false, mode: 'ONLINE_HUB', reason: remote.reason || 'Revoked' };
        return { ...offline, mode: 'ONLINE_HUB' };
      }
    } catch {}
    return { ...offline, mode: 'OFFLINE_GRACE' };
  }
  async getStatus() {
    let key = (process.env.NEXUS_LICENSE_KEY || '').trim();
    if (!key || key === 'REPLACE_WITH_YOUR_ISSUED_KEY') {
      try { key = JSON.parse(fs.readFileSync(this.licenseFile, 'utf8')).licenseKey || ''; } catch { key = ''; }
    }
    if (!key) return { active: false, tier: 'SANDBOX_EVAL', reason: 'Evaluation mode' };
    const v = await this.verifyHybrid(key);
    return { active: v.valid, ...v };
  }
  async activate(rawKey) {
    const v = await this.verifyHybrid(rawKey);
    if (!v.valid) return { ok: false, ...v };
    fs.mkdirSync(path.dirname(this.licenseFile), { recursive: true });
    fs.writeFileSync(this.licenseFile, JSON.stringify({ licenseKey: String(rawKey).trim(), activatedAt: new Date().toISOString(), ...v }, null, 2));
    return { ok: true, ...(await this.getStatus()) };
  }
}

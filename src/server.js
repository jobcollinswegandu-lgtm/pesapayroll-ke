import { NexusLicenseGuard } from './nexus-license-guard.js';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { PayrollStore } from './store.js';
import { calculateKenyaPayslip, validateKraPin } from './payroll-calc.js';

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function fmtKes(n) {
  return 'KES ' + Number(n || 0).toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function renderPayslipHtml(company, slip) {
  const c = slip.calc;
  const css = '*{box-sizing:border-box;font-family:system-ui,-apple-system,sans-serif}body{margin:0;background:#0b1116;color:#edf2f7;padding:20px 14px;display:flex;justify-content:center}.sheet{width:100%;max-width:480px;background:#131c24;border:1px solid #22303c;border-radius:16px;padding:22px}.banner{padding:11px;border-radius:10px;font-weight:700;text-align:center;margin-bottom:14px;background:rgba(22,163,74,.18);color:#4ade80;border:1px solid rgba(74,222,128,.35)}h2{margin:0 0 4px;font-size:1.15rem;text-align:center}.sub{color:#8fa3b5;font-size:.82rem;text-align:center;margin-bottom:14px}.sec{margin:12px 0 4px;font-size:.75rem;color:#8fa3b5;font-weight:700;letter-spacing:.04em}.row{display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-bottom:1px dashed #243240;font-size:.85rem}.row span:first-child{color:#8fa3b5}.net{font-size:1.05rem;border-bottom:none;padding-top:10px}.actions{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:16px}button,a.btn{padding:12px;border-radius:10px;border:none;font-weight:700;font-size:.86rem;text-align:center;text-decoration:none;cursor:pointer}.print-btn{background:#16a34a;color:#fff}.back-btn{background:#1e293b;color:#e2e8f0}@media print{body{background:#fff;color:#000}.sheet{border:1px solid #ccc;background:#fff}.actions{display:none}}';

  return '<!doctype html><html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>Payslip ' + esc(slip.slipNo) + '</title><style>' + css + '</style></head><body>'
    + '<div class="sheet">'
    + '<div class="banner">OFFICIAL EMPLOYEE PAYSLIP • ' + esc(slip.period) + '</div>'
    + '<h2>' + esc(company.name) + '</h2>'
    + '<div class="sub">Employer KRA PIN: <b>' + esc(company.kraPin) + '</b> • Slip: <b>' + esc(slip.slipNo) + '</b></div>'
    + '<div class="row"><span>Employee Name</span><strong>' + esc(slip.fullName) + ' (' + esc(slip.staffNo) + ')</strong></div>'
    + '<div class="row"><span>Role / Designation</span><strong>' + esc(slip.role) + '</strong></div>'
    + '<div class="row"><span>Employee KRA PIN</span><strong>' + esc(slip.kraPin) + '</strong></div>'
    + '<div class="row"><span>M-Pesa Disbursement</span><strong>+' + esc(slip.phone) + (slip.mpesaB2cRef ? ' (' + esc(slip.mpesaB2cRef) + ')' : ' (Pending)') + '</strong></div>'
    + '<div class="sec">EARNINGS</div>'
    + '<div class="row"><span>Basic Salary</span><strong>' + fmtKes(c.basicSalaryKes) + '</strong></div>'
    + '<div class="row"><span>House / Transport Allowances</span><strong>' + fmtKes(c.allowancesKes) + '</strong></div>'
    + '<div class="row"><span>Gross Pay</span><strong>' + fmtKes(c.grossPayKes) + '</strong></div>'
    + '<div class="sec">STATUTORY &amp; VOLUNTARY DEDUCTIONS</div>'
    + '<div class="row"><span>NSSF Contribution (Tier I &amp; II)</span><strong>-' + fmtKes(c.nssfEmployeeKes) + '</strong></div>'
    + '<div class="row"><span>SHIF Health Insurance (2.75%)</span><strong>-' + fmtKes(c.shifKes) + '</strong></div>'
    + '<div class="row"><span>Affordable Housing Levy (1.5%)</span><strong>-' + fmtKes(c.housingLevyEmployeeKes) + '</strong></div>'
    + '<div class="row"><span>Taxable Pay (After Reliefs)</span><strong>' + fmtKes(c.taxablePayKes) + '</strong></div>'
    + '<div class="row"><span>PAYE Tax (Net of KES ' + c.personalReliefKes.toFixed(0) + ' Relief)</span><strong>-' + fmtKes(c.payeKes) + '</strong></div>'
    + (c.helbDeductionKes > 0 ? '<div class="row"><span>HELB Student Loan</span><strong>-' + fmtKes(c.helbDeductionKes) + '</strong></div>' : '')
    + (c.saccoDeductionKes > 0 ? '<div class="row"><span>SACCO Savings / Loan</span><strong>-' + fmtKes(c.saccoDeductionKes) + '</strong></div>' : '')
    + '<div class="row net"><span>NET TAKE-HOME PAY (M-PESA)</span><strong style="color:#4ade80;">' + fmtKes(c.netPayKes) + '</strong></div>'
    + '<div class="actions"><button class="print-btn" onclick="window.print()">Print / Save PDF</button><a class="btn back-btn" href="/">← Back to Payroll</a></div>'
    + '</div></body></html>';
}

function renderP9CardHtml(company, p9) {
  const rows = p9.months.map((m) =>
    '<tr><td>' + esc(m.period) + '</td><td>' + fmtKes(m.calc.grossPayKes) + '</td><td>' + fmtKes(m.calc.nssfEmployeeKes) + '</td><td>' + fmtKes(m.calc.shifKes + m.calc.housingLevyEmployeeKes) + '</td><td>' + fmtKes(m.calc.taxablePayKes) + '</td><td>' + fmtKes(m.calc.personalReliefKes) + '</td><td><b>' + fmtKes(m.calc.payeKes) + '</b></td></tr>'
  ).join('') || '<tr><td colspan="7" style="text-align:center;color:#8fa3b5;">No payroll runs recorded for ' + esc(p9.year) + ' yet.</td></tr>';

  const css = '*{box-sizing:border-box;font-family:system-ui,-apple-system,sans-serif}body{margin:0;background:#0b1116;color:#edf2f7;padding:20px}table{width:100%;border-collapse:collapse;font-size:.82rem;margin-top:14px}th,td{border:1px solid #243240;padding:8px;text-align:right}th:first-child,td:first-child{text-align:left}th{background:#131c24;color:#8fa3b5}.card{max-width:860px;margin:0 auto;background:#131c24;border:1px solid #22303c;border-radius:14px;padding:20px}@media print{body{background:#fff;color:#000}.card{border:none;background:#fff}th,td{border-color:#999}.no-print{display:none}}';

  return '<!doctype html><html lang="en"><head><meta charset="utf-8" /><title>KRA P9A Tax Card ' + esc(p9.year) + '</title><style>' + css + '</style></head><body><div class="card">'
    + '<h2 style="margin:0 0 4px;">KENYA REVENUE AUTHORITY — FORM P9A TAX DEDUCTION CARD (' + esc(p9.year) + ')</h2>'
    + '<div style="color:#8fa3b5;font-size:.85rem;">Employer: <b>' + esc(company.name) + '</b> (PIN: <b>' + esc(company.kraPin) + '</b>) &nbsp;|&nbsp; Employee: <b>' + esc(p9.employee.fullName) + '</b> (PIN: <b>' + esc(p9.employee.kraPin) + '</b>)</div>'
    + '<table><thead><tr><th>Month</th><th>Gross Pay</th><th>NSSF</th><th>SHIF + Housing</th><th>Chargeable Pay</th><th>Personal Relief</th><th>PAYE Deducted</th></tr></thead><tbody>'
    + rows
    + '<tr style="background:#0e161d;font-weight:700;"><td>TOTAL (' + esc(p9.year) + ')</td><td>' + fmtKes(p9.totals.grossPayKes) + '</td><td>' + fmtKes(p9.totals.nssfEmployeeKes) + '</td><td>' + fmtKes(p9.totals.shifKes + p9.totals.housingLevyEmployeeKes) + '</td><td>' + fmtKes(p9.totals.taxablePayKes) + '</td><td>' + fmtKes(p9.totals.personalReliefKes) + '</td><td style="color:#4ade80;">' + fmtKes(p9.totals.payeKes) + '</td></tr>'
    + '</tbody></table>'
    + '<div class="no-print" style="margin-top:16px;display:flex;gap:10px;"><button onclick="window.print()" style="padding:10px 16px;border-radius:8px;border:none;background:#16a34a;color:#fff;font-weight:700;cursor:pointer;">Print KRA P9A Card</button><a href="/" style="padding:10px 16px;border-radius:8px;background:#1e293b;color:#fff;text-decoration:none;font-weight:700;">← Back</a></div>'
    + '</div></body></html>';
}

export function createPayrollApp(store = new PayrollStore()) {
  async function readJson(req) {
    const chunks = new Array();
    for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks).toString('utf8');
    return raw ? JSON.parse(raw) : {};
  }

  function sendJson(res, status, body) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(body));
  }

  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
    try {
      if (req.method === 'GET' && url.pathname === '/') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(fs.readFileSync(path.resolve('public/index.html'), 'utf8'));
      }
      if (req.method === 'GET' && url.pathname === '/app.js') {
        res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
        return res.end(fs.readFileSync(path.resolve('public/app.js'), 'utf8'));
      }
      if (req.method === 'GET' && url.pathname.startsWith('/payslip/')) {
        const id = decodeURIComponent(url.pathname.slice('/payslip/'.length));
        const slip = store.findPayslip(id);
        if (!slip) { res.writeHead(404); return res.end('Payslip not found'); }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(renderPayslipHtml(store.getCompany(), slip));
      }
      if (req.method === 'GET' && url.pathname.startsWith('/p9/')) {
        const empId = decodeURIComponent(url.pathname.slice('/p9/'.length));
        const p9 = store.getEmployeeP9(empId, url.searchParams.get('year') || '2026');
        if (!p9) { res.writeHead(404); return res.end('Employee not found'); }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(renderP9CardHtml(store.getCompany(), p9));
      }
      if (req.method === 'POST' && url.pathname === '/api/admin/backup') {
      const dir = path.join(process.cwd(), 'data', 'backups');
      fs.mkdirSync(dir, { recursive: true });
      const file = path.join(dir, `pesapayroll-${Date.now()}.sqlite`);
      store.db.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
      return sendJson(res, 201, { ok: true, filename: path.basename(file), bytes: fs.statSync(file).size });
    }
    if (req.method === 'GET' && url.pathname === '/api/health') {
        return sendJson(res, 200, { ok: true, service: 'pesapayroll-ke' });
      }
      if (req.method === 'GET' && url.pathname === '/api/state') {
        const period = url.searchParams.get('period') || new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 7);
        return sendJson(res, 200, {
          company: store.getCompany(),
          summary: store.getPeriodSummary(period),
          employees: store.listEmployees(),
          payslips: store.listPayslips(period),
});
}
if (req.method === 'POST' && url.pathname === '/api/calculate') {
const body = await readJson(req);
return sendJson(res, 200, { calc: calculateKenyaPayslip(body) });
}
if (req.method === 'POST' && url.pathname === '/api/employees') {
const body = await readJson(req);
return sendJson(res, 201, { employee: store.addEmployee(body) });
}
if (req.method === 'POST' && url.pathname === '/api/payroll/run') {
const body = await readJson(req);
const result = store.runMonthlyPayroll(body.period);
return sendJson(res, 201, { ...result, summary: store.getPeriodSummary(result.period) });
}
if (req.method === 'POST' && url.pathname === '/api/payroll/disburse') {
const body = await readJson(req);
const resB2c = store.disburseAllMpesaB2C(body.period);
return sendJson(res, 200, { ...resB2c, summary: store.getPeriodSummary(body.period) });
}
if (req.method === 'POST' && url.pathname === '/api/company') {
const body = await readJson(req);
const patch = {};
if (body.name) patch.name = String(body.name).trim();
if (body.kraPin) {
const check = validateKraPin(body.kraPin);
if (!check.valid) return sendJson(res, 400, { error: 'Invalid Employer KRA PIN' });
patch.kraPin = check.normalized;
}
return sendJson(res, 200, { company: store.updateCompany(patch) });
}
if (req.method === 'GET' && url.pathname === '/api/export/mpesa-b2c.csv') {
const period = url.searchParams.get('period') || '';
const rows = [['Staff_No', 'Employee_Name', 'M_Pesa_Phone', 'Net_Pay_KES', 'Reference', 'Status'].join(',')];
for (const s of store.listPayslips(period)) {
rows.push([s.staffNo, '"' + s.fullName + '"', s.phone, s.calc.netPayKes.toFixed(2), s.slipNo, s.disbursed ? s.mpesaB2cRef : 'READY_FOR_B2C'].join(','));
}
res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="mpesa-b2c-salary-batch.csv"' });
return res.end(rows.join('\n'));
}
if (req.method === 'GET' && url.pathname === '/api/export/kra-statutory.csv') {
const period = url.searchParams.get('period') || '';
const rows = [['Period', 'Staff_No', 'Employee_Name', 'KRA_PIN', 'NSSF_No', 'SHIF_No', 'Gross_KES', 'PAYE_KES', 'NSSF_Total_KES', 'SHIF_KES', 'Housing_Levy_Total_KES'].join(',')];
for (const s of store.listPayslips(period)) {
const c = s.calc;
rows.push([s.period, s.staffNo, '"' + s.fullName + '"', s.kraPin, s.nssfNo, s.shifNo, c.grossPayKes.toFixed(2), c.payeKes.toFixed(2), (c.nssfEmployeeKes + c.nssfEmployerKes).toFixed(2), c.shifKes.toFixed(2), (c.housingLevyEmployeeKes + c.housingLevyEmployerKes).toFixed(2)].join(','));
}
res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="kra-paye-shif-housing-return.csv"' });
return res.end(rows.join('\n'));
}
const licenseGuard = new NexusLicenseGuard({ productSlug: 'pesapayroll-ke' });
    const readTenantBrand = () => {
      try { return JSON.parse(fs.readFileSync("config/tenant.json", "utf8")); }
      catch { return { businessName: "PESAPAYROLL-KE Nairobi Ltd", kraPin: "P051234567X", paybillOrTill: "522522", supportPhone: "+254 700 000 000", receiptFooter: "Thank you for your business." }; }
    };
    const writeTenantBrand = (u) => {
      const next = { ...readTenantBrand(), ...u };
      fs.mkdirSync("config", { recursive: true });
      fs.writeFileSync("config/tenant.json", JSON.stringify(next, null, 2));
      return next;
    };
    if (req.method === 'GET' && url.pathname === '/api/tenant/branding') {
      return sendJson(res, 200, { branding: readTenantBrand() });
    }
    if (req.method === 'POST' && url.pathname === '/api/tenant/branding') {
      let raw = ''; req.on('data', (c) => raw += c);
      await new Promise((r) => req.on('end', r));
      const body = raw ? JSON.parse(raw) : {};
      return sendJson(res, 200, { branding: writeTenantBrand(body) });
    }
    if (req.method === 'GET' && url.pathname === '/api/license/status') {
      return sendJson(res, 200, await licenseGuard.getStatus());
    }
    if (req.method === 'POST' && url.pathname === '/api/license/activate') {
      let raw = ''; req.on('data', (c) => raw += c);
      await new Promise((r) => req.on('end', r));
      const body = raw ? JSON.parse(raw) : {};
      const out = await licenseGuard.activate(body.licenseKey);
      return sendJson(res, out.ok ? 200 : 400, out);
    }
    sendJson(res, 404, { error: 'Not found' });
} catch (err) {
sendJson(res, 400, { error: err.message });
}
});
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1])) {
const port = Number(process.env.PORT || 4400);
const host = process.env.HOST || '127.0.0.1';
const server = createPayrollApp();
server.listen(port, host, () => {
console.log('PesaPayroll KE live at http://' + host + ':' + port);
});
}

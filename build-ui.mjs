import fs from 'node:fs';

const tag = (n, a = '', i = '') => '<' + n + (a ? ' ' + a : '') + '>' + i + '</' + n + '>';
const vtag = (n, a = '') => '<' + n + (a ? ' ' + a : '') + ' />';

const css = [
  ':root{--bg:#0b1116;--panel:#131c24;--border:#22303c;--text:#edf2f7;--muted:#8fa3b5;--green:#16a34a;--green-soft:rgba(22,163,74,.16);--blue:#2563eb}',
  '*{box-sizing:border-box;font-family:system-ui,-apple-system,sans-serif}',
  'body{margin:0;background:var(--bg);color:var(--text);padding-bottom:36px}',
  'header{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;padding:14px 18px;border-bottom:1px solid var(--border);background:#0e161d}',
  '.brand{font-weight:700;font-size:1.05rem;display:flex;flex-wrap:wrap;align-items:center;gap:8px}',
  '.pill{background:var(--green-soft);color:#4ade80;padding:4px 10px;border-radius:999px;font-size:.76rem;font-weight:600}',
  '.header-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}',
  '.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;padding:16px 18px 0}',
  '.card{background:var(--panel);border:1px solid var(--border);border-radius:14px;padding:16px}',
  '.stat-label{color:var(--muted);font-size:.78rem;margin-bottom:4px}',
  '.stat-val{font-size:1.25rem;font-weight:700}',
  '.stat-sub{color:var(--muted);font-size:.74rem;margin-top:3px}',
  '.main{display:grid;grid-template-columns:390px 1fr;gap:18px;padding:16px 18px}',
  'label{display:block;font-size:.8rem;color:var(--muted);margin:9px 0 4px}',
  'input{width:100%;min-height:42px;padding:8px 11px;border-radius:9px;border:1px solid var(--border);background:#0b1116;color:var(--text);font-size:.92rem}',
  '.row-2{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
  '.calc-box{margin-top:10px;padding:11px;border-radius:10px;background:#0e161d;border:1px solid #263645;font-size:.83rem}',
  '.calc-row{display:flex;justify-content:space-between;margin:3px 0}',
  'button{width:100%;min-height:46px;margin-top:10px;padding:10px 12px;border:none;border-radius:10px;background:var(--green);color:#fff;font-weight:700;cursor:pointer;font-size:.9rem}',
  '.sort-btn{width:auto;min-height:38px;margin:0;padding:7px 13px;background:var(--blue);font-size:.82rem}',
  'a.csv-btn{padding:8px 11px;border-radius:8px;background:#1e293b;color:#e2e8f0;text-decoration:none;font-size:.78rem;font-weight:600}',
  '.tabs{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;border-bottom:1px solid var(--border);padding-bottom:10px}',
  '.tab-btn{width:auto;min-height:36px;margin:0;padding:6px 12px;background:#0b1116;color:var(--muted);font-size:.82rem}',
  '.tab-btn.active{background:var(--green-soft);color:#4ade80}',
  '.table-wrap{width:100%;overflow-x:auto}',
  'table{width:100%;border-collapse:collapse;font-size:.83rem;min-width:580px}',
  'th,td{text-align:left;padding:9px 7px;border-bottom:1px solid var(--border)}',
  'th{color:var(--muted);font-weight:600}',
  '.badge{padding:3px 7px;border-radius:6px;font-size:.72rem;font-weight:700}',
  '.PAID{background:rgba(34,197,94,.16);color:#4ade80}',
  '.PENDING{background:rgba(245,158,11,.18);color:#fbbf24}',
  '@media(max-width:920px){.stats{grid-template-columns:1fr 1fr}.main{grid-template-columns:1fr}}',
  '@media(max-width:480px){.stats{grid-template-columns:1fr}}'
].join('');

const html = '<!doctype html>' + tag('html', 'lang="en"',
  tag('head', '',
    vtag('meta', 'charset="utf-8"') +
    vtag('meta', 'name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1"') +
    tag('title', '', 'PesaPayroll KE — Kenyan PAYE, SHIF, Housing Levy & M-Pesa B2C') +
    tag('style', '', css)
  ) +
  tag('body', '',
    tag('header', '',
      tag('div', 'class="brand"', tag('span', '', 'PesaPayroll KE') + tag('span', 'class="pill" id="compBadge"', 'Employer PIN P051889900K')) +
      tag('div', 'class="header-actions"',
        vtag('input', 'id="periodInput" type="month" value="2026-12" style="width:auto;min-height:38px;"') +
        tag('button', 'type="button" class="sort-btn" id="runPayrollBtn"', '⚡ Run Monthly Payroll') +
        tag('button', 'type="button" class="sort-btn" id="disburseBtn" style="background:#16a34a;"', '💸 Disburse M-Pesa B2C') +
        tag('a', 'id="b2cCsvLink" class="csv-btn" href="/api/export/mpesa-b2c.csv?period=2026-12"', 'M-Pesa B2C CSV') +
        tag('a', 'id="kraCsvLink" class="csv-btn" href="/api/export/kra-statutory.csv?period=2026-12"', 'KRA iTax CSV')
      )
    ) +
    tag('section', 'class="stats"',
      tag('div', 'class="card"', tag('div', 'class="stat-label"', 'Total Gross Payroll') + tag('div', 'class="stat-val" id="stGross"', 'KES 0.00') + tag('div', 'class="stat-sub" id="stStaff"', '0 active employees')) +
      tag('div', 'class="card"', tag('div', 'class="stat-label"', 'Net Salaries (M-Pesa B2C)') + tag('div', 'class="stat-val" style="color:#4ade80;" id="stNet"', 'KES 0.00') + tag('div', 'class="stat-sub" id="stDisb"', '0 / 0 payslips disbursed')) +
      tag('div', 'class="card"', tag('div', 'class="stat-label"', 'KRA PAYE + Housing Levy') + tag('div', 'class="stat-val" style="color:#fbbf24;" id="stPaye"', 'KES 0.00') + tag('div', 'class="stat-sub" id="stDue"', 'Due 9th of next month')) +
      tag('div', 'class="card"', tag('div', 'class="stat-label"', 'NSSF + SHIF Remittance') + tag('div', 'class="stat-val" id="stNssfShif"', 'KES 0.00') + tag('div', 'class="stat-sub"', 'Employer + Employee total'))
    ) +
    tag('section', 'class="main"',
      tag('div', 'class="card"',
        tag('h3', 'style="margin-top:0;"', 'Instant Kenya PAYE / SHIF Calculator') +
        tag('div', 'class="row-2"',
          tag('div', '', tag('label', '', 'Basic Salary (KES)') + vtag('input', 'id="cBasic" type="number" value="85000"')) +
          tag('div', '', tag('label', '', 'Allowances (KES)') + vtag('input', 'id="cAllow" type="number" value="15000"'))
        ) +
        tag('div', 'class="row-2"',
          tag('div', '', tag('label', '', 'HELB Loan (KES)') + vtag('input', 'id="cHelb" type="number" value="0"')) +
          tag('div', '', tag('label', '', 'SACCO Deduction (KES)') + vtag('input', 'id="cSacco" type="number" value="0"'))
        ) +
        tag('div', 'class="calc-box"',
          tag('div', 'class="calc-row"', tag('span', '', 'Gross Pay:') + tag('strong', 'id="rGross"', 'KES 100,000.00')) +
          tag('div', 'class="calc-row"', tag('span', '', 'NSSF (Tier I & II):') + tag('strong', 'id="rNssf"', '-KES 4,320.00')) +
          tag('div', 'class="calc-row"', tag('span', '', 'SHIF (2.75%):') + tag('strong', 'id="rShif"', '-KES 2,750.00')) +
          tag('div', 'class="calc-row"', tag('span', '', 'Housing Levy (1.5%):') + tag('strong', 'id="rHous"', '-KES 1,500.00')) +
          tag('div', 'class="calc-row"', tag('span', '', 'PAYE (Net of 2,400 Relief):') + tag('strong', 'id="rPaye"', '-KES 21,671.10')) +
          tag('div', 'class="calc-row" style="border-top:1px solid #263645;padding-top:5px;margin-top:5px;color:#4ade80;"', tag('span', '', 'Net M-Pesa Take-Home:') + tag('strong', 'id="rNet"', 'KES 69,758.90'))
        )
      ) +
      tag('div', 'class="card"',
        tag('div', 'class="tabs"',
          tag('button', 'type="button" class="tab-btn active" data-tab="tabSlips"', 'Monthly Payslips & Receipts') +
          tag('button', 'type="button" class="tab-btn" data-tab="tabStaff"', 'Staff Roster & KRA P9A Cards')
        ) +
        tag('div', 'id="tabSlips" class="tab-panel"',
          tag('div', 'class="table-wrap"',
            tag('table', '',
              tag('thead', '', tag('tr', '', tag('th', '', 'Employee / PIN') + tag('th', '', 'Gross') + tag('th', '', 'PAYE + Statutory') + tag('th', '', 'Net M-Pesa') + tag('th', '', 'Status') + tag('th', '', 'Documents'))) +
              tag('tbody', 'id="slipsBody"', '')
            )
          )
        ) +
        tag('div', 'id="tabStaff" class="tab-panel" style="display:none;"',
          tag('div', 'class="row-2"',
            tag('div', '', tag('label', '', 'Employee Full Name') + vtag('input', 'id="eName" placeholder="e.g. Mary Wambui"')) +
            tag('div', '', tag('label', '', 'Job Role') + vtag('input', 'id="eRole" placeholder="Software Engineer"'))
          ) +
          tag('div', 'class="row-2"',
            tag('div', '', tag('label', '', 'Employee KRA PIN') + vtag('input', 'id="ePin" placeholder="A001234567Z"')) +
            tag('div', '', tag('label', '', 'M-Pesa Phone') + vtag('input', 'id="ePhone" placeholder="07XX..."'))
          ) +
          tag('div', 'class="row-2"',
            tag('div', '', tag('label', '', 'Basic Salary (KES)') + vtag('input', 'id="eBasic" type="number" placeholder="65000"')) +
            tag('div', '', tag('label', '', 'Allowances (KES)') + vtag('input', 'id="eAllow" type="number" value="5000"'))
          ) +
          tag('button', 'type="button" id="addEmpBtn"', '+ Add Employee to Payroll') +
          tag('div', 'class="table-wrap" style="margin-top:12px;"',
            tag('table', '',
              tag('thead', '', tag('tr', '', tag('th', '', 'Staff No') + tag('th', '', 'Name & Role') + tag('th', '', 'KRA PIN') + tag('th', '', 'Basic + Allow') + tag('th', '', 'Annual Tax Card'))) +
              tag('tbody', 'id="staffBody"', '')
            )
          )
        )
      )
    ) +
    tag('script', 'src="/app.js?v=1"', '')
  )
);

const appJs = `const fmt = (n) => "KES " + Number(n || 0).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const h = (t, a, c) => "<" + t + (a ? " " + a : "") + ">" + (c ?? "") + "</" + t + ">";

async function recalcPreview() {
const res = await fetch("/api/calculate", {
method: "POST",
headers: { "Content-Type": "application/json" },
body: JSON.stringify({
basicSalaryKes: document.getElementById("cBasic").value,
allowancesKes: document.getElementById("cAllow").value,
helbDeductionKes: document.getElementById("cHelb").value,
saccoDeductionKes: document.getElementById("cSacco").value,
}),
});
if (!res.ok) return;
const { calc } = await res.json();
document.getElementById("rGross").textContent = fmt(calc.grossPayKes);
document.getElementById("rNssf").textContent = "-" + fmt(calc.nssfEmployeeKes);
document.getElementById("rShif").textContent = "-" + fmt(calc.shifKes);
document.getElementById("rHous").textContent = "-" + fmt(calc.housingLevyEmployeeKes);
document.getElementById("rPaye").textContent = "-" + fmt(calc.payeKes);
document.getElementById("rNet").textContent = fmt(calc.netPayKes);
}
async function loadState() {
const period = document.getElementById("periodInput").value || "2026-12";
document.getElementById("b2cCsvLink").href = "/api/export/mpesa-b2c.csv?period=" + encodeURIComponent(period);
document.getElementById("kraCsvLink").href = "/api/export/kra-statutory.csv?period=" + encodeURIComponent(period);
const res = await fetch("/api/state?period=" + encodeURIComponent(period));
const data = await res.json();
if (data.company) {
document.getElementById("compBadge").textContent = data.company.name + " • PIN " + data.company.kraPin;
}
if (data.summary) {
const s = data.summary;
document.getElementById("stGross").textContent = fmt(s.grossKes);
document.getElementById("stStaff").textContent = s.activeEmployees + " active staff • " + s.processedSlips + " slips";
document.getElementById("stNet").textContent = fmt(s.netPayKes);
document.getElementById("stDisb").textContent = s.disbursedSlips + " / " + s.processedSlips + " paid via M-Pesa";
document.getElementById("stPaye").textContent = fmt(s.payeKes + s.housingLevyTotalKes);
document.getElementById("stDue").textContent = "KRA iTax Due: " + s.statutoryDueDate;
document.getElementById("stNssfShif").textContent = fmt(s.nssfTotalKes + s.shifKes);
}
if (data.payslips) {
document.getElementById("slipsBody").innerHTML = data.payslips.map((p) => {
const statTotal = p.calc.payeKes + p.calc.nssfEmployeeKes + p.calc.shifKes + p.calc.housingLevyEmployeeKes;
return h("tr", "",
h("td", "", h("b", "", p.fullName) + "" + h("span", 'style="color:var(--muted);font-size:.75rem;"', p.kraPin + " • +" + p.phone)) +
h("td", "", fmt(p.calc.grossPayKes)) +
h("td", "", fmt(statTotal)) +
h("td", 'style="color:#4ade80;font-weight:700;"', fmt(p.calc.netPayKes)) +
h("td", "", h("span", 'class="badge ' + (p.disbursed ? "PAID" : "PENDING") + '"', p.disbursed ? (p.mpesaB2cRef || "PAID") : "READY")) +
h("td", "",
h("a", 'href="/payslip/' + p.id + '" target="_blank" style="color:#4ade80;font-weight:700;text-decoration:none;"', "Payslip ↗") + " | " +
h("a", 'href="/p9/' + p.employeeId + '" target="_blank" style="color:#93c5fd;font-weight:700;text-decoration:none;"', "P9A ↗")
)
);
}).join("") || h("tr", "", h("td", 'colspan="6" style="color:var(--muted);text-align:center;"', "Click ⚡ Run Monthly Payroll above to generate payslips for all active staff."));
}
if (data.employees) {
document.getElementById("staffBody").innerHTML = data.employees.map((e) =>
h("tr", "",
h("td", "", h("b", "", e.staffNo)) +
h("td", "", e.fullName + "" + h("span", 'style="color:var(--muted);font-size:.75rem;"', e.role)) +
h("td", "", e.kraPin) +
h("td", "", fmt(e.basicSalaryKes + e.allowancesKes)) +
h("td", "", h("a", 'href="/p9/' + e.id + '" target="_blank" style="color:#4ade80;font-weight:700;text-decoration:none;"', "Open P9A Card ↗"))
)
).join("");
}
}
document.addEventListener("DOMContentLoaded", () => {
document.querySelectorAll(".tab-btn").forEach((b) => {
b.addEventListener("click", () => {
document.querySelectorAll(".tab-btn").forEach((x) => x.classList.remove("active"));
document.querySelectorAll(".tab-panel").forEach((p) => (p.style.display = "none"));
b.classList.add("active");
document.getElementById(b.getAttribute("data-tab")).style.display = "block";
});
});
["cBasic", "cAllow", "cHelb", "cSacco"].forEach((id) => {
document.getElementById(id).addEventListener("input", recalcPreview);
});
document.getElementById("periodInput").addEventListener("change", loadState);
document.getElementById("runPayrollBtn").addEventListener("click", async () => {
const period = document.getElementById("periodInput").value || "2026-12";
const res = await fetch("/api/payroll/run", {
method: "POST",
headers: { "Content-Type": "application/json" },
body: JSON.stringify({ period }),
});
const data = await res.json();
if (!res.ok) return alert(data.error);
loadState();
});
document.getElementById("disburseBtn").addEventListener("click", async () => {
const period = document.getElementById("periodInput").value || "2026-12";
const res = await fetch("/api/payroll/disburse", {
method: "POST",
headers: { "Content-Type": "application/json" },
body: JSON.stringify({ period }),
});
const data = await res.json();
if (!res.ok) return alert(data.error);
loadState();
});
document.getElementById("addEmpBtn").addEventListener("click", async () => {
const res = await fetch("/api/employees", {
method: "POST",
headers: { "Content-Type": "application/json" },
body: JSON.stringify({
fullName: document.getElementById("eName").value,
role: document.getElementById("eRole").value,
kraPin: document.getElementById("ePin").value,
phone: document.getElementById("ePhone").value,
basicSalaryKes: document.getElementById("eBasic").value,
allowancesKes: document.getElementById("eAllow").value,
}),
});
const data = await res.json();
if (!res.ok) return alert(data.error);
document.getElementById("eName").value = "";
document.getElementById("ePin").value = "";
document.getElementById("eBasic").value = "";
loadState();
});
recalcPreview();
loadState();
});
`;
fs.writeFileSync('public/index.html', html);
fs.writeFileSync('public/app.js', appJs);
console.log('Generated PesaPayroll KE UI');

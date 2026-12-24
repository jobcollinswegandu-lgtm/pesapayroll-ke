const fmt = (n) => "KES " + Number(n || 0).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { calculateKenyaPayslip, validateKraPin, normalizeKenyanPhone } from './payroll-calc.js';

export class PayrollStore {
  constructor(filePath = path.resolve('data/payroll.json')) {
    this.filePath = filePath;
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    this.state = this.#load();
  }

  #load() {
    if (!fs.existsSync(this.filePath)) {
      return {
        company: {
          name: 'Savannah Tech & Logistics Ltd',
          kraPin: 'P051889900K',
          nssfEmployerNo: 'NSSF-2026-8841',
          shifEmployerNo: 'SHIF-KE-44102',
          paybillOrTill: '522522',
        },
        employees: [
          {
            id: 'emp-001',
            staffNo: 'STF-001',
            fullName: 'Brian Kamau Njoroge',
            role: 'Operations Manager',
            kraPin: 'A004512389M',
            phone: '254712345678',
            nssfNo: '102938475',
            shifNo: 'SHF-99881',
            basicSalaryKes: 95000,
            allowancesKes: 15000,
            helbDeductionKes: 3500,
            saccoDeductionKes: 5000,
            active: true,
          },
          {
            id: 'emp-002',
            staffNo: 'STF-002',
            fullName: 'Faith Akinyi Otieno',
            role: 'Senior Accountant',
            kraPin: 'A008812344P',
            phone: '254722987654',
            nssfNo: '102938476',
            shifNo: 'SHF-99882',
            basicSalaryKes: 75000,
            allowancesKes: 10000,
            helbDeductionKes: 0,
            saccoDeductionKes: 4000,
            active: true,
          },
          {
            id: 'emp-003',
            staffNo: 'STF-003',
            fullName: 'Kevin Mutua Musyoka',
            role: 'Field Sales Representative',
            kraPin: 'A009123455W',
            phone: '254794627575',
            nssfNo: '102938477',
            shifNo: 'SHF-99883',
            basicSalaryKes: 38000,
            allowancesKes: 7000,
            helbDeductionKes: 1500,
            saccoDeductionKes: 0,
            active: true,
          },
        ],
        payslips: new Array(),
      };
    }
    const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
    parsed.employees ||= new Array();
    parsed.payslips ||= new Array();
    return parsed;
  }

  #save() {
    const tmp = this.filePath + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2));
    fs.renameSync(tmp, this.filePath);
  }

  getCompany() {
    return this.state.company;
  }

  updateCompany(patch) {
    this.state.company = { ...this.state.company, ...patch };
    this.#save();
    return this.state.company;
  }

  listEmployees() {
    return this.state.employees;
  }

  addEmployee(input) {
    const pinCheck = validateKraPin(input.kraPin);
    if (!pinCheck.valid) throw new Error('Valid Employee KRA PIN required (e.g. A001234567Z)');
    const phone = normalizeKenyanPhone(input.phone);
    const basicSalaryKes = Math.round(Number(input.basicSalaryKes) * 100) / 100;
    if (!Number.isFinite(basicSalaryKes) || basicSalaryKes <= 0) {
      throw new Error('Basic salary must be a positive KES amount');
    }

    const emp = {
      id: crypto.randomUUID(),
      staffNo: 'STF-' + String(this.state.employees.length + 1).padStart(3, '0'),
      fullName: String(input.fullName || '').trim(),
      role: String(input.role || 'Staff').trim(),
      kraPin: pinCheck.normalized,
      phone,
      nssfNo: String(input.nssfNo || 'NSSF-' + Date.now().toString().slice(-6)).trim(),
      shifNo: String(input.shifNo || 'SHF-' + Date.now().toString().slice(-5)).trim(),
      basicSalaryKes,
      allowancesKes: Math.max(0, Math.round((Number(input.allowancesKes) || 0) * 100) / 100),
      helbDeductionKes: Math.max(0, Math.round((Number(input.helbDeductionKes) || 0) * 100) / 100),
      saccoDeductionKes: Math.max(0, Math.round((Number(input.saccoDeductionKes) || 0) * 100) / 100),
      active: true,
    };
    if (!emp.fullName) throw new Error('Employee full name is required');
    this.state.employees.push(emp);
    this.#save();
    return emp;
  }

  runMonthlyPayroll(month) {
    const period = month && /^\d{4}-\d{2}$/.test(month)
      ? month
      : new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 7);

    const activeStaff = this.state.employees.filter((e) => e.active);
    if (activeStaff.length === 0) throw new Error('No active employees to process');

    const created = new Array();
    for (const emp of activeStaff) {
      const calc = calculateKenyaPayslip({
        basicSalaryKes: emp.basicSalaryKes,
        allowancesKes: emp.allowancesKes,
        helbDeductionKes: emp.helbDeductionKes,
        saccoDeductionKes: emp.saccoDeductionKes,
      });

      const existingIdx = this.state.payslips.findIndex((p) => p.employeeId === emp.id && p.period === period);
      const slip = {
        id: existingIdx >= 0 ? this.state.payslips[existingIdx].id : crypto.randomUUID(),
        slipNo: 'PAY-' + period.replace('-', '') + '-' + emp.staffNo,
        period,
        employeeId: emp.id,
        staffNo: emp.staffNo,
        fullName: emp.fullName,
        role: emp.role,
        kraPin: emp.kraPin,
        phone: emp.phone,
        nssfNo: emp.nssfNo,
        shifNo: emp.shifNo,
        calc,
        disbursed: existingIdx >= 0 ? this.state.payslips[existingIdx].disbursed : false,
        mpesaB2cRef: existingIdx >= 0 ? this.state.payslips[existingIdx].mpesaB2cRef : null,
        generatedAt: new Date().toISOString(),
      };

      if (existingIdx >= 0) {
        this.state.payslips[existingIdx] = slip;
      } else {
        this.state.payslips.unshift(slip);
      }
      created.push(slip);
    }

    this.#save();
    return { period, count: created.length, payslips: created };
  }

  disburseAllMpesaB2C(period) {
    let count = 0;
    for (const slip of this.state.payslips) {
      if (slip.period === period && !slip.disbursed) {
        slip.disbursed = true;
        slip.mpesaB2cRef = 'B2C' + crypto.randomBytes(4).toString('hex').toUpperCase();
        slip.disbursedAt = new Date().toISOString();
        count += 1;
      }
    }
    this.#save();
    return { period, disbursedCount: count };
  }

  listPayslips(period) {
    if (!period) return this.state.payslips;
    return this.state.payslips.filter((p) => p.period === period);
  }

  findPayslip(id) {
    return this.state.payslips.find((p) => p.id === id || p.slipNo === id) || null;
  }

  getEmployeeP9(employeeId, year) {
    const emp = this.state.employees.find((e) => e.id === employeeId || e.staffNo === employeeId);
    if (!emp) return null;
    const yr = year && /^\d{4}$/.test(year) ? year : '2026';
    const slips = this.state.payslips
      .filter((p) => p.employeeId === emp.id && p.period.startsWith(yr + '-'))
      .sort((a, b) => a.period.localeCompare(b.period));

    const round = (n) => Math.round(n * 100) / 100;
    const totals = {
      grossPayKes: round(slips.reduce((s, p) => s + p.calc.grossPayKes, 0)),
      nssfEmployeeKes: round(slips.reduce((s, p) => s + p.calc.nssfEmployeeKes, 0)),
      shifKes: round(slips.reduce((s, p) => s + p.calc.shifKes, 0)),
      housingLevyEmployeeKes: round(slips.reduce((s, p) => s + p.calc.housingLevyEmployeeKes, 0)),
      taxablePayKes: round(slips.reduce((s, p) => s + p.calc.taxablePayKes, 0)),
      personalReliefKes: round(slips.reduce((s, p) => s + p.calc.personalReliefKes, 0)),
      payeKes: round(slips.reduce((s, p) => s + p.calc.payeKes, 0)),
      netPayKes: round(slips.reduce((s, p) => s + p.calc.netPayKes, 0)),
    };

    return { year: yr, employee: emp, months: slips, totals };
  }

  getPeriodSummary(period) {
    const p = period || new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 7);
    const slips = this.listPayslips(p);
    const round = (n) => Math.round(n * 100) / 100;

    const grossKes = round(slips.reduce((s, x) => s + x.calc.grossPayKes, 0));
    const netPayKes = round(slips.reduce((s, x) => s + x.calc.netPayKes, 0));
    const payeKes = round(slips.reduce((s, x) => s + x.calc.payeKes, 0));
    const nssfTotalKes = round(slips.reduce((s, x) => s + x.calc.nssfEmployeeKes + x.calc.nssfEmployerKes, 0));
    const shifKes = round(slips.reduce((s, x) => s + x.calc.shifKes, 0));
    const housingLevyTotalKes = round(slips.reduce((s, x) => s + x.calc.housingLevyEmployeeKes + x.calc.housingLevyEmployerKes, 0));
    const totalStatutoryRemittanceKes = round(payeKes + nssfTotalKes + shifKes + housingLevyTotalKes);

    const [y, m] = p.split('-').map(Number);
    const due9th = new Date(Date.UTC(y, m, 9)).toISOString().slice(0, 10);

    return {
      period: p,
      statutoryDueDate: due9th,
      activeEmployees: this.state.employees.filter((e) => e.active).length,
      processedSlips: slips.length,
      disbursedSlips: slips.filter((x) => x.disbursed).length,
      grossKes,
      netPayKes,
      payeKes,
      nssfTotalKes,
      shifKes,
      housingLevyTotalKes,
      totalStatutoryRemittanceKes,
    };
  }
}

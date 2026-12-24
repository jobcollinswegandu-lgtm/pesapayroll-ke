const KRA_PIN_REGEX = /^[AP]\d{9}[A-Z]$/i;

export function validateKraPin(pin) {
  const clean = String(pin || '').trim().toUpperCase();
  return { valid: KRA_PIN_REGEX.test(clean), normalized: clean };
}

export function normalizeKenyanPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.startsWith('254') && digits.length === 12) return digits;
  if (digits.startsWith('0') && digits.length === 10) return '254' + digits.slice(1);
  if ((digits.startsWith('7') || digits.startsWith('1')) && digits.length === 9) return '254' + digits;
  throw new Error('Invalid Kenyan phone number');
}

export function calculateKenyaPayslip({
  basicSalaryKes,
  allowancesKes = 0,
  helbDeductionKes = 0,
  saccoDeductionKes = 0,
  taxExempt = false,
}) {
  const basic = Math.max(0, Math.round(Number(basicSalaryKes) * 100) / 100);
  const allowances = Math.max(0, Math.round(Number(allowancesKes) * 100) / 100);
  const grossPayKes = Math.round((basic + allowances) * 100) / 100;

  if (grossPayKes <= 0) {
    throw new Error('Gross salary must be greater than KES 0');
  }

  const round = (n) => Math.round(n * 100) / 100;

  // 1. NSSF (Tier I up to KES 8,000 @ 6% = 480; Tier II 8,001 to 72,000 @ 6% = max 3,840 -> max 4,320)
  const tier1Pensionable = Math.min(grossPayKes, 8000);
  const tier2Pensionable = Math.max(0, Math.min(grossPayKes, 72000) - 8000);
  const nssfEmployeeKes = round((tier1Pensionable + tier2Pensionable) * 0.06);
  const nssfEmployerKes = nssfEmployeeKes;

  // 2. SHIF (Social Health Insurance Fund: 2.75% of gross pay, min KES 300)
  const shifKes = round(Math.max(300, grossPayKes * 0.0275));

  // 3. Affordable Housing Levy (1.5% employee + 1.5% employer matched)
  const housingLevyEmployeeKes = round(grossPayKes * 0.015);
  const housingLevyEmployerKes = housingLevyEmployeeKes;

  // 4. Allowable pre-tax deductions (NSSF + SHIF + Housing Levy are tax-deductible under Kenyan Finance Act)
  const taxablePayKes = round(Math.max(0, grossPayKes - nssfEmployeeKes - shifKes - housingLevyEmployeeKes));

  // 5. Progressive Monthly PAYE Brackets (Kenya)
  let grossTax = 0;
  if (!taxExempt && taxablePayKes > 0) {
    let remaining = taxablePayKes;
    const bands = [
      { limit: 24000, rate: 0.10 },
      { limit: 8333, rate: 0.25 },
      { limit: 467667, rate: 0.30 },
      { limit: 300000, rate: 0.325 },
      { limit: Infinity, rate: 0.35 },
    ];
    for (const band of bands) {
      if (remaining <= 0) break;
      const chunk = Math.min(remaining, band.limit);
      grossTax += chunk * band.rate;
      remaining -= chunk;
    }
  }

  const personalReliefKes = taxExempt ? 0 : Math.min(2400, round(grossTax));
  const payeKes = taxExempt ? 0 : round(Math.max(0, grossTax - personalReliefKes));

  const helb = Math.max(0, round(Number(helbDeductionKes) || 0));
  const sacco = Math.max(0, round(Number(saccoDeductionKes) || 0));

  const totalDeductionsKes = round(nssfEmployeeKes + shifKes + housingLevyEmployeeKes + payeKes + helb + sacco);
  const netPayKes = round(Math.max(0, grossPayKes - totalDeductionsKes));
  const totalEmployerCostKes = round(grossPayKes + nssfEmployerKes + housingLevyEmployerKes);

  return {
    basicSalaryKes: basic,
    allowancesKes: allowances,
    grossPayKes,
    nssfEmployeeKes,
    nssfEmployerKes,
    shifKes,
    housingLevyEmployeeKes,
    housingLevyEmployerKes,
    taxablePayKes,
    grossTaxKes: round(grossTax),
    personalReliefKes,
    payeKes,
    helbDeductionKes: helb,
    saccoDeductionKes: sacco,
    totalDeductionsKes,
    netPayKes,
    totalEmployerCostKes,
  };
}

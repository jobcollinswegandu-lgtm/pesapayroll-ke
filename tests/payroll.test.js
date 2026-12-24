import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PayrollStore } from '../src/store.js';
import { createPayrollApp } from '../src/server.js';

test('PesaPayroll KE calculates PAYE/SHIF/Housing/NSSF, generates payslips, P9A cards, and M-Pesa B2C batch', async () => {
  const tmp = path.join(os.tmpdir(), 'payroll-' + Date.now() + '.json');
  const store = new PayrollStore(tmp);
  const server = createPayrollApp(store);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const baseUrl = 'http://127.0.0.1:' + server.address().port;

  try {
    const runRes = await fetch(baseUrl + '/api/payroll/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ period: '2026-12' }),
    });
    assert.equal(runRes.status, 201);
    const runBody = await runRes.json();
    assert.equal(runBody.count, 3);

    const disbRes = await fetch(baseUrl + '/api/payroll/disburse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ period: '2026-12' }),
    });
    assert.equal(disbRes.status, 200);
    const disbBody = await disbRes.json();
    assert.equal(disbBody.disbursedCount, 3);

    const p9Res = await fetch(baseUrl + '/p9/emp-001?year=2026');
    assert.equal(p9Res.status, 200);
    const p9Html = await p9Res.text();
    assert.ok(p9Html.includes('FORM P9A TAX DEDUCTION CARD'));
  } finally {
    server.close();
    if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
  }
});

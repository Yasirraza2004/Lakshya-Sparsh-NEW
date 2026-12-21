import test from 'node:test';
import assert from 'node:assert/strict';
import { getFinancialYearStart, fyDates, normalizeTaxActivity, filterTaxActivity, summarizeTaxActivity, taxActivityByCategory, activityForRange, csvForTaxActivity } from '../src/ClientDashboard/taxReportUtils.js';

test('Indian financial year runs April through March', () => {
  assert.equal(getFinancialYearStart('2026-03-31'), 2025);
  assert.equal(getFinancialYearStart('2026-04-01'), 2026);
  assert.deepEqual(fyDates(2026), { from: '2026-04-01', to: '2027-03-31' });
});

test('counts only confirmed recorded flows; never calculates capital gains from prices', () => {
  const rows = normalizeTaxActivity([
    { id: '1', date: '2026-10-01', fund: 'A', type: 'SIP Purchase', status: 'Completed', amount: 5000 },
    { id: '2', date: '2026-10-02', fund: 'A', type: 'Redemption', status: 'Completed', amount: 3500 },
    { id: '3', date: '2026-10-03', fund: 'B', type: 'Purchase', status: 'Pending', amount: 2000 },
    { id: '4', date: '2025-10-04', fund: 'B', type: 'Purchase', status: 'Completed', amount: 999 },
    { id: '5', date: '2026-02-30', fund: 'B', type: 'Purchase', status: 'Completed', amount: 750 },
  ], [{ name: 'A', category: 'Equity' }, { name: 'B', category: 'Debt' }]);
  const filtered = filterTaxActivity(rows, { from: '2026-04-01', to: '2027-03-31' });
  assert.equal(filtered.length, 3);
  assert.deepEqual(summarizeTaxActivity(filtered), { records: 3, confirmedRecords: 2, inflowCount: 1, outflowCount: 1, inflows: 5000, outflows: 3500 });
  assert.equal(taxActivityByCategory(filtered).length, 1);
  assert.equal(activityForRange(filtered, '2026-04-01', '2027-03-31', true)[6].amount, 5000);
  assert.equal(filterTaxActivity(rows, { from: '2027-03-31', to: '2026-04-01' }).length, 0);
});

test('custom range across multiple financial years includes all visible rows in chart', () => {
  const rows = normalizeTaxActivity([
    {date:'2025-04-01',type:'Purchase',status:'Completed',amount:1000},
    {date:'2026-11-01',type:'Purchase',status:'Completed',amount:2500},
    {date:'2027-01-01',type:'Purchase',status:'Completed',amount:700},
  ]);
  const filtered = filterTaxActivity(rows, { from: '2025-04-01', to: '2027-03-31' });
  const buckets = activityForRange(filtered, '2025-04-01', '2027-03-31');
  assert.equal(buckets.length, 24);
  assert.equal(buckets.reduce((sum, x) => sum + x.amount, 0), 4200);
});

test('CSV export lists unavailable gain explicitly and protects spreadsheet formulas', () => {
  const csv = csvForTaxActivity(normalizeTaxActivity([{ id: '=HYPERLINK(1)', date:'2026-10-10', fund:'A', type:'Purchase', status:'Completed', amount:100 }]));
  assert.match(csv, /Unavailable/);
  assert.match(csv, /'=HYPERLINK/);
});

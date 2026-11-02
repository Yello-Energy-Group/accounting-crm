import test from 'node:test';
import assert from 'node:assert/strict';
import { seed, metrics, forecast, margin, monthlyCost, calculateSalesTarget, changeStock, validateAllocation, availableCash, closePeriod, redLines, csv } from '../dist/domain.js';

test('profit bridge reconciles sample accounting figures', () => {
  const p = seed().periods[0], m = metrics(p);
  assert.equal(m.revenue, 148400);
  assert.equal(m.gross, 65700);
  assert.equal(m.expenses, 36580);
  assert.equal(m.net, 29120);
  p.otherIncome = 500; p.interest = 200;
  assert.equal(metrics(p).operating, 29120);
  assert.equal(metrics(p).net, 29420);
});
test('forecast adds only the remaining amounts to actual results', () => {
  const p = seed().periods[0], f = forecast(p);
  assert.equal(f.revenue, 180000);
  assert.equal(f.gross, 79700);
  assert.equal(f.expenses, 43000);
  assert.equal(f.net, 36700);
  p.forecast.otherIncome = 200; p.forecast.interest = 50;
  assert.equal(forecast(p).net, 36850);
});
test('zero revenue has no percentage margin', () => {
  assert.equal(margin(0, 0), null);
  assert.equal(margin(-100, 0), null);
});
test('sales target methods use explicit planning inputs', () => {
  assert.equal(calculateSalesTarget({ method: 'manual', manual: 180000 }, 35780), 180000);
  assert.equal(calculateSalesTarget({ method: 'volume', units: 60, averageSale: 3000 }, 35780), 180000);
  assert.equal(calculateSalesTarget({ method: 'daily', dailySales: 9000, tradingDays: 20 }, 35780), 180000);
  assert.equal(calculateSalesTarget({ method: 'profit', desiredProfit: 30000, gpMargin: 40 }, 35780), 164450);
});
test('cost-based targets track cost changes and reject undefined margins', () => {
  const plan = { method: 'profit', desiredProfit: 30000, gpMargin: 40 };
  assert.equal(calculateSalesTarget(plan, 40000), 175000);
  assert.throws(() => calculateSalesTarget({ ...plan, gpMargin: 0 }, 35780), /inputs/);
  assert.throws(() => calculateSalesTarget({ ...plan, gpMargin: 101 }, 35780), /inputs/);
  assert.throws(() => calculateSalesTarget({ method: 'daily', dailySales: 9000, tradingDays: 32 }, 35780), /inputs/);
  assert.throws(() => calculateSalesTarget({ method: 'manual', manual: NaN }, 35780), /inputs/);
});
test('recurring costs normalise consistently without double counting annual amounts', () => {
  assert.equal(monthlyCost(120, 'Weekly'), 520);
  assert.equal(monthlyCost(1200, 'Yearly'), 100);
  assert.equal(monthlyCost(300, 'Quarterly'), 100);
  assert.equal(monthlyCost(100, 'Monthly'), 100);
});
test('stock issue cannot consume reserved units or use fractional quantities', () => {
  const item = { onHand: 18, reserved: 10 };
  assert.equal(changeStock(item, 'Issue', 8), 10);
  assert.equal(changeStock(item, 'Receive', 5), 23);
  assert.throws(() => changeStock(item, 'Issue', 9), /reserved/);
  assert.throws(() => changeStock(item, 'Receive', 1.5), /whole/);
  assert.throws(() => changeStock(item, 'invalid', 2), /valid/);
});
test('cash allocation cannot exceed unallocated cash', () => {
  const state = seed();
  assert.equal(availableCash(state), 23900);
  assert.doesNotThrow(() => validateAllocation(state, 23900));
  assert.throws(() => validateAllocation(state, 23900.01), /exceeds/);
  assert.throws(() => validateAllocation(state, -1), /greater/);
  assert.throws(() => validateAllocation(state, NaN), /greater/);
});
test('month close requires checks and notes and copies immutable totals', () => {
  const p = seed().periods[0];
  assert.throws(() => closePeriod(p, 'Reviewed', '2026-11-02'), /check/);
  for (const key in p.checks) p.checks[key] = true;
  assert.throws(() => closePeriod(p, ' ', '2026-11-02'), /note/);
  const snapshot = closePeriod(p, ' Reviewed ', '2026-11-02');
  assert.equal(snapshot.actual.net, 29120);
  assert.equal(snapshot.note, 'Reviewed');
  p.revenue = 1; p.target = 1;
  assert.equal(snapshot.actual.revenue, 148400);
  assert.equal(snapshot.target, 180000);
  p.status = 'closed';
  assert.throws(() => closePeriod(p, 'Reviewed', '2026-11-02'), /already/);
});
test('red line tags follow budgets, target, stock availability and GP threshold', () => {
  const state = seed(), p = state.periods[0];
  assert.equal(redLines(state, p).length, 4);
  p.target = 200000; state.thresholds.gp = 50;
  assert.ok(redLines(state, p).some(f => f.id === 'target'));
  assert.ok(redLines(state, p).some(f => f.id === 'gp'));
  state.inventory.find(i => i.id === 'SKU-003').onHand = 100;
  assert.ok(!redLines(state, p).some(f => f.id === 'stock-SKU-003'));
});
test('CSV escapes quotes and neutralises formula-like text', () => {
  assert.equal(csv([['a,b', 'say "hello"', '=HYPERLINK()', -30]]), '"a,b","say ""hello""","\'=HYPERLINK()","-30"');
});

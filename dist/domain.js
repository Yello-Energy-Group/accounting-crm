import { stockPosition } from './inventory-domain.js';
export const VERSION = 1;
export const money = n => new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 }).format(n);
export const preciseMoney = n => new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' }).format(n);
export const round = n => Math.round((n + Number.EPSILON) * 100) / 100;
export const monthlyCost = (amount, frequency) => round(amount * ({ Weekly: 52 / 12, Monthly: 1, Quarterly: 1 / 3, Yearly: 1 / 12 }[frequency] ?? 1));
export function calculateSalesTarget(plan, runningCosts) {
  const valid = value => Number.isFinite(value) && value >= 0;
  if (plan.method === 'manual' && valid(plan.manual)) return round(plan.manual);
  if (plan.method === 'volume' && valid(plan.units) && valid(plan.averageSale)) return round(plan.units * plan.averageSale);
  if (plan.method === 'daily' && valid(plan.dailySales) && Number.isInteger(plan.tradingDays) && plan.tradingDays > 0 && plan.tradingDays <= 31) return round(plan.dailySales * plan.tradingDays);
  if (plan.method === 'profit' && valid(runningCosts) && valid(plan.desiredProfit) && Number.isFinite(plan.gpMargin) && plan.gpMargin > 0 && plan.gpMargin <= 100) return round((runningCosts + plan.desiredProfit) / (plan.gpMargin / 100));
  throw new Error('Check the calculation inputs. GP margin must be above 0% and no more than 100%; trading days must be 1–31.');
}
export const margin = (profit, revenue) => revenue === 0 ? null : profit / revenue * 100;
export function metrics(period) {
  const expenses = round(period.expenses.reduce((s, e) => s + e.actual, 0));
  const gross = round(period.revenue - period.directCosts);
  const operating = round(gross - expenses);
  const net = round(operating + period.otherIncome - period.interest);
  return { revenue: period.revenue, direct: period.directCosts, gross, expenses, operating, net, gpMargin: margin(gross, period.revenue), netMargin: margin(net, period.revenue) };
}
export function forecast(period) {
  const actual = metrics(period);
  const revenue = round(actual.revenue + period.forecast.revenue);
  const gross = round(actual.gross + period.forecast.revenue - period.forecast.directCosts);
  const expenses = round(actual.expenses + period.forecast.expenses);
  const net = round(gross - expenses + period.otherIncome - period.interest + period.forecast.otherIncome - period.forecast.interest);
  return { revenue, gross, expenses, net, gpMargin: margin(gross, revenue), netMargin: margin(net, revenue) };
}
export const availableCash = state => round(state.cashBalance - state.allocations.reduce((s, a) => s + a.amount, 0));
export function validateAllocation(state, amount) {
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('Enter an amount greater than zero.');
  if (amount > availableCash(state)) throw new Error('This allocation exceeds the unallocated cash.');
}
export function changeStock(item, type, quantity) {
  if (!Number.isInteger(quantity) || quantity <= 0) throw new Error('Enter a positive whole quantity.');
  if (!['Receive', 'Issue', 'Return', 'Write-off'].includes(type)) throw new Error('Choose a valid movement type.');
  const next = item.onHand + (['Receive', 'Return'].includes(type) ? quantity : -quantity);
  if (next < item.reserved) throw new Error('This movement would use stock reserved for orders.');
  return next;
}
export function closePeriod(period, note, now) {
  if (period.status === 'closed') throw new Error('This month is already closed.');
  if (!Object.values(period.checks).every(Boolean)) throw new Error('Complete every month-close check first.');
  if (!note.trim()) throw new Error('Add a review note before closing the month.');
  return { at: now, note: note.trim(), actual: structuredClone(metrics(period)), target: period.target, revision: period.snapshots.length + 1 };
}
export function redLines(state, period) {
  const m = metrics(period), f = forecast(period), result = [];
  if (m.gpMargin !== null && m.gpMargin < state.thresholds.gp) result.push({ id: 'gp', severity: 'Critical', title: 'Gross margin below threshold', detail: `${m.gpMargin.toFixed(1)}% actual GP margin · threshold ${state.thresholds.gp}%`, page: 'overview' });
  if (f.revenue < period.target) result.push({ id: 'target', severity: 'Watch', title: period.status === 'closed' ? 'Final sales below target' : 'Sales forecast below target', detail: `${money(period.target - f.revenue)} short of the monthly target`, page: 'targets' });
  period.expenses.filter(e => e.actual > e.budget).forEach(e => result.push({ id: 'expense-' + e.id, severity: 'Watch', title: e.name + ' over monthly budget', detail: `${money(e.actual - e.budget)} above the full-month budget`, page: 'overview' }));
  if(state.warehouse){state.warehouse.products.forEach(p=>{const s=stockPosition(state.warehouse,p.id);if(s.available<p.min||s.shortage>0)result.push({id:'stock-'+p.id,severity:'Watch',title:p.name+' needs stock review',detail:`${s.available} available · ${s.shortage} firm shortage · minimum ${p.min}`,page:'inventory'});});}
  else state.inventory.filter(i => i.onHand - i.reserved <= i.reorder).forEach(i => result.push({ id: 'stock-' + i.id, severity: 'Watch', title: i.name + ' is low on available stock', detail: `${i.onHand - i.reserved} available · reorder point ${i.reorder}`, page: 'inventory' }));
  return result;
}
export function csv(rows) {
  return rows.map(row => row.map(v => { let s = String(v ?? ''); if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replaceAll('"', '""') + '"'; }).join(',')).join('\r\n');
}
export function seed() {
  const expenses = [
    ['wages', 'People & administration', 18000, 18000], ['rent', 'Rent & premises', 5200, 5200],
    ['marketing', 'Marketing & advertising', 4600, 4000], ['software', 'Software & subscriptions', 1180, 1180],
    ['vehicles', 'Vehicles & travel', 2600, 2400], ['insurance', 'Insurance', 1800, 1800],
    ['utilities', 'Utilities', 1000, 1000], ['general', 'General & administration', 2200, 2200]
  ].map(([id, name, actual, budget]) => ({ id, name, actual, budget }));
  const period = (id, label, revenue, directCosts, factor, status = 'open') => ({ id, label, revenue, directCosts, expenses: expenses.map(e => ({ ...e, actual: round(e.actual * factor) })), otherIncome: 0, interest: 0, target: 180000, status, basis: 'Accrual', through: status === 'closed' ? 'Full month' : '23 Oct 2026 · partial month', forecast: { revenue: status === 'closed' ? 0 : 31600, directCosts: status === 'closed' ? 0 : 17600, expenses: status === 'closed' ? 0 : 6420, otherIncome: 0, interest: 0 }, checks: { source: status === 'closed', categories: status === 'closed', inventory: status === 'closed', review: status === 'closed' }, snapshots: [], note: '' });
  return {
    version: VERSION, selected: '2026-10', periods: [period('2026-10', 'October 2026', 148400, 82700, 1), period('2026-09', 'September 2026', 172500, 96600, 1.08, 'closed'), period('2026-08', 'August 2026', 164000, 95120, 1.04, 'closed')],
    runningCosts: expenses.map(e => ({ id: e.id, name: e.name, amount: e.budget, frequency: 'Monthly' })),
    inventory: [
      { id: 'SKU-001', name: 'Standard unit', category: 'Core products', location: 'Main warehouse', onHand: 86, reserved: 12, reorder: 20, cost: 185 },
      { id: 'SKU-002', name: 'Premium unit', category: 'Core products', location: 'Main warehouse', onHand: 34, reserved: 8, reorder: 15, cost: 320 },
      { id: 'SKU-003', name: 'Accessory kit', category: 'Accessories', location: 'Main warehouse', onHand: 18, reserved: 10, reorder: 15, cost: 42 },
      { id: 'SKU-004', name: 'Replacement pack', category: 'Spare parts', location: 'Main warehouse', onHand: 52, reserved: 4, reorder: 10, cost: 28 },
      { id: 'SKU-005', name: 'Service supplies', category: 'Consumables', location: 'Main warehouse', onHand: 9, reserved: 2, reorder: 10, cost: 65 }
    ], movements: [], cashBalance: 82400,
    allocations: [{ id: 'cash-1', name: 'Supplier commitments', category: 'Suppliers', amount: 28500 }, { id: 'cash-2', name: 'Operating reserve', category: 'Reserve', amount: 18000 }, { id: 'cash-3', name: 'Inventory replenishment', category: 'Inventory', amount: 12000 }],
    thresholds: { gp: 40 }, readNotifications: [],
    logs: [{ at: '2026-10-23T09:00:00+11:00', action: 'Demo workspace created', detail: 'Illustrative figures loaded. No accounting systems connected.', actor: 'Demo workspace' }]
  };
}

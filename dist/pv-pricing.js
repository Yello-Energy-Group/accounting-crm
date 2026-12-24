import {originalEquipment,equipmentCosts,equipmentChanged} from './pv-equipment.js';
// Pure pricing model. Currency is rounded at the same steps as PV - 27.
export const tiers = ['Full', 'Rep', 'Low'];
const cents = n => Math.round(n * 100) / 100;
const positive = n => Number.isFinite(n) && n > 0;
export function calculatePV(source, changes = {}) {
  const { commission, floor, crew, techRate, electricRate, materialRate, stcRate, zone } = source;
  if (![crew,techRate,electricRate,materialRate,stcRate,zone,floor].every(positive) ||
      !Number.isFinite(commission) || commission < 0 || commission + floor >= 100) throw Error('Check the PV cost and commission settings.');
  const done = new Map();
  for (const original of source.systems) {
    const baseline=source.equipment && originalEquipment(source,original);
    const eq=changes.equipment?.[original.id] ?? baseline;
    const s=eq ? {...original,...equipmentCosts(eq,original.phase)} : original;
    if(eq && s.actual!==original.actual){
      if(s.actual<original.kw || s.actual>original.actual+eq.panel.watts/1000)throw Error('Check the panel quantity for this system size.');
      s.techDays=Math.ceil(s.actual/15)+(s.actual>=30?1:0);
      s.elecDays=Math.ceil(s.actual/30);
    }
    const {actual, bill, panels, inverter, rack, techDays, elecDays, res} = s;
    if (done.has(s.id) || ![actual,bill,panels,inverter,rack,techDays,elecDays].every(positive)) throw Error('Missing or duplicate PV inputs.');
    const stock = cents(panels + inverter + rack);
    const material = Math.round(actual * materialRate);
    const tech = crew * techRate * techDays, electrical = electricRate * elecDays;
    const lift = res ? 0 : source.lift;
    const grid = res ? 0 : actual >= source.gridThreshold ? source.gridLarge : source.grid;
    const direct = cents(stock + material + tech + electrical + lift + grid);
    const count = Math.floor(Math.round(actual * zone * (actual > 100 ? source.midYears : source.years) * 1e9) / 1e9);
    const credit = cents(count * stcRate), cost = cents(direct - credit);
    if (!positive(cost)) throw Error('Check project costs and STC settings.');
    const breakEven = Math.ceil(cost / (100 - commission) - 1e-9) * 100;
    const minGP = !res && (original.kw ?? actual) === 10 ? source.commercialMin : 0;
    const minimum = Math.max(Math.ceil(cost / (100 - commission - floor) - 1e-9),
      Math.ceil((cost + minGP) / (100 - commission) - 1e-9)) * 100;
    const parent = done.get(s.parent);
    if (s.parent && !parent) throw Error('Missing linked PV size.');
    const rates = parent ? parent.quotes.map(q =>
      (q.price + (s.rule === 'upgrade' ? source.upgrade : inverter - parent.inverter)) / bill
    ) : (changes[s.id] ?? s.rates);
    if (!Array.isArray(rates) || rates.length !== 3 || !rates.every(positive) ||
        rates[0] < rates[1] || rates[1] < rates[2]) throw Error('Use positive rates in descending order from Full to Low.');
    const quotes = rates.map(rate => {
      const base = cents(rate * bill);
      const rounded = Math.round(base / 100) * 100;
      const price = Math.max(rounded, minimum);
      const fee = cents(price * commission / 100);
      const gp = cents(price - cost - fee);
      if (!positive(price) || !Number.isSafeInteger(price * 100) || gp * 100 < floor * price || gp < minGP) throw Error('Price fails the minimum GP check.');
      return {rate,base,price,fee,gp,margin:gp/price,perKW:gp/actual,raised:price>rounded};
    });
    const flags = [];
    if(baseline && equipmentChanged(eq,baseline) && (s.actual!==original.actual || ['panel','inverter','kit','rail'].some(k=>eq[k].model!==baseline[k].model)))flags.push('Check design');
    if (actual > 100) flags.push('Review STC');
    if (elecDays < Math.ceil(actual / 30)) flags.push('Check days');
    if (quotes.some(q => q.raised)) flags.push('GP floor');
    if (quotes[2].gp < s.target) flags.push('GP target');
    done.set(s.id, {...s,stock,material,tech,electrical,lift,grid,direct,count,credit,cost,breakEven,minimum,quotes,flags});
  }
  return [...done.values()];
}

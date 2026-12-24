import {calculatePV} from './pv-pricing.js';
import {storageRows} from './ci-view.js';

// Use only the local price registers. No spreadsheet imports or synchronisation.
export function commercialRows(source,brand,changes={}){
  const storage=source.storage;
  if(!storage||storage.commission!==source.commission)throw Error('Check C&I commissions.');
  const solar=calculatePV(source,changes).filter(s=>!s.res);
  const rows=[];
  const cents=n=>Math.round(n*100)/100;
  for(const bat of storageRows(storage,brand)){
    const inv=bat.kw;
    for(const pv of solar){
      if(pv.actual<inv || pv.actual*3>4*inv)continue;
      const cost=cents(pv.cost+bat.cost);
      const quotes=pv.quotes.map((q,i)=>{
        const price=q.price+bat.quotes[i].price;
        const fee=cents(price*source.commission/100);
        const gp=cents(price-cost-fee);
        return {price,fee,gp,margin:gp/price};
      });
      const flags=[...pv.flags];
      if(quotes.some(q=>!Number.isFinite(q.margin)||q.margin<.2))flags.push('Review GP');
      const hold=pv.actual>100||flags.some(f=>['Review STC','Check design','Review GP'].includes(f));
      if(hold&&!flags.includes('Review STC')&&pv.actual>100)flags.push('Review STC');
      rows.push({inv,kw:pv.kw,kwh:bat.kwh,cost,quotes,flags,hold,model:bat.model,
        updated:Math.max(storage.createdAt,source.createdAt,changes.updatedAt?.[pv.id]||0),
        breakEven:Math.ceil(cost/(100-source.commission)-1e-9)*100});
    }
  }
  return rows.sort((a,b)=>a.inv-b.inv||a.kw-b.kw||a.kwh-b.kwh);
}

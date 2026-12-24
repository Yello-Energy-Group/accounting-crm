// Exact product costs are frozen on confirmation. Source changes are reviewed in the editor.
const cents=n=>Math.round(n*100)/100;
const norm=s=>String(s||'').trim().toUpperCase();
export function product(row,origin){
  const {model,brand,price,size,category,series}=row;
  if(!model||!brand||!Number.isFinite(price)||price<=0)return null;
  const item={model,brand,price,size,origin};
  if(/^panels?$/i.test(category)&&/^\d+\s*W$/i.test(size))return {...item,kind:'panel',watts:parseInt(size)};
  const inv=String(size).match(/^([\d.]+)\s*(?:kw)?[- ]([13])P$/i);
  if(/grid[ -]?tied/i.test(category)&&inv)return {...item,kind:'inverter',phase:Number(inv[2]),rating:Number(inv[1])};
  if(!/rack/i.test(category))return null;
  if(/^rail$/i.test(series))return {...item,kind:'rail'};
  if(/^(tin|tile) kit$/i.test(series)&&/^\d+ panels?$/i.test(size)&&parseInt(size)>0)return {...item,kind:'kit',series,capacity:parseInt(size)};
  return null;
}
export const sameModel=(a,b)=>norm(a.model)===norm(b.model)&&norm(a.brand)===norm(b.brand)&&a.kind===b.kind;
export function inventoryChoices(source,warehouse){
  const choices=source.equipment.catalog.map(x=>product(x,'Inventory snapshot')).filter(Boolean);
  const rows=new Map((warehouse?.catalogueReview||[]).map(row=>[row.sourceRef,row]));
  for(const entry of warehouse?.products||[]){
    const row=rows.get(entry.catalogueSource);
    if(!row||norm(row.model)!==norm(entry.model)||norm(row.brand)!==norm(entry.brand))continue;
    const item=product(row,'CRM inventory');
    const index=choices.findIndex(c=>norm(c.model)===norm(row.model)&&norm(c.brand)===norm(row.brand));
    if(entry.obsolete||!item){if(index>=0)choices.splice(index,1);continue}
    if(index>=0)choices[index]=item;else choices.push(item);
  }
  return choices;
}
export function originalEquipment(source,s){
  const data=source.equipment;
  const get=model=>product(data.catalog.find(c=>c.model===model),'Inventory snapshot');
  const panel=get(s.res?data.residentialPanel:data.commercialPanel);
  return {panel,count:Math.round(s.actual*1000/panel.watts),inverter:get(data.inverters[s.id]),rail:get(data.rail),kit:get(s.res?data.tile:data.tin)};
}
export function equipmentCosts(eq,phase){
  const {panel,count,inverter,rail,kit}=eq;
  for(const kind of ['panel','inverter','rail','kit']){
    const item=eq[kind];
    if(item?.kind!==kind||!Number.isFinite(item.price)||item.price<=0)throw Error('Select a priced '+kind+'.');
  }
  if(!Number.isInteger(count)||count<1||count>1000||!panel.watts)throw Error('Enter a whole panel quantity from 1 to 1,000.');
  if(inverter.phase!==phase)throw Error('Check the inverter phase.');
  if(norm(kit.brand)!==norm(rail.brand)||!kit.capacity)throw Error('Select matching rails and mounting kits.');
  const rails=Math.ceil(count/2),kits=Math.ceil(count/kit.capacity);
  return {equipment:eq,actual:count*panel.watts/1000,rails,kits,panels:cents(count*panel.price),inverter:inverter.price,rack:cents(rail.price*rails+kit.price*kits)};
}
export function equipmentChanged(a,b){
  return a.count!==b.count||['panel','inverter','rail','kit'].some(k=>!sameModel(a[k],b[k])||a[k].price!==b[k].price||a[k].size!==b[k].size);
}

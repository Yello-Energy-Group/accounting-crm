export const INVENTORY_KEY='accounting-crm-inventory-v1';
export function withApprovedSuppliers(warehouse) {
  const tradeSuppliers = ['CES', 'Maxel', 'NES'];
  const names = ['OSW', 'Energy Spurt', 'Solar Juice', 'Go Solar', 'Sol Distribution', ...tradeSuppliers];
  for (const name of names) {
    let record = warehouse.suppliers.find(s => s.name.trim().toLowerCase() === name.toLowerCase());
    if (!record) {
      record = {id:'supplier-' + name.toLowerCase().replaceAll(' ', '-'), name, contact:'', terms:'', leadDays:null};
      warehouse.suppliers.push(record);
    }
    if (tradeSuppliers.includes(name)) {
      record.categories = [...new Set([...(record.categories || []), 'Electricals', 'Roofing Material'])];
    }
  }
  return warehouse;
}
export function emptyWarehouse(){return {version:1,revision:0,sequence:100,products:[],suppliers:[],batches:[],orders:[],holds:[],purchases:[],receipts:[],movements:[],quickIssues:[],counts:[],offers:[],audit:[],catalogueReview:[]};}
export function inventoryWorkspace(saved,legacy){
  if(saved?.version===1&&Array.isArray(saved.products)&&Array.isArray(saved.movements))return structuredClone(saved);
  // Preserve earlier manually entered warehouse work; do not inject sample opening stock.
  if(legacy?.version===1&&legacy.audit?.some(a=>a.actor!=='Migration'))return {...structuredClone(legacy),catalogueReview:legacy.catalogueReview||[],origin:'Recovered earlier prototype records'};
  return emptyWarehouse();
}
export function parseCatalogueReview(data){
  if(data?.format!=='inventory-catalogue-review-v1'||!Array.isArray(data.rows)||data.rows.length>5000)throw new Error('Choose a catalogue-review JSON file (up to 5,000 rows).');
  const ids=new Set();return data.rows.map(x=>{if(!x.sourceRef||ids.has(x.sourceRef))throw new Error('Catalogue source references must be unique.');ids.add(x.sourceRef);return {sourceRef:String(x.sourceRef).slice(0,240),category:String(x.category||'').slice(0,120),size:String(x.size||'').slice(0,120),brand:String(x.brand||'').slice(0,160),series:String(x.series||'').slice(0,160),model:String(x.model||'').slice(0,180),supplier:String(x.supplier||'').slice(0,180),price:typeof x.price==='number'&&Number.isFinite(x.price)&&x.price>=0?x.price:null,centsPerWatt:String(x.centsPerWatt??'').slice(0,60),updated:String(x.updated||'').slice(0,40),sourceUrl:String(data.sourceUrl||'').slice(0,500)};});
}

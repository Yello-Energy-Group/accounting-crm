export const columns = ['Name','Status','Account Head','Account Category','Account Type','Gross Package','Superannuation','Fuel Levy','Total Package','Creation Date','Last Update'];
export const fields = [
 ['name','Name'],['status','Status',['Active','Inactive']],['head','Account Head'],
 ['category','Account Category',['Direct Cost','Operating Cost']],['type','Account Type',['Fixed','Variable']],
 ['base','Base before recorded increases','money'],['rate','Super rate (%)','money'],['fuel','Annual fuel levy','money'],
 ['fuelDate','Fuel effective date','date'],['joined','Date joined','date'],['joining','Joining salary','money'],
 ['contract','Employment contract URL','url']
];
export const round = n=>Math.round((n+Number.EPSILON)*100)/100;
export function amounts(r){
 const superPay=round(r.base*r.rate/100);
 return {superPay,total:round(r.base+superPay+r.fuel)};
}
export function parseRow(input){
 const row={};
 for(const [key,label,type] of fields){
   const value=String(input[key]??'').trim();
   if(!value && !['joining','increase','effective','joined','contract','tax','fuelDate'].includes(key))throw Error(label+' is required.');
   if(Array.isArray(type)&&!type.includes(value))throw Error('Check '+label);
   if(type==='money'&&value&&(!/^\d{1,8}(\.\d{1,2})?$/.test(value)||(key==='rate'&&Number(value)>100)))throw Error('Check '+label);
   if(type==='date'&&value&&(!/^\d{4}-\d\d-\d\d$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value))throw Error('Check '+label);
   if(type==='url'&&value&&!/^https:\/\/[^\s/]+/i.test(value))throw Error('Use an HTTPS contract link.');
   row[key]=type==='money'&&value?Number(value):value;
 }
 return row;
}
export function importRows(source){
 const names=new Set();
 return source.trim().split(/\r?\n/).map(line=>{
   const cells=line.split('|');
   if(![8,10].includes(cells.length))throw Error('Use eight fields on each line.');
   const [name,base,fuel,joined,joining,increase,effective,rate,fuelDate,provisional]=cells;
   const row=parseRow({name,base,fuelDate,fuel,joined,joining,increase,effective,rate,status:'Active',head:'Wages',category:'Direct Cost',type:'Fixed'});
   if(increase&&!effective)throw Error('Provide both salary and date.');
   row.history=increase&&effective?[{day:effective,salary:Number(increase)}]:[];
   if(row.history.length){
     const h=row.history[0];
     if(!Number.isFinite(h.salary)||h.salary<=0||!Number.isFinite(Date.parse(h.day))||h.day<=joined)throw Error('Invalid increase.');
   }
   row.provisional=provisional==='pending';
   row.tax='';
   row.fuelTax='Excluded';
   if(names.has(row.name.toLowerCase()))throw Error('Duplicate name.');
   names.add(row.name.toLowerCase());
   return row;
 });
}

// Annual planning estimates, not PAYG withholding tables. ATO resident rates and LITO.
export function residentTax(gross,day){
 const x=Math.floor(gross);
 const band=(lo,hi)=>Math.max(0,Math.min(x,hi)-lo);
 const tax=band(18200,45000)*(day<'2027-07-01'?.15:.14)+band(45000,135000)*.30+
   band(135000,190000)*.37+Math.max(0,x-190000)*.45;
 const lito=Math.max(0,700-band(37500,45000)*.05-Math.max(0,x-45000)*.015);
 // Latest available single-person Medicare threshold for low-income estimates.
 const medicare=Math.min(.02*x,.10*Math.max(0,x-28011));
 return round(Math.max(0,tax-lito)+medicare);
}
export const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Australia/Sydney'}).format(new Date());
export function historyFor(r){
 if(r.history)return r.history;
 if(!r.effective||!r.increase||r.increase!==r.base)return [];
 return [{day:r.effective,salary:r.base}];
}
export function current(r,day=today()){
 const history=historyFor(r);
 const last=history.filter(h=>h.day<=day).at(-1);
 const next=history.find(h=>h.day>day);
 const base=last?.salary??r.base;
 const fuel=r.fuelDate && r.fuelDate>day?0:r.fuel;
 const taxable=base+(r.fuelTax==='Included'?fuel:0);
 const tax=residentTax(taxable,day);
 const difference=r.joining===''?'':round(base-r.joining);
 return {...r,base,fuel,history,last,next,tax,net:round(base+fuel-tax),difference,
   growth:r.joining?round(100*difference/r.joining):''};
}
export function addRaise(r,day,value){
 if(!/^\d{4}-\d\d-\d\d$/.test(day)||!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day||day<=r.joined)throw Error('Enter an effective date after the joining date.');
 const history=historyFor(r);
 if(history.some(h=>h.day===day))throw Error('This date already has a salary entry.');
 if(!/^\d{1,8}(\.\d{1,2})?$/.test(String(value))||Number(value)<=current(r,day).base)throw Error('Enter a new annual salary above the previous salary.');
 const next=history.find(h=>h.day>day);
 if(next&&Number(value)>=next.salary)throw Error('Check the later scheduled salary first.');
 return [...history,{day,salary:Number(value)}].sort((a,b)=>a.day.localeCompare(b.day));
}

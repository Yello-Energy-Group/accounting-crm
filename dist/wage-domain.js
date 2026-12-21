export const columns = ['Name','Employee ID','Position','Employment type','Status','Account Head','Account Category','Account Type','Gross Package','Superannuation','Fuel Levy','Total Package','Creation Date','Last Update'];
export const fields = [
 ['name','Name'],['position','Position'],['employment','Employment type',['Pending','Full-time','Part-time','Casual','Contractor']],['grade','Classification / level'],['status','Status',['Active','Inactive']],['head','Account Head'],
 ['category','Account Category',['Direct Cost','Operating Cost']],['type','Account Type',['Fixed','Variable']],
 ['base','Base before recorded increases','money'],['rate','Super rate (%)','money'],['fuel','Annual fuel levy','money'],
 ['fuelDate','Fuel effective date','date'],['joined','Date joined','date'],['joining','Joining salary','money'],
 ['contract','Employment contract URL','url'],
 ['companyCar','Company vehicle',['Pending','No','Taken home','Kept on site']],
 ['companyFuel','Vehicle fuel',['Pending','Company paid','Employee paid']],
 ['companyPhone','Company phone',['Pending','Provided','No']]
];
export const round = n=>Math.round((n+Number.EPSILON)*100)/100;
export function amounts(r){
 const superPay=round(r.base*r.rate/100);
 return {superPay,total:round(r.base+superPay+r.fuel)};
}
export function parseRow(input){
 const row={};
 for(const [key,label,type] of fields){
   const value=String(input[key]??(Array.isArray(type)?type[0]:'')).trim();
   if(!value && !['position','grade','joining','increase','effective','joined','contract','tax','fuelDate'].includes(key))throw Error(label+' is required.');
   if(Array.isArray(type)&&!type.includes(value))throw Error('Check '+label);
   if(type==='money'&&value&&(!/^\d{1,8}(\.\d{1,2})?$/.test(value)||(key==='rate'&&Number(value)>100)))throw Error('Check '+label);
   if(type==='date'&&value&&(!/^\d{4}-\d\d-\d\d$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value))throw Error('Check '+label);
   if(type==='url'&&value&&!/^https:\/\/[^\s/]+/i.test(value))throw Error('Use an HTTPS contract link.');
   row[key]=type==='money'&&value?Number(value):value;
 }
 return row;
}
export function importRows(source){
 const names=new Set(),ids=new Set();
 return source.trim().split(/\r?\n/).map(line=>{
   const cells=line.split('|');
   if(![8,10,13,14,17,18].includes(cells.length))throw Error('Use eight fields on each line.');
   const [name,base,fuel,joined,joining,increase,effective,rate,fuelDate,provisional,employeeId,position,employment,wageAccount,companyCar,companyFuel,companyPhone,update]=cells;
   const row=parseRow({name,position,employment,companyCar,companyFuel,companyPhone,base,fuelDate,fuel,joined,joining,increase,effective,rate,status:'Active',head:'Wages',category:'Direct Cost',type:'Fixed'});
   if(increase&&!effective)throw Error('Provide both salary and date.');
   row.history=increase&&effective?[{day:effective,salary:Number(increase)}]:[];
   if(row.history.length){
     const h=row.history[0];
     if(!Number.isFinite(h.salary)||h.salary<=0||!Number.isFinite(Date.parse(h.day))||h.day<=joined)throw Error('Invalid increase.');
   }
   if(employeeId&&!/^YEG-[0-9]{4,}$/.test(employeeId))throw Error('Invalid employee ID.');
   if(wageAccount){
     if(!/^\d{3,4}$/.test(wageAccount))throw Error('Invalid wage account.');
     row.wageAccount=wageAccount;
     row.legacyId=employeeId;
     row.employeeId='YEGEMP'+wageAccount.padStart(4,'0');
   }else row.employeeId=employeeId||crypto.randomUUID();
   row.provisional=provisional==='pending';
   if(update==='fuel-update')row.fuelUpdate=true;
   row.tax='';
   row.fuelTax='Excluded';
   if(names.has(row.name.toLowerCase()))throw Error('Duplicate name.');
   if(ids.has(row.employeeId))throw Error('Duplicate employee ID.');
   ids.add(row.employeeId);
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
 const medicare=medicareLevy(x);
 return round(Math.max(0,tax-lito)+medicare);
}
const medicareLevy=x=>round(Math.min(.02*x,.10*Math.max(0,x-28011)));
// ATO Schedule 1, Scale 2, from 1 July 2026. Match the selected weekly cycle.
const scale2=[
 [362,0,0],[538,.15,54.3462],[673,.25,108.2135],[721,.17,54.3473],
 [865,.179,60.8377],[1282,.3227,185.1935],[2596,.32,181.7319],
 [3653,.39,363.4627],[Infinity,.47,655.7704]
];
export function payEstimate(gross,day){
 const deduction=day>='2026-07-01'?Math.min(1000,gross):0;
 const taxable=Math.floor(gross-deduction);
 const tax=residentTax(taxable,day);
 const medicare=medicareLevy(taxable);
 const incomeTax=round(tax-medicare);
 const x=Math.floor(gross/52)+.99;
 const [,a,b]=scale2.find(([limit])=>x<limit);
 const weekly=day>='2026-07-01'&&day<'2027-07-01'?Math.max(0,Math.round(a*x-b)):null;
 const refund=weekly===null?null:round(weekly*52-tax);
 return {deduction,taxable,tax,medicare,incomeTax,weekly,refund};
}
export function payPeriods(r){
 return [['Weekly',52],['Fortnightly',26],['Monthly',12],['Annual',1]].map(([period,n])=>{
   const tax=n===1?r.tax:r.weekly===null?null:round(r.weekly*52/n);
   return {period,gross:round(r.base/n),superPay:round(amounts(r).superPay/n),fuel:round(r.fuel/n),
     tax,pay:tax===null?null:round((r.base-(n===1?r.tax:r.weekly*52))/n)};
 });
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
 const estimate=payEstimate(taxable,day);
 const difference=r.joining===''?'':round(base-r.joining);
 return {...r,base,fuel,history,last,next,...estimate,net:round(base+fuel-estimate.tax),difference,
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

// Annual rates for comparison only. Never feed interpolated values into current().
export function salaryYears(record,day=today()){
 const year=Number(day.slice(0,4));
 const start=Number(record.joined?.slice(0,4));
 if(!start||start>year)return [];
 const changes=historyFor(record).filter(h=>h.day<=day);
 const firstChange=Number(changes[0]?.day.slice(0,4))||year+1;
 // Keep the opening base anchored to the import year as time moves forward.
 const imported=record.created?Number(new Intl.DateTimeFormat('en-AU',{timeZone:'Australia/Sydney',year:'numeric'}).format(new Date(record.created))):year;
 const anchor=Math.max(start,Math.min(year,imported,firstChange-1));
 const review={2017:3.3,2018:3.5,2019:3,2020:1.75,2021:2.5,2022:4.6,2023:5.75,2024:3.75,2025:3.5,2026:4.75};
 const result=[];
 let previous=record.joining,model=previous;
 for(let y=start;y<=year;y++){
   const latest=changes.filter(h=>Number(h.day.slice(0,4))<=y).at(-1);
   const previousYear=result.at(-1);
   const manual=record.pastYears?.[y];
   const editable=y>start&&y<anchor;
   const isCurrent=y===year;
   const salary=latest?.salary??(y<anchor?(y===start?record.joining:manual??''):record.base);
   const provisional=!!(record.provisional&&!latest&&y>=anchor);
   const known=salary!==''&&!provisional;
   const beforeKnown=previousYear?previousYear.known:previous!=='';
   const rate=review[y];
   const apply=y>start&&(!isCurrent||day>=y+'-07-01');
   if(apply&&model!==''){
     model=rate==null?'':round(model+Math.max(y===2022?2080:0,model*rate/100));
   }
   // Hypothetical only. Assign any excess to the final year, never to payroll.
   const scenario=isCurrent&&known&&model!==''?Math.max(model,salary):model;
   const priorModel=previousYear?.scenario??'';
   const floor=record.floors?.[y]??'';
   const compare=previous!==''&&beforeKnown&&(y!==start||salary!==previous);
   const delta=compare&&known?round(salary-previous):'';
   const minimum=compare&&floor!==''?round(Math.max(0,floor-previous)):'';
   const shortfall=known&&floor!==''?round(Math.max(0,floor-salary)):'';
   const basis=provisional?'Provisional':isCurrent?'Current':latest?.day.startsWith(String(y))?'Dated raise':
     y===start?'Joining':editable?(known?'Entered':'Unverified'):y===anchor?'Opening base':'Carried forward';
   result.push({year:y,salary,basis,known,delta,minimum,shortfall,floor,editable,
     percent:previous&&delta!==''?round(100*delta/previous):'',
     minimumPct:previous&&minimum!==''?round(100*minimum/previous):'',
     review:!apply?'—':y===2022?'4.6% or $40/wk':rate==null?'Pending':rate+'%',
     scenario,scenarioPct:priorModel&&scenario!==''?round(100*(scenario-priorModel)/priorModel):''});
   previous=salary;
 }
 // The scenario is display-only. Anchor to known rates, never assume an award.
 for(let i=0;i<result.length;i++){
   const first=result[i];
   if(!first.known)continue;
   const end=result.findIndex((row,j)=>j>i&&row.known);
   if(end<=i+1)continue;
   const gap=result.slice(i+1,end+1);
   const complete=gap.every(row=>row.floor!=='');
   let prior=first.salary;
   for(const [offset,row] of gap.entries()){
     const level=complete?Math.max(prior,row.floor):round(first.salary+(result[end].salary-first.salary)*(offset+1)/gap.length);
     const estimated=row.known?row.salary:level;
     row.estimate=estimated;
     row.estimateDelta=round(estimated-prior);
     row.estimatePercent=prior?round(100*row.estimateDelta/prior):'';
     row.method=complete?'Minimum first':'Even steps';
     prior=estimated;
   }
 }
 return result;
}
export function annualInputs(record,input){
 const pastYears={...record.pastYears},floors={...record.floors};
 for(const row of salaryYears(record)){
   for(const [key,target] of [['year',pastYears],['floor',floors]]){
     if(key==='year'&&!row.editable)continue;
     const value=input[key+row.year];
     if(value===undefined)continue;
     if(value===''){delete target[row.year];continue}
     if(!/^\d{1,8}(\.\d{1,2})?$/.test(value)||Number(value)<=0)throw Error('Enter a positive annual amount for '+row.year);
     target[row.year]=Number(value);
   }
 }
 return {pastYears,floors};
}

// Match pre-ID browser rows only on an exact name and joining date.
// Keep local edits, including salaries and the full raise history.
export function applyEmployeeDetails(rows,source,now=new Date().toISOString()){
 const seen=new Set();
 return rows.map(r=>{
   const match=r.employeeId?source.find(s=>s.employeeId===r.employeeId||s.legacyId===r.employeeId):
     source.find(s=>s.name.toLowerCase()===r.name.toLowerCase()&&s.joined===r.joined);
   const employeeId=match?.employeeId||r.employeeId||crypto.randomUUID();
   const link=match?.wageAccount?{wageAccount:match.wageAccount,legacyId:match.legacyId}:{};
   if(seen.has(employeeId))throw Error('Duplicate employee ID. Check the private register.');
   seen.add(employeeId);
   const benefits=Object.fromEntries(['companyCar','companyFuel','companyPhone'].map(k=>[k,r[k]??match?.[k]??'Pending']));
   // Apply only the explicitly requested fuel entry to a previously empty field.
   const fuelEntry=match?.fuelUpdate&&!r.fuelChecked&&r.fuel===0&&!r.fuelDate
     ?{fuel:match.fuel,fuelDate:match.fuelDate,updated:now}:{};
   return {...r,...link,...benefits,...fuelEntry,fuelChecked:true,employeeId,position:r.position??match?.position??'',
     employment:r.employment||match?.employment||'Pending',grade:r.grade??''};
 });
}

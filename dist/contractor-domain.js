// Use the agreed column only. References identify the imported rate-card cells.
export function contractorPlan(source){
 const money=value=>Number.isFinite(value)&&value>0;
 const {card,roofers,crew,comparison}=source;
 if(!Array.isArray(card)||new Set(card.map(x=>x.ref)).size!==card.length||
   card.some(x=>!x.ref||!x.item||x.unit!==1||!Number.isFinite(x.rate)||x.rate<0||(x.type&&!['base','extra'].includes(x.type))))throw Error('Check the agreed rates and units.');
 const get=ref=>{
   const entry=card.find(x=>x.ref===ref);
   if(!entry)throw Error('Missing agreed rate '+ref);
   return entry.rate;
 };
 if(!Array.isArray(roofers)||!roofers.length||roofers.some(x=>!x.name||!money(x.daily)||x.gst!=='No')||
   !Number.isInteger(crew)||crew<1||crew>roofers.length)throw Error('Check the roofer day rates, crew size and GST.');
 const runTable=card.some(x=>x.ref==='T3');
 const first=get(runTable?'T3':'D5'),extra=get(runTable?'T4':'D6'),connection=get(runTable?'T5':'D10');
 const cableMetres=10,cableRate=get(runTable?'T11':'D7'),cable=cableMetres*cableRate;
 if(![first,extra,connection,cableRate].every(money))throw Error('Check the planning rates.');
 const plannedExtras=runTable?cable:4*extra+cable;
 const battery=first+4*extra+cable,dc=battery+connection;
 const weighted=(4*dc+battery)/5;
 const weeks=Array.from({length:10},(_,i)=>{
   const jobs=i+6;
   const dcCost=jobs*4*dc/5,batteryCost=jobs*battery/5;
   const weekly=dcCost+batteryCost;
   return {jobs,dcCost,batteryCost,weekly,monthly:weekly*52/12,annual:weekly*52};
 });
 const baseline=weeks.find(x=>x.jobs===comparison.jobs);
 if(!baseline||!money(comparison.rate))throw Error('Check the Running Cost comparison.');
 const difference=baseline.weekly-comparison.jobs*comparison.rate;
 return {plannedExtras,first,extra,connection,cableMetres,cableRate,cable,battery,dc,weighted,weeks,difference,baseline};
}

export function roofBudget(roofers){
 const days=5;
 const daily=roofers.reduce((sum,r)=>sum+r.daily,0);
 const weekly=daily*days,annual=weekly*52;
 return {count:roofers.length,days,daily,weekly,monthly:annual/12,annual};
}

// Split once per displayed total so cents reconcile without multiplying rounded unit GST.
export function inclusiveGST(amount){
 if(!Number.isFinite(amount))throw Error('GST needs a numeric amount.');
 const cents=Math.round(amount*100),tax=Math.round(cents/11);
 return {net:(cents-tax)/100,gst:tax/100,gross:cents/100};
}
export function electricalCost(row){
 if(row.head!=='Contractors'||row.category!=='Direct Cost')return false;
 return row.code?String(row.code).split(/,\s*/).every(code=>/^25[0123789]$/.test(code)):/electrician contractors/i.test(row.name);
}

const standardItems=new Map([
 ['D5','Base rate – 3 batteries'],
 ['D10','DC coupled job – PV sign-off'],
 ['D11','Solar PV inverter work and sign-off'],
 ['D25','Service call and site inspection – call-out + applicable rates']
]);
export function electricianItem(item){
 const standard=item.type?item.type==='base':standardItems.has(item.ref);
 return {name:standardItems.get(item.ref)??item.item,standard,rate:item.rate};
}

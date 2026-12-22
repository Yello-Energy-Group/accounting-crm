export const reviewers=['Daniel','Vinita','Vick'];
export const today=(at=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:'Australia/Sydney',year:'numeric',month:'2-digit',day:'2-digit'}).format(at);
export const add=(day,n)=>new Date(Date.parse(day)+86400000*n).toISOString().slice(0,10);
export const monday=day=>add(day,-((new Date(day).getUTCDay()+6)%7));
export function deadlines(week,now){
 const open=add(week,7),target=add(week,11),due=add(week,13);
 return {open,target,due,status:now<open?'In progress':now>due?'Overdue':now===due?'Due today':now>=target?'Final review':'Open'};
}
const technician='Contractor Direct - Technician';
export const isTech=r=>r.head===technician;
export const isElectric=r=>['Direct Electrician Cost','Direct Electrician Extra Cost'].includes(r.head);
export function stateFor(events,week){
 const tx=[],index=new Map();
 let work=null,closed=null;
 for(const e of events){
   if(e.week!==week)continue;
   if(e.action==='submit'){
     const item={...e,status:'Pending'};
     tx.push(item);index.set(e.id,item);
   }
   if(e.action==='work')work=e;
   if(e.action==='review')Object.assign(index.get(e.target),{status:e.decision,review:e});
   closed=e.action==='close'?e:null;
 }
 return {tx,work,closed};
}
export function comparison(plan,events,week){
 const state=stateFor(events,week),{tx,work,closed}=state;
 const buckets=new Map();
 for(const line of plan.lines){
   const key=line.name==='Tax Liability'?'Tax Liability':line.head;
   if(!buckets.has(key))buckets.set(key,{head:key,items:[],standard:0,adjusted:0,actual:0,pending:0,count:0,waiting:0,missing:0,unknown:false});
   const group=buckets.get(key);
   const standard=line.standby?0:(line.annual??0)/52;
   const adjusted=isElectric(line)?work?standard*work.jobs/plan.standardJobs:null:isTech(line)?work?standard*work.days[line.id]/5:null:standard;
   const entries=tx.flatMap(t=>t.splits.filter(s=>s.line===line.id).map(s=>({...s,status:t.status})));
   const sum=status=>entries.filter(e=>e.status===status).reduce((v,e)=>v+e.amount,0);
   const actual=sum('Approved'),pending=sum('Pending');
   group.standard+=standard;group.adjusted+=adjusted??0;group.unknown||=adjusted===null;
   group.actual+=actual;group.pending+=pending;
   group.count+=entries.filter(e=>e.status==='Approved').length;
   group.waiting+=entries.filter(e=>e.status==='Pending').length;
   if(!line.standby&&line.annual===null)group.missing++;
   group.items.push({...line,standard,adjusted,actual,pending});
 }
 const all=[...buckets.values()];
 const tax=all.find(g=>g.head==='Tax Liability');
 const groups=all.filter(g=>g!==tax);
 for(const g of all){
   if(g.unknown)g.adjusted=null;
   g.variance=g.unknown||g.waiting||(!closed&&!g.count)?null:g.actual-g.adjusted;
   g.percent=g.variance===null||!g.adjusted?null:g.variance/g.adjusted*100;
 }
 const total=k=>groups.reduce((s,g)=>s+g[k],0);
 return {...state,groups,tax,standard:total('standard'),adjusted:groups.some(g=>g.unknown)?null:total('adjusted'),
 actual:total('actual'),pending:total('pending'),waiting:tx.filter(t=>t.status==='Pending').length};
}
function check(ok,message){if(!ok)throw Error(message)}
function clean(value,n=160){return typeof value==='string'?value.trim().slice(0,n):''}
function valid(day){return typeof day==='string'&&/^\d{4}-\d\d-\d\d$/.test(day)&&Number.isFinite(Date.parse(day))&&add(day,0)===day}
export function makeEvent(plan,events,input,at=new Date()){
 const now=today(at),{action,actor}=input;
 check(reviewers.includes(actor),'Choose a team member.');
 if(action==='submit')check(valid(input.service)&&input.service<=now&&valid(input.posted)&&input.posted<=now,'Choose valid work and transaction dates through today.');
 const week=action==='submit'?monday(input.service):input.week;
 check(valid(week)&&week===monday(week)&&week<=now,'Choose a valid work week.');
 const {tx,closed,work}=stateFor(events,week);
 const e={week,action,actor,id:events.length+1,at:at.toISOString(),reason:clean(input.reason,400)};
 if(action==='submit'){
   const ref=clean(input.ref,100),party=clean(input.party,100);
   check(ref&&party,'Add the bank reference and payee.');
   check(Array.isArray(input.splits)&&input.splits.length>0&&input.splits.length<=50,'Allocate the payment.');
   const splits=input.splits.map(({line,amount})=>{
     check(plan.lines.some(l=>l.id===line),'Select an existing Run Table entry.');
     check(Number.isSafeInteger(amount)&&amount!==0&&Math.abs(amount)<1e12,'Check each allocation in dollars and cents.');
     return {line,amount};
   });
   check(Number.isSafeInteger(input.amount)&&input.amount!==0&&splits.reduce((s,x)=>s+x.amount,0)===input.amount,'Allocations must total the cost on the budget basis.');
   const decided=new Map(events.filter(x=>x.action==='review').map(x=>[x.target,x.decision]));
   check(!events.some(x=>x.action==='submit'&&x.ref.toLowerCase()===ref.toLowerCase()&&!['Rejected','Reversed'].includes(decided.get(x.id))),'This bank reference has already been submitted.');
   return {...e,ref,party,splits,service:input.service,posted:input.posted,amount:input.amount};
 }
 if(action==='work'){
   check(!closed,'Reopen the report before changing activity.');
   check(Number.isInteger(input.jobs)&&input.jobs>=0&&input.jobs<=10000,'Enter the completed installations, including zero.');
   const days={};
   for(const t of plan.lines.filter(isTech)){
     const n=input.days?.[t.id];check(Number.isInteger(n*4)&&typeof n==='number'&&n>=0&&n<=7,'Enter days worked for each technician, from 0 to 7.');days[t.id]=n;
   }
   return {...e,days,jobs:input.jobs};
 }
 if(action==='review'){
   const item=tx.find(x=>x.id===input.target);
   check(item&&(item.status==='Pending'&&['Approved','Rejected'].includes(input.decision)||item.status==='Approved'&&input.decision==='Reversed'),'This transaction is no longer available for that decision.');
   check(input.decision==='Approved'||e.reason,'Enter a reason for rejecting or reversing.');
   return {...e,target:item.id,decision:input.decision};
 }
 if(action==='close'){
   check(!closed&&now>=add(week,7),'The work week must be finished and the report open.');
   check(work&&!tx.some(t=>t.status==='Pending'),'Enter activity and review each transaction first.');
   check(input.confirmed===true,'Confirm that all costs have been checked.');
   return e;
 }
 check(action==='reopen'&&closed&&e.reason,'Enter the reason for reopening a completed week.');
 return e;
}

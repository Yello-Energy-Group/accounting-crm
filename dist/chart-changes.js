import {accountNo,accountId} from './account-numbers.js';

export const editKey='accounting.crm.chart-edits.v1';
const pairs={'250-252':'257-259','257-259':'250-252','254-256':'260-262','260-262':'254-256'};
const normal=s=>String(s||'').trim().replace(/\s+/g,' ').toLowerCase();
const aliases={'370-384':'Employees / Wages','385-414':'Employees / Super Contribution'};
const error=message=>{throw Error(message)};
export function entryHeads(rows){
 const result=[];
 for(const r of rows){
   const supplier=r[1]==='201'&&r[6]==='Entry';
   if(!supplier&&r[6]!=='Group')continue;
   const id=supplier?'suppliers':r[1];
   const [start,end]=accountNo(id).split('–').map(Number);
   if(end-start!==99)continue;
   const parent=supplier?'201 Suppliers':aliases[id]||r[0];
   const cls={'870-894':'Liability · Tax payable','460-489':'Expense · Operating'}[id]||r[2];
   result.push({id,start,end,parent,label:r[0],cls,pair:pairs[id]});
 }
 return result.sort((a,b)=>a.start-b.start);
}
export function entriesFor(rows,head){
 return rows.filter(r=>['Entry','Archived'].includes(r[6])&&r[1]!=='201'&&r[5]===head.parent&&
   Number(accountNo(r[1]))>=head.start&&Number(accountNo(r[1]))<=head.end)
   .sort((a,b)=>Number(accountNo(a[1]))-Number(accountNo(b[1])));
}
export function nextSlot(rows,head){
 const used=new Set(rows.map(r=>accountNo(r[1])));
 for(let n=head.start;n<=head.end;n++){
   if(!accountId(n)&&!used.has(String(n)))return n;
 }
 return null;
}
export function planEdit(rows,input){
 const {action,reviewer}=input;
 const reason=String(input.reason||'').trim();
 if(!['Add','Edit','Delete','Restore'].includes(action)||!['Vick','Admin'].includes(reviewer)||!reason||reason.length>300)error('Select the reviewer and enter a reason.');
 const heads=entryHeads(rows);
 const head=heads.find(h=>h.id===input.head);
 if(!head)error('Headings are locked. Choose an existing account head.');
 const original=entriesFor(rows,head).find(r=>r[1]===input.id);
 if(action!=='Add'&&(!original||original[6]!== (action==='Restore'?'Archived':'Entry')))error('Choose an entry in this head. Headings cannot be changed.');
 const name=['Delete','Restore'].includes(action)?original[0]:String(input.name||'').trim().replace(/\s+/g,' ');
 if(!name||name.length>120)error('Enter an account name up to 120 characters.');
 const type=input.type||'';
 if(type&&!['Fixed','Variable'].includes(type))error('Choose Fixed or Variable.');
 const changes=[];
 function line(h,row){
   const n=row?Number(accountNo(row[1])):nextSlot(rows,h);
   if(!n)error('No unused numbers remain in '+h.label+'.');
   if(action!=='Delete'&&entriesFor(rows,h).some(r=>r!==row&&normal(r[0])===normal(name)))error('That name already exists in '+h.label+'. Check deleted entries too.');
   const key=row?.[1]||String(100000+n);
   const next=row?row.slice():[name,key,h.cls,'','',h.parent,'Entry'];
   const meta={...next[12]};
   if(action==='Edit'||action==='Add'){
     if(row&&row[0]!==name)meta.aliases=[...new Set([...(meta.aliases||[]),row[0]])];
     next[0]=name;
     if(h.pair)meta.type='Variable';
     else if(type&&h.cls.startsWith('Expense'))meta.type=type;
     if(!row)meta.local=true;
   }
   next[6]=action==='Delete'?'Archived':'Entry';
   while(next.length<12)next.push(null);
   next[12]=meta;
   changes.push({key,head:h.id,before:row||null,after:next});
 }
 line(head,action==='Add'?null:original);
 if(head.pair){
   const peer=heads.find(h=>h.id===head.pair);
   if(!peer)error('Missing companion contractor head.');
   const other=original&&entriesFor(rows,peer).find(r=>normal(r[0])===normal(original[0])&&r[6]===original[6]);
   if(action!=='Add'&&!other)error('Check the matching base and extras accounts first.');
   line(peer,action==='Add'?null:other);
 }
 if(action==='Edit'&&name===original[0]&&(!type||type===original[12]?.type))error('Change the name or cost behaviour before reviewing.');
 return {action,reviewer,reason,changes,saved:new Date().toISOString()};
}
export function applyEdits(base,events){
 if(!events.length)return base;
 const rows=base.slice();
 const heads=entryHeads(base);
 for(const event of events){
   for(const {key,head,before,after} of event.changes){
     const h=heads.find(x=>x.id===head);
     const at=rows.findIndex(r=>r[1]===key);
     const current=rows[at];
     if(!h||key==='201'||!['Entry','Archived'].includes(after[6])||after[1]!==key||after[5]!==h.parent||
        !entriesFor([after],h).length)error('Invalid chart change. Headings are protected.');
     if(!before){
       if(current||key!==String(100000+Number(accountNo(key)))||after[2]!==h.cls||accountId(accountNo(key)))error('Review a conflicting account number.');
       const anchor=rows.findIndex(r=>r[1]===(head==='suppliers'?'201':head));
       if(anchor<0)error('Missing chart head.');
       rows.splice(anchor+1,0,after);
     }else{
       if(!current||![0,1,2,5,6].every(i=>current[i]===before[i])||after[2]!==current[2]||!['Entry','Archived'].includes(current[6]))error('Review source changes for account '+accountNo(key)+'.');
       const updated=current.slice();
       updated[0]=after[0];updated[6]=after[6];updated[12]=after[12];
       rows[at]=updated;
       if(current[0]!==after[0])rows.forEach((r,i)=>{
         if(r[6]==='Receipt method'&&r[5]===current[0]){
           const method=r.slice();method[5]=after[0];rows[i]=method;
         }
       });
     }
   }
 }
 return rows;
}
export function readEdits(){
 return typeof window==='undefined'?null:window.localStorage.getItem(editKey);
}
export function currentChart(rows,raw=readEdits()){
 const updated=applyEdits(rows,JSON.parse(raw||'[]'));
 const hidden=new Set(updated.filter(r=>r[6]==='Archived').map(r=>r[0]));
 return updated.filter(r=>r[6]!=='Archived'&&!(r[6]==='Receipt method'&&hidden.has(r[5])));
}
export function saveEdit(base,raw,event){
 if(readEdits()!==raw)error('Chart changed in another tab. Reload before saving.');
 const history=[...JSON.parse(raw||'[]'),event];
 const rows=applyEdits(base,history);
 window.localStorage.setItem(editKey,JSON.stringify(history));
 return rows;
}

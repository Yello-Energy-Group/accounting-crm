import {existsSync,readFileSync,appendFileSync} from 'node:fs';
import {join} from 'node:path';
import {add,monday,today,makeEvent} from '../dist/weekly-domain.js';

export function weeklyService(folder){
 const file=join(folder,'Weekly budget 2027.json'),log=join(folder,'Weekly review.jsonl');
 if(!existsSync(file))return null;
 const plan=JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''));
 const events=existsSync(log)?readFileSync(log,'utf8').trim().split('\n').filter(Boolean).map(s=>JSON.parse(s)):[];
 function record(event){
   appendFileSync(log,JSON.stringify(event)+'\n',{encoding:'utf8',flush:true});
   events.push(event);
 }
 function generate(){
   const last=add(monday(today()),-7);
   const prior=events.filter(e=>e.action==='open').at(-1);
   for(let w=prior?add(prior.week,7):last;w<=last;w=add(w,7))
     record({id:events.length+1,action:'open',week:w,at:new Date().toISOString()});
 }
 generate();
 const timer=setInterval(()=>{try{generate()}catch{console.error('Weekly report could not be opened. Check local storage.')}},60000);
 timer.unref();
 return async(req,res)=>{
   const reply=(status,data)=>{res.writeHead(status,{'Cache-Control':'no-store','Content-Type':'application/json','Cross-Origin-Resource-Policy':'same-origin'});res.end(JSON.stringify(data))};
   try{
     let raw='';
     req.setEncoding('utf8');
     for await(const part of req){raw+=part;if(raw.length>30000)return reply(413,{error:'Transaction is too large.'})}
     const input=JSON.parse(raw);
     generate();
     if(input.action!=='read'){
       if(input.version!==events.length)return reply(409,{error:'The register changed. Refresh and check the latest decisions.'});
       const e=makeEvent(plan,events,input);
       record(e);
     }
     reply(200,{plan,events,now:today()});
   }catch(err){reply(400,{error:err.code?'Unable to save to the local register.':err.message})}
 };
}

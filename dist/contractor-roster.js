// Keep the previous register available for dates before this approved roster.
export function applyRoster(data,chart){
 const update=chart.contractorRoster;
 if(!update||data.contractorRoster?.version===update.version)return data;
 const prior=new Map(update.previous.map(r=>[r.ref,r]));
 const previous=[],retained=[];
 for(const row of data.costs){
   const old=prior.get(row.ref);
   if(old&&old.name!==row.name)throw Error('Review the changed contractor at '+row.ref+' before updating.');
   if(old)previous.push(row);
   else if(!update.items.some(x=>x.ref===row.ref))retained.push(row);
 }
 const history=(data.costChanges||[]).filter(e=>prior.has(e.ref));
 if(history.some(e=>e.effective>=update.day))throw Error('Review scheduled contractor changes before updating the roster.');
 if(retained.some(r=>r.head==='Contractors'&&update.items.some(n=>n.code&&n.code===r.code)))
   throw Error('Check duplicate contractor account allocations before importing.');
 return {...data,costs:[...retained,...update.items],
    costChanges:(data.costChanges||[]).filter(e=>!prior.has(e.ref)),
    contractorRoster:{version:update.version,day:update.day,previous:previous.length?previous:update.previous,history,refs:update.items.map(r=>r.ref)}};
}
export function beforeRoster(data,day){
 const saved=data.contractorRoster;
 if(!saved||day>=saved.day)return data;
 return {...data,costs:[...data.costs.filter(r=>!saved.refs.includes(r.ref)),...saved.previous],
   costChanges:[...(data.costChanges||[]).filter(e=>!saved.refs.includes(e.ref)),...saved.history]};
}
export function rosterChart(saved,chart){
 const {oldGroups,newGroups}=chart.contractorRoster;
 const chosen=r=>r[5]==='CONTRACTOR'||[...oldGroups,...newGroups].some(g=>g[6]==='Group'&&g[0]===r[5]);
 const active=saved.filter(chosen);
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 if(same(active,newGroups))return saved;
 if(chart.chartRevision&&same(active,newGroups.map(r=>chart.chartRevision.previous.find(p=>p[1]===r[1])||r)))return saved;
 if(active.length&&!same(active,oldGroups))throw Error('Review existing contractor folders before updating.');
 const next=saved.filter(r=>!chosen(r));
 const parent=next.findIndex(r=>r[0]==='CONTRACTOR'&&r[6]==='Group');
 if(parent<0||next.some(r=>newGroups.some(n=>String(n[1])===String(r[1]))))throw Error('Check contractor numbers 350–369 before updating.');
 next.splice(parent+1,0,...newGroups);
 return next;
}

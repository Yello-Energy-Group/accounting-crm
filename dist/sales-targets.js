export function repTargets(group,name){
  const personal=group.overrides?.[name];
  return {name,orders:personal?.orders??group.orders,gp:personal?.gp??group.gp};
}
export function applyIndividual(group,values){
  const overrides={};
  for(const name of group.names){
    const row=values.get(name)??repTargets(group,name);
    const diff=Object.fromEntries(['orders','gp'].filter(k=>row[k]!==group[k]).map(k=>[k,row[k]]));
    if(Object.keys(diff).length)overrides[name]=diff;
  }
  const updated={...group};
  if(Object.keys(overrides).length)updated.overrides=overrides;
  else delete updated.overrides;
  return updated;
}
export function targetsFor(plans,month){
  const plan=plans.filter(p=>p.start<=month).sort((a,b)=>b.start.localeCompare(a.start))[0];
  if(!plan)return null;
  const pending=new Set(plan.groups.filter(g=>g.awaitingTargets).flatMap(g=>g.names));
  const rows=plan.groups.flatMap(g=>g.names.map(name=>repTargets(g,name)));
  if(!rows.length||new Set(rows.map(r=>r.name)).size!==rows.length||
      rows.some(r=>!r.name||(!(pending.has(r.name)&&r.orders===0&&r.gp===0)&&(!Number.isSafeInteger(r.orders)||r.orders<=0||!Number.isSafeInteger(r.gp)||r.gp<=0))))throw Error('Invalid monthly plan');
  const orders=rows.reduce((s,r)=>s+r.orders,0),total=rows.reduce((s,r)=>s+r.gp,0);
  return {orders,total,rows,gpPerOrder:orders?total/orders:0};
}

export function annualTargets(plans,year){
  const people=new Map();
  let orders=0,total=0;
  for(let m=1;m<=12;m++){
    const p=targetsFor(plans,year+'-'+String(m).padStart(2,'0'));
    if(!p)continue;
    orders+=p.orders; total+=p.total;
    for(const r of p.rows){
      const a=people.get(r.name)||{orders:0,gp:0};
      people.set(r.name,{orders:a.orders+r.orders,gp:a.gp+r.gp});
    }
  }
  return {orders,total,people};
}
export function withChanges(base,edits){
  const byDate=new Map(base.map(p=>[p.start,p]));
  for(const plan of edits)byDate.set(plan.start,plan);
  return [...byDate.values()].sort((a,b)=>a.start.localeCompare(b.start));
}

// Restore the plan that would have applied next month, including scheduled changes.
export function targetVersions(plans,update,once){
  if(!once)return [update];
  const [year,m]=update.start.split('-').map(Number);
  const next=new Date(Date.UTC(year,m,1)).toISOString().slice(0,7);
  if(plans.some(p=>p.start===next))return [update];
  return [update,{start:next,groups:plans.filter(p=>p.start<=next).at(-1).groups}];
}

export async function salesTargets(root,esc){
  const {salesWorkspace}=await import('./commissions.js');
  return salesWorkspace(root,esc,true);
}

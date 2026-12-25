// One browser-local record for both boards. Retain the original keys for recovery.
export const planKey='yeg.sales-plan.v2';
export function readPlan(){
  const saved=localStorage.getItem(planKey);
  const data=saved?JSON.parse(saved):{
    edits:JSON.parse(localStorage.getItem('yeg.sales-targets.v1')||'[]'),
    legacy:JSON.parse(localStorage.getItem('yeg.commission-rates.v1')||'[]'),events:[]
  };
  return {saved,data};
}
export function savePlan(saved,data){
  if(localStorage.getItem(planKey)!==saved)throw Error('Plan changed in another tab. Refresh before saving.');
  const json=JSON.stringify(data);
  localStorage.setItem(planKey,json);
  return json;
}

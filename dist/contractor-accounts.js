import {mergeStructure} from './account-structure.js';
import {rosterChart} from './contractor-roster.js';
import {updateExpenseChart} from './run-table.js';
export const directHeads=["Direct Electrician Cost","Direct Electrician Extra Cost","Direct Technician Cost","Direct Technician Extra Cost"];
export function directGroups(accounts){
 return directHeads.map(head=>({head,entries:accounts.filter(r=>r[5]===head&&r[6]==='Entry').sort((a,b)=>Number(a[1])-Number(b[1]))}));
}
// Replace only the agreed contractor entries. Preserve other accounts and browser edits.
function mergeDirect(saved,chart) {
  const {accounts,previous}=chart;
  if(!saved?.length)return accounts;
  const group='Electricians and Technicians';
  const contractor=r=>r[5]===group&&['Entry','Group','Retired'].includes(r[6])||directHeads.includes(r[5]);
  const next=accounts.filter(contractor);
  const active=saved.filter(contractor);
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  if(same(active,next))return saved;
  if(chart.chartRevision&&same(active,next.map(r=>chart.chartRevision.previous.find(p=>p[1]===r[1])||r)))return saved;
  const at=saved.findIndex(r=>r[0]===group&&r[6]==='Group');
  if(at<0||!same(saved[0],accounts[0])||(!same(active,previous)&&!same(active,chart.previousDirect)&&!same(active,chart.beforeExtras)&&!same(active,chart.beforeHeads))||next.length!==(chart.beforeHeads?17:chart.beforeExtras?7:6)||
     saved.some(r=>!contractor(r)&&next.some(n=>String(n[1])===String(r[1]))))
    throw Error('Review the direct contractor accounts against previous numbers 250–262 before updating.');
  const result=saved.filter(r=>!contractor(r));
  result.splice(result.findIndex(r=>r[0]===group&&r[6]==='Group')+1,0,...next);
  return result;
}

function mergeContractors(saved,chart){
  const result=mergeDirect(saved,chart);
  if(chart.contractorRoster)return rosterChart(result,chart);
  const isOperating=r=>['Yello Contractors','Indirect Contractors'].includes(r[5])||
    (r[5]==='CONTRACTOR'&&['Yello Contractors','Indirect Contractors'].includes(r[0]));
  const incoming=chart.accounts.filter(isOperating);
  if(!incoming.length||JSON.stringify(result.filter(isOperating))===JSON.stringify(incoming))return result;
  const parent=result.findIndex(r=>r[0]==='CONTRACTOR'&&r[6]==='Group');
  if(parent<0||result.some(r=>isOperating(r)||incoming.some(row=>String(row[1])===String(r[1]))))
    throw Error('Check the existing operating contractor accounts before adding these folders.');
  const merged=result.slice();
  merged.splice(parent+1,0,...incoming);
  return merged;
}

// Only replace the exact previous Run Table fields. Preserve other local edits.
export function refreshChartRows(saved,chart){
 if(!chart.chartRevision||saved===chart.accounts)return saved;
 const {previous}=chart.chartRevision;
 const byKey=new Map(chart.accounts.map(r=>[r[1],r]));
 let changed=false;
 const updated=saved.map(row=>{
   const before=previous.find(r=>r[1]===row[1]);
   if(!before)return row;
   const next=byKey.get(row[1]);
   if(!next)throw Error('Missing updated account for '+row[0]);
   const copy=row.slice();
   for(let i=0;i<next.length;i++){
     if(next[i]===before[i]||row[i]===next[i])continue;
     if(row[i]!==before[i])throw Error('Review local changes for '+row[0]+' before updating.');
     copy[i]=next[i];
     changed=true;
   }
   return copy;
 });
 return changed?updated:saved;
}
export function mergeContractorChart(saved,chart){
 const result=mergeStructure(mergeContractors(saved,chart),chart);
 if(chart.runTable)return refreshChartRows(updateExpenseChart(result,chart),chart);
 const rows=chart.accounts.filter(r=>r[5]==='WAREHOUSE EXPENSE'&&r[6]==='Entry');
 if(!rows.length)return result;
 const parent=result.findIndex(r=>r[0]==='WAREHOUSE EXPENSE'&&r[6]==='Group');
 const missing=rows.filter(row=>{
   const matches=result.filter(r=>String(r[1])===String(row[1]));
   if(parent<0||matches.length>1||matches.some(r=>r[0]!==row[0]||r[5]!==row[5]||r[6]!=='Entry')||
      result.some(r=>r[5]===row[5]&&r[0]===row[0]&&String(r[1])!==String(row[1])))
     throw Error('Review Warehouse account '+row[1]+' before merging the chart.');
   return !matches.length;
 });
 if(!missing.length)return result;
 const next=result.slice();
 next.splice(parent+1,0,...missing);
 return next;
}

export function withContractorAccounts(data,accounts){
 if(!accounts.some(r=>r[1]==='253'&&(r[3]==='Shared electrician extras'||r[6]==='Retired'))||
    !data.accounts.some(r=>r[1]==='253'&&r[3]==='Roofer technician'))return {...data,accounts};
 const move=row=>{
   if(!row?.code||row.head!=='Contractors')return row;
   const code=String(row.code).split(/,\s*/).map(n=>/^25[345]$/.test(n)?String(Number(n)+1):n).join(', ');
   return {...row,code};
 };
 return {...data,accounts,costs:data.costs.map(move),costChanges:(data.costChanges||[]).map(e=>({...e,before:move(e.before),after:move(e.after)}))};
}

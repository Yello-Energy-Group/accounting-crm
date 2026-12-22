// Keep the original account numbers and parent links when extending a saved register.
export const families=[
 ['assets','Assets','What Yello controls','Asset'],
 ['liabilities','Liabilities','What Yello owes','Liability'],
 ['equity','Owner’s Equity','Owners’ interest','Equity'],
 ['income','Income','Revenue and refunds','Revenue'],
 ['expenses','Expenses','Direct and operating costs','Expense']
];
const classes={assets:'Asset',liabilities:'Liability',equity:'Equity',income:'Income',expenses:'Expense'};
export function accountClass(row){
 return classes[familyOf(row)]||'Unclassified';
}
export function familyOf(row){
 return families.find(f=>row[2]?.startsWith(f[3]))?.[0]||'other';
}
export function mergeStructure(saved,chart){
 if(!chart.structureCodes||saved===chart.accounts)return saved;
 const codes=new Set(chart.structureCodes);
 const key=n=>/^\d+$/.test(n)?String(Number(n)):String(n);
 const rows=saved.slice();
 for(const [i,row] of chart.accounts.entries()){
   if(!codes.has(row[1]))continue;
   const existing=rows.filter(r=>key(r[1])===key(row[1])||r[0]===row[0]&&r[6]===row[6]&&r[5]===row[5]);
   if(existing.length){
     if(existing.length===1&&[0,1,2,5,6].every(j=>row[j]===existing[0][j]))continue;
     throw Error('Review account '+row[1]+' before merging the chart.');
   }
   const prev=chart.accounts[i-1];
   const at=rows.findIndex(r=>r[1]===prev[1]&&r[0]===prev[0]);
   if(at<0)throw Error('Missing chart section before '+row[0]+'.');
   rows.splice(at+1,0,row);
 }
 return rows.length===saved.length?saved:rows;
}

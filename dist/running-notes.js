// Each Running Cost tab owns one notes page. Keep private payroll data out of it.
export const runningTabs = [
  {
    id: '', slug: 'register', label: 'Running Cost',
    done: ['The register shows the weekly, monthly and annual budget. These are three views of the same costs.'],
    pending: ['Match the Wages totals to the main budget. Count each expense once.'],
    plans: ['Review direct contractor costs before checking inventory prices before moving any Pricelist data.',
      'Keep Cut Cost under Forecast Control. Compare proposed savings with approved costs before changing the budget.']
  },
  {
    id: 'wages', slug: 'wages', label: 'Wages',
    done: ['The Wages layout is approved. Select a name to see salary history, increases and estimated take-home pay.',
      'Employee IDs use the wage account number. Use the same ID in both CRMs.',
      'Company cars, phones and company-paid fuel are listed separately from salary.'],
    pending: ['Confirm outstanding employment details, pay classifications and minimum rates. Keep estimates separate from actual raises.',
      'Check the tax treatment of take-home vehicles before adding any tax cost.'],
    plans: ['Clock On/Off will handle attendance, leave, employee status, exits, contracts and salary review reminders and approvals.',
      'Keep approved salary changes and employment costs in Accounting CRM.',
      'When the new vehicles and fuel cards arrive, track monthly costs by employee ID. Check for duplicates against fuel reimbursements.']
  },
  {
    id: 'contractors', slug: 'contractors', label: 'Contractors',
    done: ['Use <a href="#accounts/contractors/direct">Chart of Accounts → Contractors → Direct Contractors</a> to match each invoice to the person who issued it.',
      'Use accounts 1101–1103 for electrician base charges, 1201–1203 for electrician extras, 1301–1303 for technician base charges and 1401–1403 for technician extras. Keep each invoice under one supplier. Former account 253 is retired. Management and sales contractors use Operating Cost. Commissions are separate. Professionals covers accountants, trades, lawyers, engineers and scissor lift hire.',
      'Budget five days per week for each of the three technicians. Run Table rows 39–45 set the operating budget. The total in row 46 is a check only.'],
    pending: ['Allocate professional fees when the supplier breakdown is available. Confirm the weekly job volume before changing Running Cost. The example is a planning estimate, not a payment amount.'],
    plans: ['In Forecast Control, compare electrician invoices for the same period against the budget. Check job count, job mix and extras before adjusting rates. Count each invoice once.']
  },
  {
    id: 'warehouse',slug:'warehouse',label:'Warehouse',
    done:['Run Table rows 4–11 replace the old Warehouse costs. Accounts 2301–2308 are active. Former account 420 is retired.','Forklift uses 52 weeks. Electricity uses 138 days of bills annualised over 365 days. Rubbish uses 26 collections and 12 monthly fees.'],
    pending:['Other / Suspense has no amount. Confirm it before including it in the total.'],
    plans:['Use Editing for dated changes. Match each invoice to its numbered Warehouse account.']
  },
  {
    id:'bank-fees',slug:'bank-fees',label:'Bank Fees',
    done:['Accounts 3101–3107 follow Run Table rows 16–22. Monthly and weekly amounts use annual amounts divided by 12 and 52, rounded per line.'],
    pending:['CommBiz is blank. Overdraft Account is explicitly zero. Check bank statements for GST, start dates and contracts.'],
    plans:['Match bank charges and overdraft interest separately. Review any changes in Editing.']
  },
  {
    id: 'editing', slug: 'editing', label: 'Editing',
    done: ['Use Expenses to add, edit, schedule increases or deactivate. Open Wages for employee changes.', 'Choose the matching Chart of Accounts entry. Leave unconfirmed accounts unlinked until reviewed. Imported amounts remain the starting budget.', 'Review the effective date, reason and annual change. Check the budget on either side of the date using Budget as at.', 'Make wage changes here. Confirm the unlock twice, review the details and confirm the save.',
      'Enter the new annual salary and effective date. The register uses the new rate from that date.'],
    pending: ['Changes are saved in this browser. The local preview has no sign-in. Anyone with access can select a reviewer and confirm an edit.'],
    plans: ['Restrict wage edits to Vick and admins when sign-in is available.',
      'Use the employee ID to match approved changes from Clock On/Off.']
  }
];

export function runningNavigation(tab,overview=false) {
  const [view,slug]=tab.split('/');
  const topic=runningTabs.find(t=>t.slug===slug)||runningTabs[1];
  const active=runningTabs.find(t=>t.id===view)||topic;
  const path=t=>'#running'+(t.id?'/'+t.id:'');
  const note=t=>'#running/notes/'+t.slug;
  const link=(url,label,selected)=>`<a href="${url}"${selected?' aria-current="page"':''}>${label}</a>`;
  const nav='<nav class="section-buttons" aria-label="Running Cost views">'+
    runningTabs.map(t=>link(path(t),t.label,!overview&&view===t.id)).join('')+
    link(note(active),'Important Notes',view==='notes')+'</nav>';
  if(view!=='notes')return nav;
  return nav+`<article class="panel running-notes">
    <header><h2>Important Notes</h2><a href="${path(topic)}">Back to ${topic.label} →</a></header>
    <nav aria-label="Notes by tab">${runningTabs.map(t=>link(note(t),t.label,t===topic)).join('')}</nav>
    <h3>${topic.label}</h3>
    ${topic.id==='contractors'?'<div id="electrician-notes">Loading electrician calculation…</div>':''}
    ${[[topic.id==='contractors'?'Invoice coding and roofers':'Done',topic.done],['Still to check',topic.pending],['Plans',topic.plans]].map(([heading,items])=>
      `<section><h4>${heading}</h4><ul>${items.map(item=>`<li>${item}</li>`).join('')}</ul></section>`).join('')}
  </article>`;
}

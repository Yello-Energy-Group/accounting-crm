export function storageRows(source,kind){
  // Internal product range only. Certificate calculations follow their own rules.
  const rows=source.rows.filter(r=>r.brand===kind && Number.isFinite(r.nominal) && r.nominal>0 && Number.isFinite(r.kw) && r.nominal*0.9<=3*r.kw);
  if(!rows.length)throw Error('Storage pricing missing');
  return rows.map(r=>{
    const {cost,stock,materials,labour,stc,prc,prices}=r;
    if(cost<=0||stock+materials+labour-stc-prc!==cost||prices.length!==3)throw Error('Check storage costs');
    const quotes=prices.map((price,i)=>{
      const fee=Math.round(price*source.commission)/100;
      const gp=Math.round((price-fee-cost)*100)/100;
      if(!Number.isFinite(gp)||gp<price*source.floor/100||price>prices[i-1])throw Error('Check storage price');
      return {price,fee,gp,margin:gp/price};
    });
    return {...r,quotes,allowance:r.nominal<=50?0:source.allowance,breakEven:Math.ceil(cost/(100-source.commission)-1e-9)*100};
  });
}

export function storagePage({root,tabs,source,kind,title,work,money,safe,formatDate}){
  const rows=storageRows(source,kind);
  const store='yeg.storage.filter.'+kind;
  const values=(list,k)=>[...new Set(list.map(r=>r[k]))].sort((a,b)=>a-b);
  const select=(k,label,unit,options,current)=>'<label>'+label+'<select data-ci="'+k+'"><option value="">All</option>'+
    options.map(n=>'<option value="'+n+'"'+(n===current?' selected':'')+'>'+n+' '+unit+'</option>').join('')+'</select></label>';
  const cash=n=>money(n,2);
  const retail=list=>'<div class="pv-scroll"><table class="pv-table pv-retail combo-retail"><thead><tr>'+
    ['Inverter','Model','Battery','Full','Rep','Low','Last updated'].map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+
    list.map(r=>'<tr><th>'+r.kw+' kW</th><td>'+safe(r.model)+'</td><td>'+r.kwh+' kWh</td>'+
      r.prices.map(p=>'<td>'+money(p)+'</td>').join('')+'<td>'+formatDate(source.createdAt)+'</td></tr>').join('')+'</tbody></table></div>';
  function working(list){
    return values(list,'kw').map(kw=>{
      const group=list.filter(r=>r.kw===kw);
      const line=(label,fn,cls='')=>'<tr class="'+cls+'"><th>'+label+'</th>'+group.map(r=>'<td>'+fn(r)+'</td>').join('')+'</tr>';
      const tiers=(suffix,fn,cls)=>['Full','Rep','Low'].map((label,i)=>line(label+suffix,r=>fn(r.quotes[i]),'pv-t'+i+' '+cls)).join('');
      return '<div class="pv-scroll pv-work bat-grid combo-grid"><table class="pv-table"><thead><tr><th>'+kw+' kW</th>'+
        group.map(r=>'<th>'+r.kwh+' kWh</th>').join('')+'</tr></thead><tbody>'+
        line('Battery',r=>safe(r.name))+line('Inverter',r=>safe(r.model))+line('Nominal kWh',r=>r.nominal)+
        tiers(' price',q=>money(q.price),'pv-price')+tiers(' GP',q=>cash(q.gp),'')+tiers(' GP %',q=>(100*q.margin).toFixed(2)+'%','pv-margin')+
        line('Break-even',r=>money(r.breakEven),'pv-price')+line('Full commission (5%)',r=>cash(r.quotes[0].fee))+
        line('Stock',r=>cash(r.stock))+line('Materials',r=>cash(r.materials))+line('Installation & extras',r=>cash(r.labour))+
        line('Total direct cost',r=>cash(r.stock+r.materials+r.labour))+line('STC credit',r=>money(r.stc))+
        line('Estimated PRC credit',r=>money(r.prc))+line('Project cost',r=>cash(r.cost),'pv-price')+
        '<tr class="pv-band"><th colspan="'+(group.length+1)+'">Site review · separate from selling price</th></tr>'+
        line('Approval check',r=>r.nominal<=50?'Check exemption':'Check approval')+
        line('Planning allowance',r=>money(r.allowance))+line('PRC less allowance',r=>money(r.prc-r.allowance))+'</tbody></table></div>';
    }).join('');
  }
  function draw(inv,kwh){
    if(!values(rows,'kw').includes(inv))inv=0;
    const pack=rows.filter(r=>!inv||r.kw===inv);
    if(!values(pack,'kwh').includes(kwh))kwh=0;
    const list=pack.filter(r=>!kwh||r.kwh===kwh);
    sessionStorage.setItem(store,inv+','+kwh);
    root.innerHTML='<div class="pv-line">'+tabs+'<div class="pv-dates"><span>Updated <b>'+formatDate(source.createdAt)+'</b></span><strong>1 Jan – 28 Feb 2027 · AUD</strong></div></div>'+
      '<section class="pv-card"><div class="pv-line"><h2>'+safe(title)+' · Battery only</h2><span>'+list.length+' of '+rows.length+' packages</span></div>'+
      '<div class="combo-select">'+select('kw','Inverter','kW',values(rows,'kw'),inv)+select('kwh','Battery','kWh',values(pack,'kwh'),kwh)+'<button type="button" data-ci-clear>Clear</button></div>'+
      '<p>Prices include estimated Ausgrid PRC credits. Confirm site and product eligibility before quoting. Quote any approval fees separately.</p>'+
      (work?'<p>Standard range: NSW usable capacity (90% of nominal) up to 3 × inverter kW. Planning estimate only. Up to 50 kWh assumes one qualifying exempt system. Otherwise allow '+money(source.allowance)+' pending site assessment. Check existing storage, zoning and network approval.</p>'+working(list):retail(list))+'</section>';
    root.querySelector('[data-ci="kw"]').onchange=e=>draw(Number(e.target.value),0);
    root.querySelector('[data-ci="kwh"]').onchange=e=>draw(inv,Number(e.target.value));
    root.querySelector('[data-ci-clear]').onclick=()=>draw(0,0);
  }
  draw(...(sessionStorage.getItem(store)||'').split(',').map(Number));
}

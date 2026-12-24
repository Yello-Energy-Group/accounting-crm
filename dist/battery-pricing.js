// Sheet18, 1 January through 28 February 2027. Targets use advertised kWh.
export function batteryQuotes(source,changes={}){
  const {modulePrice,base,additional,metres,cableRate,accessories,commission,floor,stcRate,factor}=source;
  const cents=n=>Math.round(n*100)/100;
  const up=n=>Math.ceil(n/100-1e-9)*100;
  const positive=n=>Number.isFinite(n)&&n>0;
  if(![modulePrice,base,additional,metres,cableRate,accessories,commission,floor,stcRate,factor].every(positive)||commission+floor>=100)throw Error('Check battery settings.');
  return source.systems.map(s=>{
    const {kwh,usable,inverter}=s;
    const modules=s.modules??kwh/5;
    if(!Number.isInteger(modules)||modules<(source.minModules??4)||modules>(source.maxModules??(s.modules?9:7))||!positive(usable)||!positive(inverter))throw Error('Check battery configuration.');
    const batteries=cents(modules*modulePrice),stock=cents(batteries+inverter);
    const electrician=cents(base+Math.max(0,modules-3)*additional+metres*cableRate+accessories);
    const direct=cents(stock+electrician);
    const weighted=Math.min(14,usable)+Math.max(0,Math.min(28,usable)-14)*.6+Math.max(0,Math.min(50,usable)-28)*.15;
    const count=Math.floor(Math.round(weighted*factor*1e9)/1e9);
    const credit=cents(count*stcRate),cost=cents(direct-credit);
    const breakEven=up(cost/(1-commission/100));
    const rates=changes[s.id]??s.rates;
    if(!positive(cost)||rates.length!==3||!rates.every(positive)||rates[0]<rates[1]||rates[1]<rates[2])throw Error('Check project cost and enter descending GP targets.');
    const quotes=rates.map(rate=>{
      const price=up(Math.max((cost+rate*kwh)/(1-commission/100),cost/(1-(commission+floor)/100)));
      const fee=cents(price*commission/100),gp=cents(price-fee-cost);
      if(!Number.isSafeInteger(price*100)||gp*100<price*floor||gp<cents(rate*kwh))throw Error('Check GP targets.');
      return {rate,price,fee,gp,margin:gp/price,perKW:gp/kwh};
    });
    return {...s,modules,batteries,stock,electrician,direct,count,credit,cost,breakEven,quotes,flags:s.review?['Design review']:[]};
  });
}

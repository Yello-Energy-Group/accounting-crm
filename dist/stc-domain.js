// CER postcode bands (inclusive upper bound and zone), effective 1 Jan 2020.
// https://cer.gov.au/document/postcode-zone-ratings-and-zones-solar-panel-systems
const bands=[

 [799,3],[853,2],[854,3],[861,2],[862,3],[869,2],[879,1],[885,3],[1000,2],[2355,3],
 [2357,2],[2384,3],[2389,2],[2395,3],[2397,2],[2399,3],[2400,2],[2404,3],[2407,2],[2544,3],
 [2554,4],[2627,3],[2628,4],[2629,3],[2639,4],[2816,3],[2817,2],[2820,3],[2829,2],[2830,3],
 [2841,2],[2872,3],[2873,2],[2877,3],[2889,2],[2999,3],[3035,4],[3038,3],[3044,4],[3045,3],
 [3046,4],[3049,3],[3058,4],[3059,3],[3060,4],[3064,3],[3074,4],[3076,3],[3098,4],[3099,3],
 [3292,4],[3302,3],[3308,4],[3319,3],[3333,4],[3337,3],[3339,4],[3758,3],[3760,4],[3764,3],
 [3999,4],[4416,3],[4417,2],[4427,3],[4473,2],[4476,1],[4478,2],[4485,1],[4491,2],[4492,1],
 [4493,2],[4494,3],[4497,2],[4719,3],[4722,2],[4723,3],[4734,2],[4736,1],[4822,3],[4823,2],
 [4824,3],[4827,2],[4828,3],[4829,1],[5431,3],[5450,2],[5654,3],[5669,2],[5679,3],[5699,2],
 [5709,3],[5722,2],[5724,1],[5730,2],[5731,1],[5732,2],[5799,1],[6043,3],[6044,2],[6256,3],
 [6270,4],[6316,3],[6349,4],[6353,3],[6356,4],[6394,3],[6400,4],[6430,3],[6431,2],[6433,3],
 [6440,2],[6441,1],[6444,3],[6459,4],[6467,3],[6469,2],[6471,3],[6472,2],[6506,3],[6508,2],
 [6509,3],[6536,2],[6537,1],[6555,2],[6573,3],[6602,2],[6607,3],[6641,2],[6724,1],[6750,2],
 [6764,1],[6765,2],[6797,1],[6799,2],[6999,3],[8999,4],[9999,3]
];
const ratings=[0,1622,1536,1382,1185];
// Published half-year factors and proposed quarterly factors, in tenths.
// https://cer.gov.au/schemes/renewable-energy-target/small-scale-renewable-energy-scheme/small-scale-renewable-energy-systems/solar-batteries/solar-battery-stc-calculator
const current=[57,52,46,41,36,31,26,21];
const proposal=[57,50,44,39,34,29,24,20,17,15,13,10,0,0,0,0];
function check(ok,message){if(!ok)throw Error(message)}
function dateParts(date){
 check(/^202[6-9]-\d\d-\d\d$|^2030-\d\d-\d\d$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date,'Choose a date from 2026 to 2030.');
 return [Number(date.slice(0,4)),Number(date.slice(5,7))];
}
function capacity(value,name){
 check(/^\d+(\.\d{1,3})?$/.test(value)&&+value>0&&+value<=100,'Enter '+name+' above zero and up to 100, with at most three decimal places.');
 return Math.round(+value*1000);
}
export function solar(date,postcode,kw){
 const [year]=dateParts(date);
 check(/^\d{4}$/.test(postcode),'Enter the four-digit installation postcode.');
 const zone=bands.find(([end])=>+postcode<=end)[1],watts=capacity(kw,'PV capacity in kW');
 const years=2031-year,rating=ratings[zone];
 return {zone,rating:rating/1000,years,count:Math.floor(watts*rating*years/1000000)};
}
export function battery(date,nominal,usable,proposed=false){
 const [year,month]=dateParts(date);
 const size=capacity(nominal,'nominal kWh'),wh=capacity(usable,'usable kWh');
 check(size>=5000,'The nominal battery capacity must be at least 5 kWh.');
 check(wh<=size,'Usable capacity cannot exceed nominal capacity.');
 const draft=proposed&&date>='2027-03-01',reduced=draft&&date>='2027-04-01';
 const factor=year===2026?(month<5?84:68):draft?proposal[(year-2027)*4+Math.floor((month-1)/3)]:current[(year-2027)*2+Math.floor((month-1)/6)];
 const limits=date<'2026-05-01'?[[50,100]]:reduced?[[14,100],[25,30]]:[[14,100],[28,draft?30:60],[50,15]];
 let remaining=wh,previous=0,weighted=0;
 const tiers=[];
 for(const [end,percent] of limits){
   const used=Math.min(remaining,(end-previous)*1000);
   if(used)tiers.push([used/1000,percent]);
   weighted+=used*percent;remaining-=used;previous=end;
 }
 // Sum all tiers before flooring. Wh × percentage points × tenths / 1,000,000.
 return {count:Math.floor(weighted*factor/1000000),factor:factor/10,tiers,excluded:remaining/1000};
}
export function estimate(input){
 const {mode,price,date,certified,nominal,usable}=input;
 check(['both','pv','battery'].includes(mode),'Select a system type.');
 const pv=mode==='battery'?null:solar(date,input.postcode,input.kw);
 const storage=mode==='pv'?null:battery(certified,nominal,usable);
 const alternate=storage&&certified>='2027-03-01'?battery(certified,nominal,usable,true):null;
 check(!price||/^\d{1,6}(\.\d{1,2})?$/.test(price),'Enter a non-negative dollar rate with up to two decimal places.');
 const cents=price===''||price==null?null:Math.round(+price*100);
 return {pv,storage,alternate,cents};
}


export function sydneyToday(now=new Date()){
 return new Intl.DateTimeFormat('en-CA',{timeZone:'Australia/Sydney',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
}
export function batteryOutlook(nominal,usable){
 return ['Jan–Feb','March','Apr–Jun','Jul–Sep','Oct–Dec'].map((period,i)=>{
   const month=['01','03','04','07','10'][i];
   return {period,...battery('2027-'+month+'-01',nominal,usable,true)};
 });
}


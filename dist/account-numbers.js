// Keys are immutable import IDs used by prior budgets, employee IDs and GST history.
// Each block holds 100 public numbers. Never derive a number from a row's position.
const blocks=[
 [0,'001-049','001 002 003 010 015 020 021 022 025'],
 [100,'050-099','050 051 052 053 060 070 071'],
 [200,'700-799','700 701 702 703 704 705 706'],
 [300,'800-819','801'],
 [400,'820-869','821 822 823'],
 [500,'870-894','871 872 873 874'],
 [600,'900-920','901 902 903'],
 [700,'100-125','101 102 103'],
 [800,'131-160','132 133'],
 [900,'161-170',''],
 [1000,'suppliers','201 202 203 204 205 206 207 208 215 216 217 225 240'],
 [1100,'250-252','250 251 252'],
 [1200,'257-259','257 258 259'],
 [1300,'254-256','254 255 256'],
 [1400,'260-262','260 261 262'],
 [1800,'270-289','271 270 273 275 277 276 272 274'],
 [1500,'290-309','290'],
 [1600,'310-329',''],
 [1700,'330-349',''],
 [1900,'350-359','353 354 355 351 356 357 358'],
 [2000,'360-369','360 361 362 363 364'],
 [2100,'370-384','371 372 373 374 375 376 377'],
 [2200,'385-414','386 387 388 389 390 391 392'],
 [2300,'415-459','415 416 417 418 419 421 422 423'],
 [2400,'460-489','460 461 462 463 464 465'],[2500,'490-509','490 491 492 493'],[2600,'510-534','510 511 512 513'],[2700,'535-569','535 536 537 538 539 540 541 542 543 544 545 546 547 548 549 550'],
 [2800,'570-599',''],[2900,'600-619','600'],[3000,'620-649','620'],
 [3100,'650-679','650 651 652 653 654 655 656'],
 [3200,'680-699','']
];
const numbers=new Map(),ids=new Map();
for(const [base,group,keys] of blocks){
 numbers.set(group,(base+1)+'–'+(base+100));
 if(keys)keys.split(' ').forEach((key,i)=>{
   const number=String(base+i+1);
   if(i>=100||numbers.has(key)||ids.has(number))throw Error('Check account block '+group);
   numbers.set(key,number);
   ids.set(number,key);
 });
}
for(const [key,range] of Object.entries({'200-349':'1001–1800','250-269':'1101–1500','350-369':'1901–2100','370-414':'2101–2300'}))numbers.set(key,range);
const retired=new Set(['253','350','352','420']);
export function accountNo(key){
 if(key==null||key==='')return '';
 return String(key).split(/,\s*/).map(id=>numbers.get(id)??(retired.has(id)?'Retired':/^10\d{4}$/.test(id)&&Number(id)>100000&&Number(id)<=103300?String(Number(id)-100000):'Unmapped')).join(', ');
}
export const accountId=number=>ids.get(String(number));
export function accountNote(note){
 return typeof note!=='string'?note:note.replace(/201 Suppliers/g,'1001 Suppliers').replace(/\b(250–269|270–289|290–309|202|225|240|874)\b/g,v=>accountNo(v.replace('–','-')));
}
export function numberIndex(rows){
 const index={};
 for(const r of rows){
   if(r[6]!=='Entry')continue;
   const number=accountNo(r[1]);
   if(!/^\d+$/.test(number)||index[number]||(accountId(number)??String(100000+Number(number)))!==String(r[1]))throw Error('Check the number assigned to '+r[0]);
   index[number]=String(r[1]);
 }
 return index;
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {gstDefault} from '../dist/gst-register.js';
test('only confirmed electrical accounts start with GST added on top and settings follow account identity',()=>{
 const row=['Sample','250','','Electrician','','Electricians and Technicians','Entry'];
 for(const code of ['250','251','252'])assert.equal(gstDefault({...row,1:code},[]),'extra');
 assert.equal(gstDefault({...row,1:'253'},[]),'pending');
 for(const value of ['extra','none','pending','included']){
   const list=[{account:'Sample',code:'250',value}];
   assert.equal(gstDefault(row,list),value);
   assert.equal(gstDefault({...row,0:'Other'},list),'pending');
 }
});

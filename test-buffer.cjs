'use strict'
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const src=fs.readFileSync('android/assets/playback.js','utf8')
const budget=vm.runInNewContext(src.slice(src.indexOf('function videoBudget430('),src.indexOf('function mountPlayback('))+'\nvideoBudget430')
const hd=budget(1080,4000000,18000000,12,false)
const uhd=budget(2160,12000000,42000000,12,false)
const limited=budget(2160,12000000,42000000,12,true)
assert.equal(hd.ahead,10)
assert.equal(uhd.ahead,12)
assert(limited.ahead<uhd.ahead && limited.behind<uhd.behind)
assert(budget(1080,4000000,5000000,1,false).ahead>hd.ahead)
for(const size of [0,720,1080,2160])for(const rate of [0,null,NaN,1000000,10000000,32000000,120000000])for(const compact of [true,false]){
 const {ahead,behind}=budget(size,rate,null,0,compact)
 assert(Number.isInteger(ahead)&&ahead>=4&&ahead<=20)
 assert(Number.isInteger(behind)&&behind>=2&&behind<=10)
}
console.log('PASS adaptive HD/UHD goals, smaller devices, low bandwidth, missing metadata and bounds')

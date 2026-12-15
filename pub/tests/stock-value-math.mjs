import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const source=readFileSync(new URL("../modules/reports/stock-value.js",import.meta.url),"utf8");
const context={};
vm.runInNewContext(source+";globalThis.math={calculateStockVariance,calculateGrossProfit};",context);
const {calculateStockVariance,calculateGrossProfit}=context.math;
const fixtures=[
 {name:"Vodka",opening:10,delivery:2,sold:28,units:28,closing:10,cost:15,revenue:70},
 {name:"Lager keg",opening:3,delivery:1,sold:88,units:88,closing:3,cost:100,revenue:220},
 {name:"Gin",opening:5,delivery:0,sold:14,units:28,closing:4,cost:20,revenue:35}
];
let stockValue=0,netVariance=0,revenue=0,cogs=0;
const rows=fixtures.map(p=>{
 const v=calculateStockVariance(p.opening,p.delivery,p.sold,p.units,p.closing,p.cost);
 const gp=calculateGrossProfit(p.opening,p.delivery,p.closing,p.cost,p.revenue);
 stockValue+=p.closing*p.cost;netVariance+=v.varianceValue;revenue+=p.revenue;cogs+=gp.cogs;
 return {product:p.name,theoretical:v.theoreticalClosing,counted:p.closing,variance:v.varianceUnits,varianceValue:v.varianceValue,cogs:gp.cogs,gpPercent:gp.gpPercent};
});
assert.deepEqual(rows.map(x=>[x.theoretical,x.variance,x.varianceValue,x.cogs]),[[11,-1,-15,30],[3,0,0,100],[4.5,-0.5,-10,20]]);
assert.equal(stockValue,530);assert.equal(netVariance,-25);assert.equal(revenue,325);assert.equal(cogs,150);
assert.equal(Number(((revenue-cogs)/revenue*100).toFixed(2)),53.85);
console.log(JSON.stringify({rows,stockValue,netVariance,salesValue:revenue,cogs,gpPercent:Number(((revenue-cogs)/revenue*100).toFixed(2))},null,2));

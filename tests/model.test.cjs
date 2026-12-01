const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../src/product.js'),M=require('../src/model.js');
test('tariff config and browser copy are identical',()=>assert.deepEqual(P,require('../data/product.json')));
test('retail is bounded and contribution changes sign at the economic threshold',()=>{
 const base={plan:P.retail,spendKop:260000,costKop:1500,marginKop:10000};
 const noGrowth=M.evaluate(base);assert.equal(noGrowth.customerKop,5100);assert.equal(noGrowth.contributionKop,-6600);
 assert.equal(M.evaluate({...base,extraCount:.66}).contributionKop,0);
 assert.equal(M.evaluate({...base,extraCount:.8}).contributionKop,1400);
 assert.equal(M.evaluate({...base,extraCount:.8,feeKop:2900}).contributionKop,-5600);
 assert.equal(M.breakEvenSpend(P.retail),99000);
});
test('business max credit and required incremental margin are capped',()=>{
 const result=M.evaluate({plan:P.business,spendKop:1500000,costKop:5000,marginKop:10000,extraCount:2});
 assert.equal(result.creditKop,40000);assert.equal(result.customerKop,10100);assert.equal(result.thresholdKop,15100);assert.equal(result.contributionKop,4900);
 assert.equal(M.breakEvenSpend(P.business),598000);
});
test('cohort respects churn and negative contribution boundaries',()=>{
 const input={feeKop:9900,benefitKop:11000,extraKop:5000,costKop:1500,churnPercent:5,cacKop:15000,users:1000};
 const c=M.cohort(input);assert.equal(c.contributionKop,2400);assert.equal(c.ratio,3.2);assert.equal(c.paybackMonths,6.25);
 assert.equal(M.cohort({...input,churnPercent:0}).ltvKop,null);
 assert.equal(M.cohort({...input,extraKop:0}).paybackMonths,null);
});
test('invalid spend is rejected and zero never creates a discount',()=>{
 for(const n of [-1,NaN,Infinity,.1])assert.throws(()=>M.discount(n,P.retail));
 assert.equal(M.discount(0,P.retail),0);
 assert.equal(M.discount(Number.MAX_SAFE_INTEGER,P.retail),P.retail.capKop);
});

test('предоплата распределяется по сроку для расчёта вклада', () => {
  const product = require('../src/product.js');
  const annualCare = M.termEconomics(product.care, 12, 0, 0, 14000);
  const annualComfort = M.termEconomics(product.retail, 12, 15000, 8000, 1500);
  assert.equal(annualCare.prepaidKop, 191040);
  assert.equal(annualCare.contributionKop, 1920);
  assert.equal(annualComfort.contributionKop, -580);
});

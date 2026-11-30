const product=require('../data/product.json'),M=require('../src/model.js');
const r=product.retail,b=product.business,e=product.economics,x=product.examples;
const regular=M.evaluate({plan:r,spendKop:x.regular.count*x.regular.unitKop,costKop:r.serviceCostKop,marginKop:e.incrementalMarginKop,extraCount:e.retailExtra});
const rare=M.evaluate({plan:r,spendKop:x.rare.count*x.rare.unitKop,costKop:r.serviceCostKop});
const business=M.evaluate({plan:b,spendKop:x.businessSpendKop,costKop:b.serviceCostKop,marginKop:e.incrementalMarginKop,extraCount:e.businessExtra});
const cohort=M.cohort({feeKop:r.feeKop,benefitKop:e.averageBenefitKop,extraKop:Math.round(e.cohortExtra*e.incrementalMarginKop),costKop:r.serviceCostKop,churnPercent:e.churnPercent,cacKop:e.cacKop,users:e.payingCustomers});
console.log(JSON.stringify({product,regular,rare,business,cohort,thresholds:{retail:M.breakEvenSpend(r),business:M.breakEvenSpend(b)}}));

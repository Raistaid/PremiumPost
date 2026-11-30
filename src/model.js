/* Shared pure calculation model. Amounts are integer kopecks. */
const PremiumModel = (() => {
  function discount(spendKop, plan) {
    if (!Number.isSafeInteger(spendKop) || spendKop < 0) throw new RangeError('Invalid spend');
    return Math.min(plan.capKop, Math.round(spendKop * plan.percent / 100));
  }
  function evaluate({spendKop,plan,extraCount=0,marginKop=0,costKop=0,feeKop=plan.feeKop}) {
    if (![extraCount,marginKop,costKop,feeKop].every(n=>Number.isFinite(n)&&n>=0)) throw new RangeError('Invalid assumption');
    const creditKop=discount(spendKop,plan), extraKop=Math.round(extraCount*marginKop);
    return {creditKop,customerKop:creditKop-feeKop,contributionKop:feeKop+extraKop-creditKop-costKop,
      thresholdKop:Math.max(0,creditKop+costKop-feeKop),withPlanKop:spendKop-creditKop+feeKop};
  }
  function breakEvenSpend(plan) { return plan.capKop<plan.feeKop ? Infinity : Math.ceil(plan.feeKop*100/plan.percent); }
  function cohort({feeKop,benefitKop,extraKop,costKop,churnPercent,cacKop,users}) {
    const contributionKop=feeKop+extraKop-benefitKop-costKop;
    const ltvKop=churnPercent>0 ? contributionKop/(churnPercent/100) : null;
    return {contributionKop,mrrKop:feeKop*users,ltvKop,ratio:ltvKop!==null&&cacKop>0?ltvKop/cacKop:null,
      paybackMonths:contributionKop>0?cacKop/contributionKop:null};
  }
  return {discount,evaluate,breakEvenSpend,cohort};
})();
if (typeof module !== 'undefined') module.exports = PremiumModel;

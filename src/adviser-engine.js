/* Integer kopecks; pure auditable calculation shared with the gateway via Node. */
(function(root) {
  function calculate(x, p) {
    for (const k of ['spendKop','pages','coveredPages','visits']) if (!Number.isSafeInteger(x[k]) || x[k]<0 || x[k]>100000000) throw Error('Некорректное число: '+k);
    if (x.coveredPages>x.pages || (x.coveredPages>0 && x.visits===0)) throw Error('Проверьте страницы и посещения');
    if (x.priceKop!==null && (!Number.isSafeInteger(x.priceKop)||x.priceKop<0||x.priceKop>1000000)) throw Error('Проверьте цену страницы');
    if (!['pilot','unavailable','unknown'].includes(x.availability)) throw Error('Проверьте отделение');
    const c=p.care, r=p.retail;
    const comfortGross=Math.min(r.capKop,Math.round(x.spendKop*r.percent/100));
    // User supplies pages actually fitting in the allowed visits: never prorate visits.
    const pages=x.availability==='pilot' && x.visits<=c.visits ? Math.min(x.coveredPages,c.pages) : 0;
    const careGross=x.priceKop===null ? null : pages*x.priceKop;
    const rows=[{name:'Без подписки',gross:0,fee:0,net:0},{name:r.name,gross:comfortGross,fee:r.feeKop,net:comfortGross-r.feeKop},{name:'Забота',gross:careGross,fee:c.feeKop,net:careGross===null?null:careGross-c.feeKop}];
    const best=rows.reduce((a,b)=>b.net!==null && b.net>a.net?b:a,rows[0]);
    return {rows,verdict:best.name,coveredPages:pages,uncoveredPages:x.pages-pages,unknownPrice:x.priceKop===null,availability:x.availability};
  }
  if(typeof module!=='undefined') module.exports={calculate}; else root.AdviserEngine={calculate};
})(typeof window==='undefined'?globalThis:window);

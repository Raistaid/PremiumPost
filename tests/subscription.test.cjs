const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const app = vm.createContext({});
for (const file of ['product.js','model.js','renewal.js','dispatch.js']) {
  const script = fs.readFileSync(path.join(__dirname,'..','src',file),'utf8');
  vm.runInContext(script,app,{filename:file});
}

test('fractional credits accrue once per period regardless of grouping',()=>{
  const grouped=app.newPeriod(1,'Комфорт',9900);
  const separate=app.newPeriod(1,'Комфорт',9900);
  const all=app.applyShipments(grouped,4,24749);
  let sum=0;
  for(let i=0;i<4;i++) sum+=app.applyShipments(separate,1,24749);
  assert.equal(all,9900);
  assert.equal(sum,all);
  assert.equal(separate.creditKop-separate.chargedKop,0);
  assert.equal(app.applyShipments(separate,10,50000),5100);
  assert.equal(app.applyShipments(separate,1,50000),0);
  assert.equal(separate.creditKop,15000);
});

test('legacy credit survives migration and cannot be redeemed twice',()=>{
  const user={status:'active',plan:'Комфорт',month:8,used:140};
  app.restorePeriods(user);
  assert.equal(user.period.chargedKop,null);
  assert.equal(user.period.partial,true);
  assert.equal(app.applyShipments(user.period,1,65000),1000);
  app.closePeriod(user);
  const last=user.closedPeriods[0];
  assert.equal(last.number,8);
  assert.equal(last.creditKop,15000);
  user.period=app.newPeriod(9,'Комфорт',9900);
  app.applyShipments(user.period,1,40000);
  assert.equal(last.creditKop,15000);
  assert.equal(user.period.creditKop-user.period.chargedKop,-5900);
});

test('both decisions preserve the October and November letters',()=>{
  for(const [choice,bill] of [['cancelled',0],['renewed',9900]]){
    const [oct,nov,dec]=app.annaPeriods(choice);
    assert.equal(oct.creditKop-oct.chargedKop,5100);
    assert.equal(nov.creditKop-nov.chargedKop,-5900);
    assert.equal(dec.chargedKop,bill);
  }
});

test('a manifest respects the office, inclusive service window and existing reservations',()=>{
  const order={id:'Б-042',office:'Сосновое',ready:4,deadline:5};
  assert.match(app.orderConflict(order,'Заречное',4,[]),/Другое отделение/);
  assert.match(app.orderConflict(order,order.office,3,[]),/Будет готов/);
  assert.match(app.orderConflict(order,order.office,6,[]),/раньше/);
  for(const day of [4,5]) assert.equal(app.orderConflict(order,order.office,day,[]),'');
  assert.match(app.orderConflict(order,order.office,4,[{id:1,orders:['Б-042']}]),/С-01/);
});

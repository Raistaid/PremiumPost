const {test}=require('node:test'),a=require('node:assert/strict');
const {calculate}=require('../src/adviser-engine');const p=require('../data/product.json');
const base={spendKop:0,pages:0,coveredPages:0,visits:0,priceKop:null,availability:'unknown'};
test('zero and negative prefer no subscription',()=>{a.equal(calculate(base,p).verdict,'Без подписки');a.equal(calculate({...base,spendKop:99000},p).verdict,'Без подписки');a.equal(calculate({...base,spendKop:99010},p).verdict,'Комфорт');});
test('cap prevents unlimited benefit',()=>a.equal(calculate({...base,spendKop:10000000},p).rows[1].net,5100));
test('unknown is not zero price and cannot recommend care',()=>{const x=calculate({...base,pages:20,coveredPages:20,visits:2,availability:'pilot'},p);a.equal(x.rows[2].net,null);a.equal(x.verdict,'Без подписки');});
test('care boundaries, availability and uncovered pages',()=>{const x={...base,pages:25,coveredPages:20,visits:2,availability:'pilot',priceKop:1000};a.equal(calculate(x,p).rows[2].net,100);a.equal(calculate(x,p).uncoveredPages,5);a.equal(calculate(x,p).verdict,'Забота');a.equal(calculate({...x,visits:3},p).coveredPages,0);a.equal(calculate({...x,availability:'unknown'},p).coveredPages,0);a.equal(calculate({...x,priceKop:0},p).rows[2].net,-19900);});
test('invalid usage rejected',()=>{for(const patch of [{spendKop:-1},{pages:NaN},{coveredPages:1},{availability:'fake'}])a.throws(()=>calculate({...base,...patch},p));});

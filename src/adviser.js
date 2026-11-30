(() => {
 const form=document.getElementById('adviser-form'), output=document.getElementById('adviser-result');
 if(!form)return;
 const rub=n=>n===null?'неизвестно':(n/100).toLocaleString('ru-RU',{minimumFractionDigits:2})+' ₽';
 let inputs=null, revision=0;
 form.addEventListener('input',()=>{revision++;inputs=null;output.replaceChildren();});
 form.addEventListener('submit',e=>{
  e.preventDefault();const d=new FormData(form);
  inputs={spendKop:Math.round(Number(d.get('spend'))*100),pages:Number(d.get('pages')),coveredPages:Number(d.get('covered')),visits:Number(d.get('visits')),priceKop:d.get('price')===''?null:Math.round(Number(d.get('price'))*100),availability:d.get('availability')};
  try {
   const result=AdviserEngine.calculate(inputs,PRODUCT);revision++;
   output.replaceChildren();
   const add=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;output.append(el);return el;};
   add('h3','Результат расчёта: '+result.verdict);
   result.rows.forEach(r=>add('p',`${r.name}: польза ${rub(r.gross)} − плата ${rub(r.fee)} = ${rub(r.net)} за месяц.`));
   add('p',`В пакете «Забота»: ${result.coveredPages} страниц; вне пакета: ${result.uncoveredPages}. Остаток не переносится. Это сравнение денежных льгот; доставка, лекарства, цветная печать, куратор и бесплатные базовые услуги не включены.`);
   if(result.unknownPrice)add('p','Местная цена неизвестна: экономия «Заботы» не доказана. Вывод предварительный; уточните цену и пересчитайте.');
   if(result.availability!=='pilot')add('p','Доступность «Заботы» не подтверждена; её льготы не учитываем.');
   add('p','Ноль — только окупаемость, отрицательное число — переплата. При равенстве выбираем отсутствие подписки. Комфорт: только совместимые расходы после обычных льгот; совместимость требует проверки.');
   if(result.verdict!=='Без подписки'){const b=add('button','Посмотреть условия «'+result.verdict+'»');b.type='button';b.className='btn';b.onclick=()=>document.querySelector('.plan-button[data-profile="'+result.verdict+'"]').click();}
   const b=add('button','Запросить объяснение у AI');b.type='button';b.className='outline';
   add('p','Только по этой кнопке числовой расчёт уйдёт настроенному серверному провайдеру DeepSeek / Qwen / OpenAI-совместимому API. Контакты и документы не собираются. AI не меняет решение выше.');
   b.onclick=async()=>{const token=revision;b.disabled=true;const note=add('p','Ожидаем AI…');const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),12000);
    try{const response=await fetch('/api/adviser/explain',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(inputs),signal:abort.signal});if(!response.ok)throw Error();const data=await response.json();if(token===revision)note.textContent=data.mode==='ai'?'Объяснение AI (проверяйте по расчёту выше): '+data.text:'Расчётное демо — LLM не запускалась. '+data.text;}
    catch{if(token===revision)note.textContent='AI недоступен. Расчётное демо выше остаётся полезным; LLM-объяснение не получено.';}finally{clearTimeout(timer);b.disabled=false;}};
  }catch(err){output.textContent=err.message;inputs=null;}
 });
})();

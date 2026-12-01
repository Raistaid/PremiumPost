"""Optional macOS narration build. Website runtime does not need these tools."""
from pathlib import Path
import json,subprocess,wave,os
import imageio_ffmpeg
ROOT=Path(__file__).resolve().parents[1]
out=Path(os.environ.get('PP_DEMO_DIR','/tmp/premiumpost-demo'));out.mkdir(exist_ok=True)
D=json.loads(subprocess.check_output(['node',str(ROOT/'scripts/model-output.cjs')],text=True));P=D['product']
def n(k):return str(round(k/100))
scenes=[
 ('Почта Премиум','Подписка Комфорт стоит девяносто девять рублей в месяц. Сначала проверим её на своих обычных отправлениях.'),
 ('Калькулятор','Четыре посылки по шестьсот пятьдесят рублей дают сто пятьдесят рублей скидки. После оплаты подписки остаётся пятьдесят один рубль. Если отправить одну посылку за четыреста, выгоднее бесплатный профиль.'),
 ('Оплата и использование','Вернём исходную корзину. Клиент выбирает ежемесячный платёж и подтверждает его. Реквизиты не нужны. После отправления в кабинете видны использованная скидка, остаток лимита и история.'),
 ('Управление продлением','Клиент ставит подписку на паузу. При переходе в новый период деньги не списываются. После возобновления можно отменить следующее продление.'),
 ('Кабинет мастерской','Тариф для компании стоит двести девяносто девять рублей. Владелец добавляет сотрудника, назначает ответственного за сдачу и скачивает реестр совместимых заказов. После операции общий остаток уменьшается. Администратору доступны счёт и отчёт по операциям.'),
 ('Экономика','Полная скидка без новых отправлений даёт Почте убыток шестьдесят шесть рублей. При дополнительной марже восемьдесят рублей вклад становится положительным и составляет четырнадцать рублей. Прирост проверим относительно контрольной группы.'),
 ('Проверка спроса','В пилоте сравним цены двадцать девять и девяносто девять рублей с контрольной группой. Предзапись фиксирует интерес. Согласие на обратную связь добровольное. Все данные в прототипе синтетические.')]
result=[];md=['# Сценарий видеодемонстрации\n\n'+P['version']+' · Синтетический голос Milena, запись работы локального прототипа.']
for i,(title,text) in enumerate(scenes):
 txt=out/f'{i}.txt';txt.write_text(text)
 subprocess.run(['say','-v','Milena','-r','175','-f',str(txt),'-o',str(out/f'{i}.aiff')],check=True)
 wav=out/f'{i}.wav';subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-y','-v','error','-i',str(out/f'{i}.aiff'),'-ar','24000','-ac','1','-c:a','pcm_s16le',str(wav)],check=True)
 with wave.open(str(wav)) as f:duration=f.getnframes()/f.getframerate()
 result.append({'title':title,'text':text,'duration':duration+2,'wav':str(wav)})
 md.append('\n## '+str(i+1)+'. '+title+'\n\n'+text)
(out/'scenes.json').write_text(json.dumps(result,ensure_ascii=False,indent=2));(ROOT/'docs/demo-script.md').write_text('\n'.join(md))
print('Narration ready:',round(sum(s['duration'] for s in result)),'seconds')

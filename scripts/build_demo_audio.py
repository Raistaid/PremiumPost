"""Offline Russian narration with Piper. Set PP_VOICE_MODEL to the Dmitri ONNX file. Website runtime does not need these tools."""
from pathlib import Path
import json,subprocess,wave,os
import imageio_ffmpeg
ROOT=Path(__file__).resolve().parents[1]
out=Path(os.environ.get('PP_DEMO_DIR','/tmp/premiumpost-demo'));out.mkdir(exist_ok=True)
D=json.loads(subprocess.check_output(['node',str(ROOT/'scripts/model-output.cjs')],text=True));P=D['product']
model=os.environ['PP_VOICE_MODEL']
scenes=[
 ('Почта Премиум','Анна отправляет книги родным. Вот тарифы и три шага подключения. Посмотрим, окупится ли для неё «Комфорт».'),
 ('Калькулятор','Вот четыре посылки по шестьсот пятьдесят рублей. Скидка достигает ста пятидесяти рублей. Вычитаем плату за подписку. Остаётся пятьдесят один рубль. А если посылка всего одна? В этом месяце выгоднее отправить её без подписки.'),
 ('Оплата и использование','Вернёмся к четырём посылкам и подключим «Комфорт». Выбираем месяц за девяносто девять рублей и подтверждаем продление. Оплата учебная. Добавим отправления и посмотрим, какая скидка появилась в истории.'),
 ('Управление продлением','В следующем месяце поездок на почту не планируется. Поставим подписку на паузу. Нового списания нет. Здесь же можно возобновить подписку и управлять продлением.'),
 ('Кабинет мастерской','Для мастерской тариф стоит двести девяносто девять рублей в месяц за всю команду. Заказы собирают разные люди, а на почту удобнее сходить один раз. Владелец добавляет сотрудника, выбирает заказы и назначает Марию ответственной. Реестр готов. После отправления владелец видит общий остаток скидки и может скачать счёт и отчёт.'),
 ('Экономика','А что получает Почта? Если люди отправляют столько же, при полной скидке вклад отрицательный. Допустим, новые посылки дают ещё восемьдесят рублей после затрат. Получаем четырнадцать рублей вклада за месяц. Проверить этот прирост предстоит в пилоте.'),
 ('Проверка спроса','В пилоте сравним предложения за двадцать девять и девяносто девять рублей с контрольной группой. Посчитаем, сколько клиентов подключились, воспользовались скидкой и вернулись в следующем месяце. На сайте уже можно отметить, что подписка вам интересна.')]
result=[];md=['# Сценарий видеодемонстрации\n\n'+P['version']+' · Нейросетевой голос Дмитрий, Piper ru_RU-dmitri-medium, запись работы локального прототипа.']
for i,(title,text) in enumerate(scenes):
 txt=out/f'{i}.txt';txt.write_text(text)
 subprocess.run(['piper','-m',model,'--length-scale','1.0','--sentence-silence','0.18','-i',str(txt),'-f',str(out/f'{i}-source.wav')],check=True)
 wav=out/f'{i}.wav';subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-y','-v','error','-i',str(out/f'{i}-source.wav'),'-ar','24000','-ac','1','-c:a','pcm_s16le',str(wav)],check=True)
 with wave.open(str(wav)) as f:duration=f.getnframes()/f.getframerate()
 result.append({'title':title,'text':text,'duration':duration+2,'wav':str(wav)})
 md.append('\n## '+str(i+1)+'. '+title+'\n\n'+text)
(out/'scenes.json').write_text(json.dumps(result,ensure_ascii=False,indent=2));(ROOT/'docs/demo-script.md').write_text('\n'.join(md))
print('Narration ready:',round(sum(s['duration'] for s in result)),'seconds')

from pathlib import Path
import json,os,wave,subprocess
import imageio_ffmpeg
ROOT=Path(__file__).resolve().parents[1];d=Path(os.environ.get('PP_DEMO_DIR','/tmp/premiumpost-demo'))
timeline=json.loads((d/'timeline.json').read_text());rate=24000;audio=bytearray(int((timeline[-1]['end']+1)*rate)*2)
def stamp(t):
 ms=round(t*1000);return f'{ms//3600000:02}:{ms//60000%60:02}:{ms//1000%60:02},{ms%1000:03}'
sub=[]
for i,s in enumerate(timeline):
 with wave.open(s['wav']) as f:frames=f.readframes(f.getnframes())
 at=int((s['start']+.25)*rate)*2;audio[at:at+len(frames)]=frames
 # Short, readable scene captions; complete speech script is delivered separately.
 sub.append(f'{i+1}\n{stamp(s["start"])} --> {stamp(s["end"])}\n{s["title"]}\n')
with wave.open(str(d/'voice.wav'),'wb') as f:f.setnchannels(1);f.setsampwidth(2);f.setframerate(rate);f.writeframes(audio)
(d/'captions.srt').write_text('\n'.join(sub))
comments = [
 'Комфорт   /   99 ₽ в месяц за скидку на отправления и упаковку',
 'Калькулятор   /   150 ₽ скидки − 99 ₽ за месяц = 51 ₽ экономии',
 'Кабинет   /   После демооплаты скидка появляется в истории операций',
 'Продление   /   Пауза отключает следующее списание',
 'Мастерская   /   Один реестр на команду, счёт и отчёт для владельца',
 'Экономика   /   99 ₽ + 80 ₽ новой маржи − 150 ₽ скидки − 15 ₽ затрат = 14 ₽',
 'Пилот   /   Сравним частоту отправлений в трёх группах за два месяца',
]
filters = ['setpts='+os.environ.get('PP_RECORD_SPEED','1')+'*PTS',
           'pad=iw:ih+76:0:0:color=0x172341', 'drawbox=x=0:y=ih-76:w=9:h=76:color=0xD4BA88:t=fill']
for index, (scene, comment) in enumerate(zip(timeline, comments, strict=True)):
 caption=d/f'comment-{index}.txt'
 caption.write_text(comment)
 filters.append(f"drawtext=fontfile='{ROOT}/assets/golos.ttf':textfile='{caption}':fontcolor=white:fontsize=23:x=32:y=h-50:enable='between(t,{scene['start']},{scene['end']})'")
subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-nostdin','-y','-v','error','-i',str(d/'screen.webm'),'-i',str(d/'voice.wav'),'-i',str(d/'captions.srt'),'-map','0:v','-map','1:a','-map','2:s','-vf',','.join(filters),'-c:v','libx264','-preset','veryfast','-crf','22','-pix_fmt','yuv420p','-af','highpass=f=65,loudnorm=I=-16:TP=-1.5:LRA=8','-c:a','aac','-b:a','128k','-c:s','mov_text','-metadata:s:a:0','language=rus','-metadata:s:s:0','language=rus','-movflags','+faststart','-t',str(timeline[-1]['end']+1),str(ROOT/'docs/demo.mp4')],check=True)
print('Built docs/demo.mp4:',round(timeline[-1]['end']),'seconds')

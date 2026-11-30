# Legacy narration mux; current captioned recording is encoded without this audio.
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
subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-nostdin','-y','-v','error','-i',str(d/'screen.webm'),'-i',str(d/'voice.wav'),'-i',str(d/'captions.srt'),'-map','0:v','-map','1:a','-map','2:s','-vf','setpts='+os.environ.get('PP_RECORD_SPEED','1')+'*PTS','-c:v','libx264','-preset','veryfast','-crf','22','-pix_fmt','yuv420p','-c:a','aac','-b:a','128k','-c:s','mov_text','-metadata:s:a:0','language=rus','-metadata:s:s:0','language=rus','-movflags','+faststart','-t',str(timeline[-1]['end']+1),str(ROOT/'docs/demo.mp4')],check=True)
print('Built docs/demo.mp4:',round(timeline[-1]['end']),'seconds')

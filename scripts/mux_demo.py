from pathlib import Path
import json, os, re, subprocess, textwrap, wave
import imageio_ffmpeg
ROOT=Path(__file__).resolve().parents[1];d=Path(os.environ.get('PP_DEMO_DIR','/tmp/premiumpost-demo'))
timeline=json.loads((d/'timeline.json').read_text());rate=24000;audio=bytearray(int((timeline[-1]['end']+1)*rate)*2)
def stamp(t):
 ms=round(t*1000);return f'{ms//3600000:02}:{ms//60000%60:02}:{ms//1000%60:02},{ms%1000:03}'
sub = []
filters = [
    'setpts=' + os.environ.get('PP_RECORD_SPEED', '1') + '*PTS',
    'pad=iw:ih+138:0:0:color=0x172341',
    'drawbox=x=0:y=ih-138:w=8:h=138:color=0xDAC193:t=fill',
]
font = f"fontfile='{ROOT}/assets/golos.ttf'"
for i, scene in enumerate(timeline):
    with wave.open(scene['wav']) as source:
        assert (source.getframerate(), source.getnchannels(), source.getsampwidth()) == (rate, 1, 2)
        frames = source.readframes(source.getnframes())
    start_sample = round((scene['start'] + 0.25) * rate)
    offset = start_sample / rate
    audio[start_sample * 2:start_sample * 2 + len(frames)] = frames
    sentences = re.split(r'(?<=[.!?])\s+', scene['text'].strip())
    # Piper inserts 180 ms of digital silence between sentences. Locate it
    # in the delivered PCM, so changing the voice or tempo keeps cues aligned.
    pauses = list(re.finditer(bytes([0]) + b'{7200,}', frames))
    if len(pauses) != len(sentences) - 1:
        raise ValueError(f"Check sentence boundaries in scene {i + 1}")
    starts = [0] + [gap.end() for gap in pauses]
    ends = [gap.start() for gap in pauses] + [len(frames)]
    title = d / f'section-{i}.txt'
    title.write_text(scene['title'])
    filters.append(f"drawtext={font}:textfile='{title}':fontcolor=0xEBD4A5:fontsize=19:x=36:y=h-125:enable='between(t,{scene['start']},{scene['end']})'")
    for sentence, begin, end in zip(sentences, starts, ends, strict=True):
        begin = offset + begin / (2 * rate)
        end = offset + end / (2 * rate)
        lines = textwrap.fill(sentence, width=64, break_long_words=False)
        if lines.count('\n') > 1:
            raise ValueError(f"Caption exceeds two lines: {sentence}")
        cue = len(sub) + 1
        sub.append(f'{cue}\n{stamp(begin)} --> {stamp(end)}\n{lines}\n')
        caption = d / f'speech-{cue}.txt'
        caption.write_text(lines)
        filters.append(f"drawtext={font}:textfile='{caption}':fontcolor=white:fontsize=29:line_spacing=5:x=36:y=h-91:enable='between(t,{begin},{end})'")
with wave.open(str(d/'voice.wav'),'wb') as f:
    f.setparams((1,2,rate,0,'NONE','not compressed'))
    f.writeframes(audio)
(d/'captions.srt').write_text('\n'.join(sub))
subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-nostdin','-y','-v','error','-i',str(d/'screen.webm'),'-i',str(d/'voice.wav'),'-i',str(d/'captions.srt'),'-map','0:v','-map','1:a','-map','2:s','-vf',','.join(filters),'-c:v','libx264','-preset','veryfast','-crf','22','-pix_fmt','yuv420p','-af','highpass=f=65,loudnorm=I=-16:TP=-1.5:LRA=8','-c:a','aac','-b:a','128k','-c:s','mov_text','-metadata:s:a:0','language=rus','-metadata:s:s:0','language=rus','-movflags','+faststart','-t',str(timeline[-1]['end']+1),str(ROOT/'docs/demo.mp4')],check=True)
print('Built docs/demo.mp4:',round(timeline[-1]['end']),'seconds')

"""Encode the current burned-in-caption recording without legacy narration."""
import os, subprocess
from pathlib import Path
import imageio_ffmpeg
root=Path(__file__).resolve().parents[1]
d=Path(os.environ.get('PP_DEMO_DIR','/tmp/pp-current-demo'))
subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-nostdin','-y','-v','error','-i',str(d/'screen.webm'),'-an','-c:v','libx264','-preset','veryfast','-crf','22','-pix_fmt','yuv420p','-movflags','+faststart',str(root/'docs/demo.mp4')],check=True)

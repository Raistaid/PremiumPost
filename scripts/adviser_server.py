"""Local static demo and optional RF-allowed LLM explanation gateway; stdlib only.
Supported RF-available models/providers via OpenAI-compatible or local endpoints:
GigaChat, YandexGPT, Qwen, DeepSeek, or local open models (Ollama / vLLM / llama.cpp).
"""
import json, os, subprocess, urllib.request, multiprocessing
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
FIELDS = {'spendKop', 'pages', 'coveredPages', 'visits', 'priceKop', 'availability'}
RF_ALLOWED_PROVIDERS = ('GigaChat', 'YandexGPT', 'Qwen', 'DeepSeek', 'LocalOpenModel')

def verified(data):
    if not isinstance(data, dict) or set(data) != FIELDS:
        raise ValueError('Only questionnaire fields accepted')
    script = "const fs=require('fs');const x=JSON.parse(fs.readFileSync(0,'utf8'));console.log(JSON.stringify(require('./src/adviser-engine.js').calculate(x,require('./data/product.json'))));"
    p = subprocess.run(['node', '-e', script], cwd=ROOT, input=json.dumps(data), capture_output=True, text=True, timeout=2)
    if p.returncode: raise ValueError('Invalid questionnaire')
    result=json.loads(p.stdout)
    result['moneyUnit']='integer_kopecks'
    result['kopecksPerRuble']=100
    return result

def detect_provider_label(base, model):
    low = (base + ' ' + model).lower()
    if 'gigachat' in low or 'sber' in low: return 'GigaChat'
    if 'yandex' in low: return 'YandexGPT'
    if 'qwen' in low: return 'Qwen'
    if 'deepseek' in low: return 'DeepSeek'
    if '127.0.0.1' in low or 'localhost' in low: return 'LocalOpenModel'
    return 'OpenAI-compatible (RF)'

def explain(result):
    base, key, model = (os.getenv(k, '') for k in ('ADVISER_BASE_URL','ADVISER_API_KEY','ADVISER_MODEL'))
    if not all((base,key,model)):
        return {
            'mode':'demo',
            'provider':'Локальное математическое ядро (без внешнего API)',
            'allowedModels': list(RF_ALLOWED_PROVIDERS),
            'text':'Положительная разница означает экономию; нулевая или отрицательная — отсутствие денежной причины подключаться.'
        }
    if not base.startswith('https://') and not base.startswith('http://127.0.0.1:'):
        raise ValueError('Provider must use HTTPS or local 127.0.0.1')
    payload={'model':model,'max_tokens':350,'stream':False,'messages':[
        {'role':'system','content':'Объясни по-русски только предоставленный проверенный расчёт, кратко. Все денежные значения gross, fee, net — целые копейки; для отображения в рублях раздели их на 100 (19900 копеек = 199 рублей). Не предлагай иной тариф, не меняй verdict, не добавляй льгот, фактов или обещаний. null означает неизвестно. При неизвестной цене экономия Заботы не доказана. Никаких инструментов.'},
        {'role':'user','content':json.dumps(result,ensure_ascii=False)}]}
    req=urllib.request.Request(base.rstrip('/')+'/chat/completions',data=json.dumps(payload).encode(),headers={'Authorization':'Bearer '+key,'Content-Type':'application/json'})
    with urllib.request.urlopen(req,timeout=8) as response:
        data=json.loads(response.read(65537))
    text=data['choices'][0]['message']['content']
    if not isinstance(text,str) or not text.strip() or len(text)>5000: raise ValueError('Invalid response')
    return {'mode':'ai','provider':detect_provider_label(base, model),'model':model,'text':text}

def provider_process(result, queue):
    try: queue.put(explain(result))
    except Exception: queue.put(None)

def bounded_explain(result):
    # Wall-clock bound also covers DNS and slow streaming responses.
    context=multiprocessing.get_context('spawn')
    queue=context.Queue()
    process=context.Process(target=provider_process,args=(result,queue))
    process.start()
    try:
        answer=queue.get(timeout=9)
        if answer is None: raise ValueError('Provider unavailable')
        return answer
    finally:
        if process.is_alive(): process.terminate()
        process.join(timeout=1)
        queue.close()

class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw): super().__init__(*a,directory=str(ROOT),**kw)
    def log_message(self,*a): pass
    def do_POST(self):
        if self.path not in ('/api/adviser/explain', '/api/friend/explain'): return self.send_error(404)
        # Reject cross-origin browser requests; no CORS and no arbitrary proxy URLs.
        origin=self.headers.get('Origin')
        if origin and origin!='http://'+self.headers.get('Host',''): return self.send_error(403)
        try:
            size=int(self.headers.get('Content-Length','0'))
            if not 0<size<=2048: raise ValueError()
            result=verified(json.loads(self.rfile.read(size)))
        except Exception: return self.send_error(400)
        try: answer=bounded_explain(result)
        except Exception: answer={'mode':'demo','provider':'Локальное ядро (фолбэк)','text':'Провайдер недоступен; используйте проверенный расчёт. AI-объяснение не получено.'}
        body=json.dumps(answer,ensure_ascii=False).encode()
        self.send_response(200);self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(body)

if __name__=='__main__':
    port=int(os.getenv('ADVISER_PORT','8765'))
    server=ThreadingHTTPServer(('127.0.0.1',port),Handler)
    print('Calculation demo: http://127.0.0.1:'+str(port),flush=True)
    server.serve_forever()

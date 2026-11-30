import importlib.util, os, unittest, json
from unittest.mock import patch
from io import BytesIO
from pathlib import Path
spec=importlib.util.spec_from_file_location('gateway',Path(__file__).resolve().parents[1]/'scripts/adviser_server.py')
g=importlib.util.module_from_spec(spec);spec.loader.exec_module(g)
class GatewayTests(unittest.TestCase):
    def test_verified_and_reject_pii(self):
        data=dict(spendKop=99000,pages=0,coveredPages=0,visits=0,priceKop=None,availability='unknown')
        result=g.verified(data)
        self.assertEqual(result['verdict'],'Без подписки')
        self.assertEqual(result['moneyUnit'],'integer_kopecks')
        self.assertEqual(result['kopecksPerRuble'],100)
        with self.assertRaises(ValueError): g.verified(dict(data,email='forbidden'))
    def test_offline_never_calls_provider(self):
        with patch.dict(os.environ,{},clear=True),patch.object(g.urllib.request,'urlopen') as call:
            self.assertEqual(g.explain({})['mode'],'demo');call.assert_not_called()
    def test_provider_fixture_timeout_and_no_tools(self):
        def fixture(req,timeout):
            self.assertEqual(timeout,8)
            payload=json.loads(req.data);self.assertNotIn('tools',payload)
            self.assertEqual(payload['model'],'fixture')
            self.assertIn('раздели их на 100',payload['messages'][0]['content'])
            calculation=json.loads(payload['messages'][1]['content'])
            self.assertEqual(calculation['moneyUnit'],'integer_kopecks')
            self.assertEqual(calculation['rows'][2]['fee'],19900)
            return BytesIO(json.dumps({'choices':[{'message':{'content':'Проверенный расчёт.'}}]}).encode())
        with patch.dict(os.environ,{'ADVISER_BASE_URL':'https://example.invalid/v1','ADVISER_API_KEY':'fixture','ADVISER_MODEL':'fixture'}),patch.object(g.urllib.request,'urlopen',fixture):
            result=g.verified(dict(spendKop=0,pages=0,coveredPages=0,visits=0,priceKop=None,availability='unknown'))
            self.assertEqual(g.explain(result)['mode'],'ai')
if __name__=='__main__': unittest.main()

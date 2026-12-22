"""Offline route and state checks for the concurrency course."""
import secrets
import tempfile
import unittest
from pathlib import Path
from werkzeug.security import generate_password_hash
from hub.app import create_app, COURSES

class TestConcurrencyCourse(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.password = secrets.token_hex(12)
        self.app = create_app(dict(TESTING=True, SECRET_KEY=secrets.token_hex(32),
            PASSWORD_HASH=generate_password_hash(self.password), INGEST_TOKEN=secrets.token_hex(32),
            DB=str(Path(folder.name)/'test.sqlite'), SESSION_COOKIE_SECURE=False, PUBLIC=True))
        self.client = self.app.test_client()
        self.course = '/learn/concurrency'
        self.key = 'xunxu-python-concurrency-owner-v1'
        self.api = '/api/state/'+self.key

    def test_visitor(self):
        self.assertIn(self.course, self.client.get('/').get_data(as_text=True))
        res = self.client.get(self.course)
        self.assertEqual(res.status_code,200)
        self.assertEqual(res.data,(Path(__file__).resolve().parents[1]/COURSES['concurrency']).read_bytes())
        self.assertNotIn(b'course-sync.js',res.data)
        self.assertNotIn(self.key.encode(),res.data)
        self.assertEqual(self.client.get(self.api).status_code,401)
        self.assertEqual(self.client.get('/api/export').status_code,401)
        self.assertTrue({'llm','lab'}.issubset(COURSES))

    def test_owner(self):
        self.client.get('/login')
        with self.client.session_transaction() as session:
            token = session['login_csrf']
        response = self.client.post('/login',data={'csrf':token,'password':self.password})
        self.assertEqual(response.status_code,302)
        with self.client.session_transaction() as session:
            token = session['csrf']
        html=self.client.get(self.course).get_data(as_text=True)
        self.assertIn('data-course="concurrency"',html)
        self.assertIn("const key='"+self.key+"';",html)
        self.assertIn(token,self.client.get('/admin').get_data(as_text=True))
        data={'value':{'done':['3.3'],'last':'3.3','notes':{'3.3':'调度'}},'revision':0}
        result=self.client.put(self.api, json=data, headers={'X-CSRF-Token':token})
        self.assertEqual(result.status_code,200)
        self.assertEqual(self.client.get(self.api).get_json()['value'],data['value'])
        self.assertEqual(self.app.test_client().get(self.api).status_code,401)

    def test_private_mode(self):
        self.app.config['PUBLIC']=False
        self.assertEqual(self.client.get(self.course).status_code,302)

if __name__=='__main__':
    unittest.main()

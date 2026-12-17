import unittest
import json
import runpy
from pathlib import Path
from unittest.mock import Mock, patch
from docker_diagnostics import diagnostic


class Diagnostics(unittest.TestCase):
    def test_module(self):
        data = diagnostic(b"""#8 [backend runtime 5/5] RUN node scripts/check-runtime.cjs
#8 VT_CHECK_PRISMA_OK
#8 VT_CHECK_APP_FAIL
#8 Error: Cannot find module '@nestjs/common'
#8 at load (/app/dist/app.module.js:17:11)
#8 code: 'MODULE_NOT_FOUND'
failed to solve: exit code: 1""")
        self.assertEqual(data['modules'], ['@nestjs/common'])
        self.assertEqual(data['steps'], ['backend runtime 5/5'])
        self.assertEqual(data['checks'], ['VT_CHECK_PRISMA_OK','VT_CHECK_APP_FAIL'])
        self.assertEqual(data['codes'], ['MODULE_NOT_FOUND'])
        self.assertEqual(data['exit'], ['1'])
        self.assertEqual(data['frames'], ['dist/app.module.js:17:11'])

    def test_prisma_import(self):
        data = diagnostic(b"""#17 [runtime 5/5] RUN node scripts/check-runtime.cjs
VT_CHECK_ARGON2_OK
VT_CHECK_PRISMA_OK
VT_CHECK_CLIENT_FAIL
MODULE_NOT_FOUND
Cannot find module './internal/class.ts'
/app/dist/generated/prisma/client.js:40:29
""")
        self.assertEqual(data['modules'], ['./internal/class.ts'])
        self.assertEqual(data['frames'], ['dist/generated/prisma/client.js:40:29'])
        self.assertEqual(data['checks'][-1], 'VT_CHECK_CLIENT_FAIL')

    def test_private(self):
        data = diagnostic(b'JWT_ACCESS_SECRET=canary-abc\npostgresql://private:canary-abc@example.invalid/db\nEACCES')
        self.assertEqual(data, {'codes':['EACCES']})

    def test_plain_node_error(self):
        self.assertEqual(diagnostic(b'ReferenceError: crypto is not defined')['globals'], ['crypto'])


class BackendProbe(unittest.TestCase):
    def test_image_only_and_failure_gate(self):
        probe=runpy.run_path(str(Path(__file__).with_name('docker-check.py')))['backend_probe']
        for success in (True,False):
            output='\n'.join('VT_CHECK_'+k+'_OK' for k in
                    ['DIST','JWT','ARGON2','PRISMA','CLIENT','APP','RUNTIME']) if success else 'VT_CHECK_CLIENT_FAIL'
            docker=Mock(side_effect=['',json.dumps([{'Config':{'User':'node'},'Id':'test-image'}]),output])
            report={'built':[],'passed':[]}
            with patch.dict(probe.__globals__,docker=docker,save=Mock(),report=report):
                if success:
                    probe('test')
                else:
                    with self.assertRaises(ValueError):
                        probe('test')
            self.assertEqual(report['built'],['backend'])
            self.assertEqual(bool(report.get('backendVerified')),success)
            self.assertEqual(len(docker.call_args_list),3)
            self.assertEqual(docker.call_args_list[0].args[-2:],('build','backend'))
            args=docker.call_args_list[-1].args
            self.assertEqual(args[args.index('--network')+1],'none')
            self.assertIn('--read-only',args)


if __name__=='__main__':
    unittest.main()

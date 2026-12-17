import io
import json
from pathlib import Path
import re
import runpy
import tarfile
import tempfile
import unittest
from unittest.mock import patch
from types import SimpleNamespace


def entry(archive, name, data):
    member=tarfile.TarInfo(name)
    if data is None:
        member.type=tarfile.DIRTYPE
    else:
        member.size=len(data)
    archive.addfile(member,None if data is None else io.BytesIO(data))


def export(entries):
    layer=io.BytesIO()
    with tarfile.open(fileobj=layer,mode='w:gz') as tar:
        for name,body in entries:
            entry(tar,name,body)
    result=io.BytesIO()
    with tarfile.open(fileobj=result,mode='w') as tar:
        entry(tar,'manifest.json',json.dumps([{'Config':'config.json','Layers':['layer.tar']}]).encode())
        entry(tar,'config.json',b'{}')
        entry(tar,'layer.tar',layer.getvalue())
    return result.getvalue()


class ImageScan(unittest.TestCase):
    def setUp(self):
        self.scan=runpy.run_path(str(Path(__file__).with_name('docker-check.py')))['export_and_scan']
        self.report={'checkingImage':'vtqa-test'}
        self.temp=tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)

    def run_scan(self,entries,rc=0):
        def fake(cmd,**kwargs):
            self.assertEqual(cmd,['docker','image','save','sha256:test'])
            self.assertEqual(Path(kwargs['stdout'].name).parent.parent,Path(self.temp.name))
            kwargs['stdout'].write(export(entries))
            return SimpleNamespace(returncode=rc,stderr=b'io: read/write on closed pipe private-canary' if rc else b'')
        with patch.dict(self.scan.__globals__,report=self.report,directory=Path(self.temp.name),save=lambda:None),patch('subprocess.run',fake):
            return self.scan('sha256:test',re.compile(b'private-canary'),set())

    def test_export_failed_before_scan(self):
        with self.assertRaises(RuntimeError):
            self.run_scan([('app/.env',b'private-canary')],1)
        self.assertEqual(self.report['exportErrors'],['closed pipe'])
        self.assertNotIn('finding',self.report)
        self.assertNotIn('private-canary',json.dumps(self.report))

    def test_empty_system_directory_only(self):
        self.assertEqual(self.run_scan([('var/backups',None),('app/dist/main.js',b'ok')]),1)
        for name in ('var/backups','var/backups/record','app/backups','app/.env','app/claves'):
            with self.assertRaises(ValueError):
                self.run_scan([(name,b'file')])
            self.assertEqual(self.report['finding'],'ruta privada')

    def test_incomplete_layer_list(self):
        self.report['expectedLayers']=2
        with self.assertRaises(ValueError):
            self.run_scan([('app/main.js',b'clean')])

    def test_credential_across_chunks(self):
        with self.assertRaises(ValueError):
            self.run_scan([('app/node_modules/fixture/test.js',b'x'*(1024*1024-4)+b'private-canary')])
        self.assertEqual(self.report['finding'],'coincidencia de credencial')
        self.assertEqual(self.report['layerIndex'],0)
        self.assertNotIn('private-canary',json.dumps(self.report))

if __name__=='__main__':
    unittest.main()

"""Diagnóstico de BuildKit. Solo se guardan códigos y referencias permitidos."""
import json
import os
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
OLD = 'vtqa70df4ab3cd98'


def diagnostic(raw):
    text = re.sub(r'\x1b\[[0-9;]*m', '', raw.decode('utf-8','replace'))
    evidence = {}
    patterns = {
        'codes': r'\b(?:ERR_[A-Z_]{2,50}|MODULE_NOT_FOUND|EACCES|ENOENT|EAI_AGAIN|EPERM|ECONNREFUSED|ETIMEDOUT|ENOSPC|ENOTFOUND|P\d{4}|TS\d{4,5}|GLIBC_[0-9.]+|TypeError|SyntaxError|ReferenceError|RangeError|ELIFECYCLE|EINTEGRITY|EBADENGINE|ENOTCACHED|EUSAGE)\b',
        'exit': r'exit code: (\d{1,3})',
        'steps': r'\[((?:(?:frontend|backend|migrate) )?(?:base|client|build|dependencies|runtime|frontend|backend|production) \d+/\d+)\]',
        'errors': r'(?:Cannot find module|Cannot find package|not defined|is not a function|invalid ELF header|Permission denied|Cannot use import statement|unexpected token|Unsupported engine|No such file or directory|out of memory|heap limit|no space left on device|failed to resolve|read-only file system|unable to verify the first certificate|self-signed certificate|bad option|failed to solve|npm error|connection refused|address already in use|unhealthy|failed to compute cache key|port is already allocated)',
        'checks': r'\bVT_CHECK_(?:APP|ARGON2|PRISMA|CLIENT|DIST|JWT|RUNTIME)_(?:OK|FAIL)\b',
        'modules': r'''(?:Cannot find (?:module|package)|Error loading shared library) ['"]?((?:@?[\w.-]+/){0,8}[\w.-]+)['" :\n]''',
        'frames': r'(?:/app/|/client/)((?:dist/|node_modules/|src/)[@a-zA-Z0-9_./-]{1,115}\.[cm]?[jt]s:\d+(?::\d+)?)',
        'globals': r'\b(crypto|require|exports|__dirname|module|process|fetch|Reflect|Buffer|URL|window|document) is not defined',
    }
    for key, pattern in patterns.items():
        items = list(dict.fromkeys(re.findall(pattern,text)))
        items = [x for x in items if not re.search(r'(?i)secret|password|token|xsmtpsib|xkeysib|gh[pousr]_|[a-z0-9_-]{32,}', x)]
        if items:
            evidence[key] = items[-16:]
    return evidence


def previous():
    os.umask(0o077)
    folder=ROOT/'backups'/OLD
    info=json.loads((folder/'result.json').read_text())
    if info.get('project')!=OLD or info.get('ok') is not False:
        raise ValueError()
    records={}
    for ref in (Path.home()/'.docker/buildx/refs/default/default').glob('*'):
        if not re.fullmatch('[a-z0-9]{25}',ref.name) or not 1797518305 <= ref.stat().st_mtime <= 1797518401:
            continue
        meta=json.loads(ref.read_text())
        target=meta.get('Target')
        if meta.get('LocalPath')!=str(ROOT) or meta.get('DockerfilePath')!=str(ROOT/'Dockerfile') or target not in ('backend','frontend','migrate'):
            continue
        p=subprocess.run(['docker','buildx','history','logs','--progress=plain',ref.name],capture_output=True,timeout=90)
        records[target]={'read':p.returncode==0,**diagnostic(p.stdout+b'\n'+p.stderr)}
    inventory={}
    for kind,args in [('containers',['ps','-a']),('networks',['network','ls']),('volumes',['volume','ls']),('images',['image','ls'])]:
        p=subprocess.run(['docker',*args,'-q','--filter','label=com.docker.compose.project='+OLD],capture_output=True,timeout=20)
        inventory[kind]=len(set(p.stdout.splitlines())) if p.returncode==0 else None
    report={'project':OLD,'history':records,'resourcesByComposeLabel':inventory}
    if any(item['read'] for item in records.values()) or not (folder/'history.json').exists():
        (folder/'history.json').write_text(json.dumps(report,indent=2)+'\n')
    print('Diagnóstico privado:',len(records),'referencias,',sum(x['read'] for x in records.values()),'registros recuperados.')



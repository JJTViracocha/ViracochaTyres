"""Preparar una instantánea revisada y publicar exclusivamente en GitHub privado."""
import os, re, sys, json, tempfile, subprocess as sp, time
from pathlib import Path
from urllib.parse import unquote_to_bytes

root = Path(__file__).resolve().parents[1]
os.chdir(root)
os.umask(0o077)
out = root/'backups'
out.mkdir(exist_ok=True)
bundle = out/'github-review.bundle'
report = {'ok':False}
env = {k:v for k,v in os.environ.items() if not k.startswith(('GIT_', 'GH_DEBUG'))}
env.update(GH_HOST='github.com', GH_PROMPT_DISABLED='1', GIT_TERMINAL_PROMPT='0',
           GIT_NO_REPLACE_OBJECTS='1', GIT_OPTIONAL_LOCKS='0')

def step(name):
    report['step']=name
    print(name,flush=True)

def check(ok):
    if not ok:
        raise ValueError()

def run(*args,cwd=root,data=None,optional=False):
    p=sp.run(args,cwd=cwd,input=data,capture_output=True,env=env,timeout=180)
    if optional: return p
    check(p.returncode==0)
    return p.stdout.rstrip(b'\n')

def git(*args,**kw):
    return run('git',*args,**kw)

def secrets():
    values=set()
    for d in [root,root/'backend',root/'frontend',root/'deploy']:
        for p in [*d.glob('.env*'),d/'claves',d/'.runtime-jwt-secret',d/'CREDENCIALES_INICIALES.txt']:
            if not p.is_file() or p.name=='.env.example': continue
            raw=p.read_bytes()
            for s in re.findall(rb'postgres(?:ql)?://[^:\s/]+:([^@\s]+)@',raw):
                values.update([s,unquote_to_bytes(s)])
            for line in raw.splitlines():
                if p.name=='.runtime-jwt-secret': values.add(line.strip())
                if re.search(rb'(?i)pass|secret|token|api.key|clave|contrase',line):
                    values.add(re.split(rb'[:=]',line,maxsplit=1)[-1].strip(b" \t\"'"))
    return {v for v in values if len(v)>=8 and b' ' not in v}

pattern=re.compile(rb'-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----|(?:gh[pousr]_|github_pat_|xkeysib-|xsmtpsib-|sk_live_|AKIA)[a-zA-Z0-9_-]{16,}|\b(?!console\.neon\.tech\b)[a-z0-9-]+\.neon\.tech\b|postgres(?:ql)?://[\w.-]+:(?!CAMBIAR_CLAVE_LOCAL@localhost|canary-abc@example\.invalid)[^\s@$\x22\x27]+@')
private=re.compile(rb'(?i)(^|/)(?:\.env(?!\.example$).*|claves(?:\..*)?|credenciales_iniciales.*|backups|node_modules|\.ssh|\.aws|\.npmrc|\.runtime-jwt-secret|.*\.(?:pem|key|dump|backup|bundle|sqlite|zip|pgdump|env|pfx|p12|bak))($|/)')
def audit(directory,refs,label):
    known=secrets()
    def g(*args): return git(*args,cwd=directory)
    check(g('rev-parse','--is-shallow-repository')==b'false')
    objects=g('rev-list','--objects','--all','--reflog',*refs).splitlines()
    report[label]=len(objects)
    hits=[]
    for item in objects:
        oid,_,path=item.partition(b' ')
        kind=g('cat-file','-t',oid)
        raw=g('cat-file',kind,oid)
        if kind==b'tree':
            names=g('ls-tree','-z',oid).split(b'\0')[:-1]
            if any(private.search(n.split(b'\t',1)[1]) or n.startswith((b'120000 ',b'160000 ')) for n in names):
                hits.append([oid[:10].decode(),'ruta'])
        elif pattern.search(raw) or any(s in raw for s in known):
            hits.append([oid[:10].decode(),'contenido'])
    report[label+'Alerts']=hits
    check(not hits)

def main(tmp):
    check(sys.argv[1:] in [['--prepare'],['--publish']])
    publish=sys.argv[1]=='--publish'
    step('Inventario de archivos y revisión de contenido')
    repo=tmp/'review'
    git('init','-q','-b','main',repo)
    def snap(*args,**kwargs):
        return git('--git-dir',repo/'.git','--work-tree',root,*args,**kwargs)
    paths=snap('ls-files','-zo','--exclude-standard').split(b'\0')[:-1]
    report['files']=len(paths)
    check(all(os.fsencode(p) in paths for p in ['Dockerfile','render.yaml','frontend/package.json','frontend/scripts/configure-vercel.mjs','README.md']))
    check(sum(p.endswith(b'/migration.sql') for p in paths)==4)
    for p in paths:
        f=root/os.fsdecode(p)
        check(f.is_file() and not f.is_symlink() and not private.search(p))
        oid=snap('hash-object','-w','--stdin',data=f.read_bytes())
        snap('update-index','--add','--cacheinfo','100755' if f.stat().st_mode&0o111 else '100644',oid,p)
    tree=snap('write-tree')
    report['tree']=tree.decode()
    if publish:
        snap('bundle','verify',bundle)
        snap('fetch','-q',bundle,'refs/heads/main')
        check(snap('rev-parse','FETCH_HEAD^{tree}')==tree)
        sha=snap('rev-parse','FETCH_HEAD')
    else:
        sha=snap('-c','user.name=ViracochaTyres','-c','user.email=viracochatyres@gmail.com','commit-tree',tree,'-m','ViracochaTyres: aplicación, migraciones, Docker verificado y documentación')
    snap('update-ref','refs/heads/main',sha)
    audit(repo,[],'snapshot')
    snap('fsck','--full')
    report['commit']=sha.decode()
    if not publish:
        snap('bundle','create',tmp/'review.bundle','main')
        snap('bundle','verify',tmp/'review.bundle')
        os.replace(tmp/'review.bundle',bundle)
        return
    step('Revisión del historial local, índice y remotos')
    exists=git('rev-parse','--show-toplevel',optional=True)
    if exists.returncode:
        check(not Path('.git').exists())
        git('init','-q','-b','main')
    else: check(Path(os.fsdecode(exists.stdout.strip())).resolve()==root)
    report['changes']=len(git('status','--porcelain','-z').split(b'\0'))-1
    report['remotes']=len(git('remote','-v').splitlines())
    head=git('rev-parse','--verify','HEAD',optional=True).stdout.strip()
    audit(root,['HEAD'] if head else [],'local')
    check(not git('diff','--cached','--name-only') and not git('ls-files','-u'))
    check(git('symbolic-ref','--short','HEAD')==b'main')
    if head and head!=sha:
        check(git('rev-parse','HEAD^{tree}')==tree)
        sha=head
    step('Autenticación de GitHub CLI')
    run('gh','auth','status','--hostname','github.com')
    login=run('gh','api','user','--jq','.login').decode()
    check(re.fullmatch('[a-zA-Z0-9-]+',login))
    name=login+'/ViracochaTyres'
    url='https://github.com/'+name+'.git'
    check(not git('remote') or (git('remote')==b'origin' and all(git('remote','get-url',*flag,'--all','origin').decode() in (url,url[:-4],'git@github.com:'+name+'.git') for flag in [[],['--push']])))
    step('Comprobación de visibilidad privada')
    def verify():
        data=json.loads(run('gh','api','repos/'+name))
        check(data['private'] and data['visibility']=='private' and not data['archived'] and data['full_name'].lower()==name.lower())
    res=run('gh','api','repos/'+name,optional=True)
    if res.returncode:
        check(b'HTTP 404' in res.stderr)
        run('gh','repo','create',name,'--private')
    verify()
    def remote(*args):
        return git('-c','credential.helper=','-c','credential.helper=!gh auth git-credential','-c','http.followRedirects=false',*args,cwd=repo)
    check(remote('ls-remote','--get-url',url).decode()==url)
    step('Validación de referencias remotas')
    refs=remote('ls-remote','--refs',url)
    if refs:
        remote('fetch','--no-tags',url,'+refs/*:refs/audit/*')
        audit(repo,[],'remote')
        check(refs==sha+b'\trefs/heads/main')
    if not head:
        git('fetch',bundle,'refs/heads/main')
        git('update-ref','refs/heads/main',sha,'0'*40)
        git('read-tree',sha)
    if not git('remote'): git('remote','add','origin',url)
    if not refs:
        if head and head!=snap('rev-parse','main'):
            snap('fetch',root,'refs/heads/main')
        step('Publicación privada sin forzar')
        verify()
        remote('push','--no-follow-tags',url,sha.decode()+':refs/heads/main')
    verify()
    check(remote('ls-remote',url,'refs/heads/main')==sha+b'\trefs/heads/main')
    report.update(private=True,commit=sha.decode(),url=url[:-4])
    print(url[:-4])

if __name__=='__main__':
    try:
        with tempfile.TemporaryDirectory(dir=out) as directory: main(Path(directory))
        report['ok']=True
        print('Verificación satisfactoria')
    except Exception as exc:
        report['error']=type(exc).__name__
        print('Operación detenida. Consulte el informe privado.')
        sys.exit(1)
    finally:
        path=out/f'github-{time.time_ns()}.json'
        path.write_text(json.dumps(report,indent=2))
        print(path.relative_to(root))

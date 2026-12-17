#!/usr/bin/env python3
"""QA Docker aislada. Ningún comando de eliminación de recursos persistentes."""
import datetime
import http.cookiejar
import shutil
from docker_diagnostics import diagnostic
import json
import os
import pathlib
import re
import secrets
import socket
import subprocess
import sys
import tarfile
import tempfile
import urllib.error
import urllib.request

root = pathlib.Path(__file__).resolve().parents[1]
os.chdir(root)
os.umask(0o077)
project = 'vtqa' + secrets.token_hex(6)
directory = root / 'backups' / project
envfile = directory / '.env'
report = {'project': project, 'date': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'passed': []}
env = {k:v for k,v in os.environ.items() if k in ('PATH','HOME','USER','LANG','XDG_RUNTIME_DIR','DOCKER_CONFIG','SSH_AUTH_SOCK')}
base = ['compose','--progress','plain','-p',project,'-f','docker-compose.yml','--env-file',str(envfile),'--profile','app','--profile','tools']
opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def check(ok):
    if not ok:
        raise ValueError('verificación fallida')


def save():
    (directory/'result.json').write_text(json.dumps(report,indent=2)+'\n')


def step(name):
    report['stage']=name
    save()
    print(name,flush=True)


def docker(*args,data=None,timeout=240):
    result=subprocess.run(['docker',*args],input=data,env=env,capture_output=True,timeout=timeout)
    if result.returncode:
        report['exitCode']=result.returncode
        report['diagnostic']=diagnostic(result.stdout+b'\n'+result.stderr)
        if report.get('activeBuild'):
            report['failedImage']=report['activeBuild']
        # No reproducir mensajes del daemon, variables, URL o credenciales.
        for needle,reason in [(b'permission denied','acceso denegado'),(b'connection refused','conexión rechazada'),
                              (b'no space left','espacio insuficiente'),(b'port is already allocated','puerto ocupado'),
                              (b'failed to resolve','resolución de imagen o red'),(b'unhealthy','servicio no saludable'),
                              (b'cannot connect','daemon inaccesible'),(b'npm error','instalación npm'),
                              (b'read-only file system','directorio de solo lectura')]:
            if needle in result.stderr.lower()+result.stdout.lower():
                report['reason']=reason
                break
        raise RuntimeError('docker')
    return result.stdout.decode().strip()


def compose(*args,**opts):
    return docker(*base,*args,**opts)


def sql(query):
    return compose('exec','-T','postgres','psql','-X','-v','ON_ERROR_STOP=1','-U','vtqa','-d','vtqa','-Atq',
                   data=(query+'\n').encode())


def get(path,expected=200):
    try:
        with opener.open('http://127.0.0.1:'+str(report['webPort'])+path,timeout=15) as r:
            check(r.status==expected)
            return r.read()
    except urllib.error.HTTPError as exc:
        check(exc.code==expected)
        return b''


def reserve_ports():
    with socket.socket() as a, socket.socket() as b:
        a.bind(('127.0.0.1',0))
        b.bind(('127.0.0.1',0))
        return a.getsockname()[1],b.getsockname()[1]


def prepare(offline):
    web,pg=(18471,15471) if offline else reserve_ports()
    report.update(webPort=web,postgresPort=pg)
    fields=dict(POSTGRES_USER='vtqa',POSTGRES_DB='vtqa',POSTGRES_PASSWORD=secrets.token_hex(32),
                JWT_ACCESS_SECRET=secrets.token_hex(48),VT_DB_CONTAINER=project+'-db',WEB_PORT=web,POSTGRES_PORT=pg)
    envfile.write_text(''.join(f'{k}={v}\n' for k,v in fields.items()))
    cfg=json.loads(compose('config','--format','json'))
    services=cfg['services']
    check(cfg['name']==project and set(services)=={'frontend','backend','migrate','postgres'})
    for service in ['backend','migrate']:
        settings=services[service]['environment']
        check(settings['DATABASE_URL']=='postgresql://vtqa:'+fields['POSTGRES_PASSWORD']+'@postgres:5432/vtqa')
        check(not services[service].get('ports') and not settings.get('DIRECT_URL'))
    check(not services['backend']['environment'].get('SMTP_PASSWORD') and not services['backend']['environment'].get('BREVO_API_KEY'))
    for service,port in [('postgres',pg),('frontend',web)]:
        p=services[service]['ports'][0]
        check(p['host_ip']=='127.0.0.1' and int(p['published'])==port)
    check(services['postgres']['container_name']==project+'-db')
    check(cfg['volumes']['viracochatyres_pgdata']['name']==project+'_viracochatyres_pgdata')
    check(cfg['networks']['default']['name']==project+'_default')
    check(all(services[s]['build']['target']==target for s,target in
              [('backend','production'),('frontend','frontend'),('migrate','backend')]))
    report['passed'].append('compose aislado')
    return cfg


def patterns():
    values=[]
    for name in [envfile,*((root/'backups').glob('vtqa*/.env')),root/'claves',root/'backend/.env',root/'backend/.runtime-jwt-secret',root/'.env',root/'CREDENCIALES_INICIALES.txt']:
        if not name.is_file():
            continue
        data=name.read_bytes()
        if name.name=='.runtime-jwt-secret':
            values.append(data.strip())
        values.extend(re.findall(rb'(?:xkeysib-|xsmtpsib-)[^\s]+',data))
        values.extend(re.findall(rb'postgres(?:ql)?://[^\s]+',data))
        values.extend(re.findall(rb'(?m)^(?:JWT_ACCESS_SECRET|BREVO_API_KEY|SMTP_PASSWORD|POSTGRES_PASSWORD|Contrase[^:]+ temporal:)\s*=?\s*([^\r\n]+)',data))
    return re.compile(b'|'.join(re.escape(v) for v in values if len(v)>=12)+
                      rb'|(?:xsmtpsib-|xkeysib-)[a-zA-Z0-9_-]{20,}|gh[pousr]_[a-zA-Z0-9]{28,}')


# SHA del objeto cuya exportación interrumpió el daemon el 17/12 a las 10:57:13.
INTERRUPTED_BLOB='66847c5804aa080d8c2d02e3013bcf8bcb97f46230dd55a666e41879537ea354'


def scan_file(file,matcher):
    tail=b''
    while chunk:=file.read(1024*1024):
        block=tail+chunk
        if matcher.search(block):
            report['finding']='coincidencia de credencial'
            raise ValueError('contenido sensible')
        tail=block[-2048:]


def scan_archive(filename,matcher,seen):
    layers=0
    report['operation']='leer manifiesto'
    with tarfile.open(filename,'r:*') as bundle:
        manifests=json.load(bundle.extractfile('manifest.json'))
        check(bool(manifests))
        for image in manifests:
            report['operation']='examinar configuración exportada'
            scan_file(bundle.extractfile(image['Config']),matcher)
            check(bool(image['Layers']))
            if 'expectedLayers' in report:
                check(len(image['Layers'])==report['expectedLayers'])
            for index,name in enumerate(image['Layers']):
                # Nunca deduplicar una ruta arbitraria de dos archivos distintos.
                digest=name.rsplit('/',1)[-1] if re.fullmatch('blobs/sha256/[a-f0-9]{64}',name) else None
                report['layerIndex']=index
                report['layerDigest']=digest
                if digest==INTERRUPTED_BLOB:
                    report['priorBlob']={'image':report.get('checkingImage'),'layerIndex':index,
                                         'bytes':bundle.getmember(name).size}
                if digest and digest in seen:
                    continue
                report['operation']='leer capa'
                report.pop('file',None)
                with tarfile.open(fileobj=bundle.extractfile(name),mode='r|*') as layer:
                    for f in layer:
                        path=pathlib.PurePosixPath(f.name)
                        # Solo registrar rutas convencionales sin secretos, nunca contenido.
                        report['file']=(str(path) if re.fullmatch(r'[A-Za-z0-9_./@+-]{1,230}',str(path))
                            and not matcher.search(f.name.encode(errors='replace')) else '[ruta protegida]')
                        if 'node_modules' not in path.parts:
                            # /var/backups es un directorio estándar de Debian. Se siguen
                            # rechazando archivos, enlaces y cualquier contenido en él.
                            system_dir=f.isdir() and str(path)=='var/backups'
                            if not system_dir and (path.name in ('.env','claves','.runtime-jwt-secret','.npmrc','.pgpass') or
                                    path.name.startswith(('.env.','CREDENCIALES_INICIALES')) or
                                    path.suffix in ('.dump','.pgdump','.backup') or 'backups' in path.parts):
                                report['finding']='ruta privada'
                                raise ValueError('ruta privada')
                        if f.isfile() and f.size:
                            scan_file(layer.extractfile(f),matcher)
                if digest:
                    seen.add(digest)
                layers+=1
                for key in ('file','layerIndex','layerDigest'):
                    report.pop(key,None)
    return layers


def export_and_scan(image_id,matcher,seen):
    # El CLI escribe un flujo binario directo a disco privado. No pasa por
    # capture_output, por el modo -o de Docker ni por tmpfs.
    report['operation']='docker image save'
    save()
    with tempfile.TemporaryDirectory(prefix='scan-',dir=directory) as temp:
        filename=pathlib.Path(temp)/'image.tar'
        with filename.open('xb') as out:
            proc=subprocess.run(['docker','image','save',image_id],env=env,stdout=out,
                                stderr=subprocess.PIPE,timeout=900)
            report['exportBytes']=out.tell()
            if proc.returncode:
                report['exitCode']=proc.returncode
                report['diagnostic']=diagnostic(proc.stderr)
                report['exportErrors']=sorted(set(re.findall(
                    r'closed pipe|broken pipe|unexpected eof|context canceled|short write|not found|'
                    r'no space left on device|disk quota exceeded|invalid argument|input/output error|'
                    r'permission denied|failed to export|file too large|connection reset by peer|'
                    r'failed to read|failed to write|content digest|failed to get reader',
                    proc.stderr.decode(errors='replace').lower())))
                raise RuntimeError('exportación incompleta')
            os.fsync(out.fileno())
        check(filename.stat().st_size>0)
        return scan_archive(filename,matcher,seen)


def inspect_images(images):
    matcher=patterns()
    seen=set()
    report['scannedLayers']=0
    report['scans']={}
    report['space']={'tmpFree':shutil.disk_usage('/tmp').free,'privateFree':shutil.disk_usage(directory).free}
    for image in images:
        report['checkingImage']=image
        report['operation']='docker image inspect'
        save()
        info=json.loads(docker('image','inspect',image))[0]
        meta=info['Config']
        report['expectedLayers']=len(info['RootFS']['Layers'])
        check(report['expectedLayers']>0)
        if 'reuseIDs' in report:
            check(report['reuseIDs'][image]==info['Id'])
        check(meta['User'] not in ('','root','0'))
        check(not any(v.split('=')[0] in ('DATABASE_URL','DIRECT_URL','POSTGRES_PASSWORD','BREVO_API_KEY',
                  'JWT_ACCESS_SECRET','SMTP_PASSWORD') for v in meta['Env']))
        report['operation']='docker history'
        check(not matcher.search(docker('history','--no-trunc','--format','{{.CreatedBy}}',info['Id']).encode()))
        print('Inspeccionando',image,flush=True)
        count=export_and_scan(info['Id'],matcher,seen)
        report['scannedLayers']+=count
        report['scans'][image]={'id':info['Id'],'bytes':report.pop('exportBytes'),'newLayers':count,'layers':report.pop('expectedLayers')}
        save()
    check(report['scannedLayers']>0)
    for key in ('checkingImage','layerIndex','layerDigest','file','operation'):
        report.pop(key,None)
    report['passed'].append('metadatos, historial y capas de tres imágenes')


def reuse_images(source):
    check(re.fullmatch(r'vtqa[0-9a-f]{12}',source))
    folder=root/'backups'/source
    check(not folder.is_symlink())
    prior=json.loads((folder/'result.json').read_text())
    check(prior['project']==source and prior['backendVerified'] and set(prior['built'])=={'backend','frontend','migrate'})
    report['reuse']=source
    images={s:source+'-'+s for s in ('backend','migrate','frontend')}
    services={}
    report['reuseIDs']={}
    for service,image in images.items():
        report['checkingImage']=image
        info=json.loads(docker('image','inspect',image))[0]
        labels=info['Config']['Labels'] or {}
        check(labels.get('com.docker.compose.project')==source and labels.get('com.docker.compose.service')==service)
        report['reuseIDs'][image]=info['Id']
        services[service]={'image':image,'pull_policy':'never'}
    del report['checkingImage']
    # Reutilizar etiquetas solo en otro proyecto, sin heredar puertos, red,
    # variables ni volúmenes del anterior. Se prohíbe construir o descargar.
    override=directory/'reuse.yml'
    override.write_text('services:\n'+''.join(
        f'  {s}:\n    image: {v["image"]}\n    pull_policy: never\n    build: !reset null\n'
        for s,v in services.items()))
    base[base.index('--env-file'):base.index('--env-file')]=['-f',str(override)]
    resolved=json.loads(compose('config','--format','json'))
    check(resolved['name']==project)
    for s,image in images.items():
        svc=resolved['services'][s]
        check(svc['image'].split(':')[0]==image and not svc.get('build') and svc['pull_policy']=='never')
    return images


def authenticated_session():
    # Identidad desechable y contraseña aleatoria solo en memoria para la base de QA.
    jar=http.cookiejar.CookieJar()
    client=urllib.request.build_opener(urllib.request.ProxyHandler({}),urllib.request.HTTPCookieProcessor(jar))
    url='http://127.0.0.1:'+str(report['webPort'])+'/api/auth/'
    def request(route,payload=None,status=200,csrf=None):
        headers={'Content-Type':'application/json','Origin':'http://localhost:'+str(report['webPort'])}
        if csrf:
            headers['X-CSRF-Token']=csrf
        req=urllib.request.Request(url+route,data=None if payload is None else json.dumps(payload).encode(),headers=headers)
        try:
            with client.open(req,timeout=20) as r:
                check(r.status==status)
                return json.load(r)
        except urllib.error.HTTPError as exc:
            report['authStatus']=exc.code
            check(exc.code==status)
            report.pop('authStatus',None)
    registered=request('register',{'email':project+'@example.org','fullName':'Cliente Temporal',
                       'phone':'76543210','password':secrets.token_hex(24)+'Ab7!'},201)
    check(registered['user']['roles']==['CLIENTE'])
    check(request('me')['user']['id']==registered['user']['id'])
    request('refresh',{},403)
    refreshed=request('refresh',{},csrf=registered['csrfToken'])
    check(refreshed['user']['id']==registered['user']['id'])
    request('logout',{},csrf=refreshed['csrfToken'])
    request('me',status=401)
    report['passed'].append('sesión CLIENTE, cookies, CSRF, refresh y logout')


def healthy():
    for service in ['frontend','backend','postgres']:
        cid=compose('ps','-q',service)
        info=json.loads(docker('inspect',cid))[0]
        check(info['State']['Health']['Status']=='healthy')
        check(info['Config']['Labels']['com.docker.compose.project']==project)
        check(set(info['NetworkSettings']['Networks'])=={project+'_default'})
        if service=='postgres':
            check(any(m.get('Name')==project+'_viracochatyres_pgdata' and m['Destination']=='/var/lib/postgresql/data'
                      for m in info['Mounts']))
        if service!='postgres':
            check(info['Image']==report['scans'][report['serviceImages'][service]]['id'])
        if service=='backend':
            check(not info['HostConfig']['PortBindings'])
    check(json.loads(get('/api/health'))['ok'] and json.loads(get('/api/health/ready'))['ok'])


def build_image(service):
    report['activeBuild']=service
    print('Construyendo',service,flush=True)
    save()
    compose('build',service,timeout=2400)
    report['built'].append(service)
    del report['activeBuild']


def backend_probe(image,build=True):
    step('Backend de producción sin red ni base de datos')
    if build:
        build_image('backend')
    step('Verificación aislada del backend construido')
    info=json.loads(docker('image','inspect',image))[0]
    check(info['Config']['User']=='node')
    output=docker('run','--rm','--network','none','--read-only','--cap-drop','ALL',
                  '--security-opt','no-new-privileges','--entrypoint','node',
                  info['Id'],'scripts/check-runtime.cjs')
    markers=diagnostic(output.encode()).get('checks',[])
    report['runtimeChecks']=markers
    check(markers==['VT_CHECK_'+part+'_OK' for part in
                    ('DIST','JWT','ARGON2','PRISMA','CLIENT','APP','RUNTIME')])
    report['backendVerified']=True
    report['passed'].append('imagen backend con Prisma Client, Argon2 y Nest')
    save()
    print('Backend verificado sin red.',flush=True)


def run(offline,backend_only=False,reuse=None):
    directory.mkdir(mode=0o700,parents=True,exist_ok=False)
    step('Configuración de Compose')
    report['backendOnly']=backend_only
    cfg=prepare(offline or backend_only)
    if offline:
        report['configOnly']=True
        return
    step('Acceso al daemon Docker local')
    context=docker('context','show')
    check(docker('context','inspect',context,'--format','{{.Endpoints.docker.Host}}').startswith('unix://'))
    report['engine']=docker('info','--format','{{.ServerVersion}}')
    for resource in [('ps','-a'),('volume','ls'),('network','ls')]:
        check(not docker(*resource,'-q','--filter','label=com.docker.compose.project='+project))
    check(project+'_viracochatyres_pgdata' not in docker('volume','ls','--format','{{.Name}}').splitlines())
    images={s:cfg['services'][s].get('image') or project+'-'+s for s in ('backend','migrate','frontend')}
    report['built']=[]
    if reuse:
        step('Validar imágenes existentes y aislar el nuevo proyecto')
        images=reuse_images(reuse)
    else:
        backend_probe(images['backend'])
        if backend_only:
            report['ok']=True
            return
        step('Construcción del migrador y frontend')
        for service in ('migrate','frontend'):
            build_image(service)
        report['passed'].append('construcción')
    report['serviceImages']=images
    step('Inspección de imágenes sin imprimir secretos')
    inspect_images(list(images.values()))
    for image in images.values():
        check(docker('image','inspect','--format','{{.Id}}',image)==report['scans'][image]['id'])
    if reuse:
        backend_probe(images['backend'],build=False)
    step('PostgreSQL 16 y migraciones solo en la base vacía de QA')
    compose('up','-d','--wait','--wait-timeout','150','postgres',timeout=600)
    check(sql("SELECT current_database()='vtqa' AND current_user='vtqa' AND current_setting('server_version_num')::int/10000=16 AND NOT EXISTS(SELECT FROM pg_tables WHERE schemaname='public');")=='t')
    compose('run','--rm','-T','--no-deps','migrate')
    check(sql('SELECT count(*) FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL;')=='4')
    report['passed'].append('cuatro migraciones locales')
    step('Red, volumen, salud, Nginx, React, autorización y API')
    compose('up','-d','--wait','--wait-timeout','180','backend','frontend',timeout=300)
    healthy()
    check(sql('SELECT count(*) FROM "Role";')=='9')
    check(sql('SELECT count(*) FROM "Permission";')=='36')
    index=get('/')
    check(b'id="root"' in index and get('/recuperar')==index and get('/admin')==index)
    script=re.search(rb'src="(/assets/[^"]+\.js)"',index)
    check(script and b'/api' in get(script[1].decode()))
    get('/api/auth/me',401)
    check(json.loads(get('/api/auth/captcha'))['image'].startswith('data:image/'))
    check(json.loads(get('/api/public/catalog'))==[])
    report['passed'].append('frontend, API, RBAC, CAPTCHA y red')
    step('Autenticación en QA con una cuenta temporal')
    authenticated_session()
    step('Persistencia del catálogo y fotografía tras reinicio de los tres servicios')
    photo='data:image/jpeg;base64,'+__import__('base64').b64encode((root/'frontend/public/logo/viracocha-logo.jpg').read_bytes()).decode()
    sql(f"""BEGIN;
    INSERT INTO "Category"(id,name) VALUES ('qa','Prueba');
    INSERT INTO "Brand"(id,name) VALUES ('qa','Prueba');
    INSERT INTO "Product"(id,code,name,"categoryId","brandId",price,photos,"updatedAt")
      VALUES ('qa','{project}','Persistencia QA','qa','qa',100,ARRAY['{photo}'],now());
    COMMIT;""")
    def catalog():
        items=json.loads(get('/api/public/catalog'))
        check(len(items)==1 and items[0]['code']==project and items[0]['photos']==[photo] and 'cost' not in items[0])
    catalog()
    compose('stop','frontend','backend','postgres')
    compose('up','-d','--wait','--wait-timeout','180','postgres','backend','frontend',timeout=300)
    healthy()
    catalog()
    report['passed'].append('persistencia del producto y foto por API')
    step('Puerto dinámico de la imagen de Render en la red de QA')
    probe="""const {spawn}=require('node:child_process');
    const child=spawn(process.execPath,['dist/main.js'],{stdio:'ignore'});
    (async()=>{try{for(let i=0;i<60;i++){
      await new Promise(r=>setTimeout(r,1000));
      if(child.exitCode!==null)throw Error();
      const res=await fetch('http://127.0.0.1:10000/api/health/ready').catch(()=>null);
      if(res?.ok && (await res.json()).ok)return;
    }throw Error()}finally{child.kill()}})().catch(()=>{process.exitCode=1});"""
    compose('run','--rm','-T','--no-deps','-e','PORT=10000','backend','node','-e',probe)
    report['passed'].append('PORT dinámico 10000')
    step('Detención de los servicios propios sin retirar el volumen')
    compose('stop','frontend','backend','postgres')
    report['ok']=True


if __name__=='__main__':
    try:
        reuse=sys.argv[2] if len(sys.argv)==3 and sys.argv[1]=='--reuse-images' else None
        check((reuse and re.fullmatch(r'vtqa[0-9a-f]{12}',reuse)) or
              sys.argv[1:] in ([],['--config-only'],['--backend-only'],['--backend-first']))
        run('--config-only' in sys.argv,'--backend-only' in sys.argv,reuse)
        print('Comprobación finalizada.')
    except (Exception,KeyboardInterrupt) as exc:
        report['ok']=False
        report['failure']=type(exc).__name__
        if isinstance(exc,OSError):
            report['errno']=exc.errno
        trace=exc.__traceback__
        while trace.tb_next and trace.tb_next.tb_frame.f_code.co_filename==__file__:
            trace=trace.tb_next
        report['line']=trace.tb_lineno
        if report.get('failedImage'):
            print('Imagen afectada:',report['failedImage'])
        print('Prueba detenida en',report.get('stage'),report.get('reason','Revise el informe privado.'))
        sys.exit(1)
    finally:
        if directory.exists():
            save()
            print('Informe privado:',(directory/'result.json').relative_to(root))

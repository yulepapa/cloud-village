"""CloudVillage 2 build entry point. All outputs are unsigned and local."""
import argparse
import base64
import collections
import hashlib
import json
import os
import re
from pathlib import Path
from shutil import which
import subprocess
import sys
import tempfile
import zipfile
WEB=Path(__file__).resolve().parents[1]/"docs"/"play"
ROOT=WEB.parent.parent
BUILD=ROOT/'build'
VERSION='2.0.1'

def run(*args):
    subprocess.run(list(map(str,args)),check=True,cwd=ROOT)

def playable():
    files=[WEB/'index.html']
    files += [WEB/(k+'.js') for k in "cast catalog storypen volume buttons core pager ink outline pen regions seams library paints brush gaps paint trace family review start".split()]
    files += [WEB/(k+'.css') for k in "base book studio atelier festival review".split()]
    for group,pattern in [('cast','*.webp'),('stories','*.png'),('stories','*thumb.webp'),('audio','*.mp3'),('voice','*.mp3'),
                          ('media','*.svg'),('media','*.ttf'),('media','*.txt'),('media','*.webp'),
]:
        files.extend(sorted((WEB/group).glob(pattern)))
    for p in files:
        assert p.is_file() and not p.is_symlink() and p.resolve().is_relative_to(WEB)
    return files

def check():
    from story_catalog import catalog
    catalog(True)
    files=playable()
    assert len(list((WEB/'cast').glob('*.webp')))==12
    assert len(list((WEB/'audio').glob('*.mp3')))==5
    for file in files:
        if file.suffix=='.js':
            run('node','--check',file)
    for file in ('index.html','en/index.html','site.js','site.css'):
        assert (WEB.parent/file).is_file(), file
    run('node','--check',WEB.parent/'site.js')
    print('Checked runtime, story catalog, characters and both site languages.')

def build(native):
    BUILD.mkdir(exist_ok=True)
    from story_catalog import catalog
    catalog()
    files=playable()
    output=BUILD/('CloudVillage-'+VERSION+'-offline.zip')
    with zipfile.ZipFile(output,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as archive:
        # Canvas readback and fetch() on file:// need origin-clean data URLs.
        resources={}
        for source in files:
            name=source.relative_to(WEB).as_posix()
            if name=='index.html':
                archive.writestr(name,source.read_text().replace('<script src="volume.js">','<script src="offline.js"></script><script src="volume.js">'))
            elif name.endswith('.png') or name.endswith('/model.webp') or name.startswith(('voice/','audio/')):
                mime='image/png' if name.endswith('.png') else 'image/webp' if name.endswith('.webp') else 'audio/mpeg'
                resources[name]='data:'+mime+';base64,'+base64.b64encode(source.read_bytes()).decode('ascii')
            else:
                archive.write(source,name)
        archive.writestr('offline.js','window.localMedia='+json.dumps(resources,separators=(',',':'))+';\nfor(const v of illustrations)v.im=window.localMedia[v.im];')
        for f in ['MEDIA.md','MEDIA.en.md','LICENSE']:
            if (ROOT/f).exists():archive.write(ROOT/f,f)
    report(output)
    if native:android(files)

def report(file):
    print(file.name,file.stat().st_size,hashlib.sha256(file.read_bytes()).hexdigest())

def android(files):
    sdk=Path(os.environ.get('ANDROID_HOME',str(Path.home()/'Library/Android/sdk')))
    tools=sdk/'build-tools/36.0.0'
    jar=sdk/'platforms/android-36/android.jar'
    assert jar.is_file(), 'Set ANDROID_HOME and install platform 36 and build tools 36.0.0'
    src=ROOT/'android'
    with tempfile.TemporaryDirectory(dir=BUILD) as tmp:
        tmp=Path(tmp)
        res=tmp/'resources.zip'
        base=tmp/'base.apk'
        classes=tmp/'classes'
        classes.mkdir()
        run(tools/'aapt2','compile','--dir',src/'res','-o',res)
        run(tools/'aapt2','link','-I',jar,'-o',base,'--manifest',src/'AndroidManifest.xml',res)
        # Limit local TTS requests to the words actually shipped with this edition.
        words=list(json.loads((WEB/'routes.json').read_text()))
        if not words or any(not re.fullmatch('[가-힣]{1,16}',w) for w in words):
            raise ValueError('Expected short Korean words in the handwriting guide')
        speech=tmp/'BookWords.java'
        speech.write_text('package io.github.yulepapa.cloudvillage2;\n'
                          'final class BookWords { static boolean has(String word) { return word!=null && ('
                          +'||'.join('word.equals('+json.dumps(w,ensure_ascii=False)+')' for w in words)
                          +'); } }\n')
        run('javac','--release','11','-encoding','UTF-8','-classpath',jar,'-d',classes,speech,*sorted((src/'src').rglob('*.java')))
        run(tools/'d8','--release','--min-api','26','--lib',jar,'--output',tmp,*sorted(classes.rglob('*.class')))
        with zipfile.ZipFile(base,'a',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as archive:
            archive.write(tmp/'classes.dex','classes.dex')
            for f in files:
                kind=zipfile.ZIP_STORED if f.suffix in ('.mp3','.webp') else zipfile.ZIP_DEFLATED
                archive.write(f,'assets/'+str(f.relative_to(WEB)),compress_type=kind)
        out=BUILD/('CloudVillage-'+VERSION+'-unsigned.apk')
        run(tools/'zipalign','-f','4',base,out)
        run(tools/'zipalign','-c','4',out)
        info=subprocess.check_output([tools/'aapt','dump','badging',out],text=True)
        assert "package: name='io.github.yulepapa.cloudvillage2'" in info and "versionName='"+VERSION+"'" in info
        assert 'uses-permission:' not in info
        with zipfile.ZipFile(out) as apk:
            assert apk.testzip() is None
            assert all(apk.read('assets/'+str(f.relative_to(WEB)))==f.read_bytes() for f in files)
        report(out)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('action',choices=['check','build','preview','edition'])
    parser.add_argument('--native',action='store_true')
    parser.add_argument('--port',type=int,default=8080)
    args=parser.parse_args()
    if args.action=='preview':
        # Only the study app on loopback. Never expose original boards, other
        # workspaces, signing material, archives or directory listings.
        from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
        from urllib.parse import urlsplit
        import functools
        paths={'/'+f.relative_to(WEB).as_posix() for f in playable()}
        class ReviewHandler(SimpleHTTPRequestHandler):
            def send_head(self):
                if self.headers.get('Host') not in ('127.0.0.1:'+str(args.port),'localhost:'+str(args.port)):
                    self.send_error(403)
                    return None
                resource=urlsplit(self.path).path
                if resource=='/':resource='/index.html'
                if resource not in paths:
                    self.send_error(404)
                    return None
                self.path=resource
                return super().send_head()
            def end_headers(self):
                self.send_header("Cache-Control","no-store")
                self.send_header("X-Content-Type-Options","nosniff")
                self.send_header("X-Frame-Options","DENY")
                super().end_headers()
        with ThreadingHTTPServer(('127.0.0.1',args.port),functools.partial(ReviewHandler,directory=WEB)) as server:
            print('http://127.0.0.1:%d/'%server.server_port,flush=True)
            try:server.serve_forever()
            except KeyboardInterrupt:pass
    elif args.action=='edition':
        # Regenerate from one catalog before validating the book and both sites.
        from story_catalog import catalog
        catalog()
        run(sys.executable,'tools/paper.py')
        run(sys.executable,'tests/print_book.py')
        run(sys.executable,'tools/site.py')
        check()
    elif args.action=='check':check()
    else:build(args.native)

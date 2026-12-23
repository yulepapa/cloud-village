"""Create the locally playable, self-contained preview. No remote resources."""
from pathlib import Path
import mimetypes,base64,zipfile,hashlib,json,re,html
root=Path(__file__).resolve().parents[1]
dest=root/'output'
dest.mkdir(exist_ok=True)
bundle=root/'build/CloudVillage-2.0.0-offline.zip'
f=dest/'CloudVillage-v2-Story32.html'
with zipfile.ZipFile(bundle) as z:
    def read(name):return z.read(name).decode('utf-8').replace('\r\n','\n')
    def b64(raw):return base64.b64encode(raw).decode('ascii')
    def url(name):
        mime={'.ttf':'font/ttf','.svg':'image/svg+xml','.txt':'text/plain','.webp':'image/webp'}.get(Path(name).suffix)
        assert mime
        return 'data:'+mime+';base64,'+b64(z.read(name))
    index=read('index.html')
    index=re.sub(r'<link rel="preload"[^>]*>','',index)
    index=index.replace('media/flower.svg',url('media/flower.svg'))
    sheet_count=sum(n.startswith('stories/') and n.endswith('-thumb.webp') for n in z.namelist())
    index=index.replace('구름마을 2 · 십이지 색칠놀이',f'구름마을 2 · {sheet_count}장 색칠하기')
    index=index.replace("font-src 'self'","font-src data:")
    def inline_css(m):
        style=read(m[1])
        css=re.sub(r"""url\(['"]?(media/[-A-Za-z0-9.]+)['"]?\)""",lambda x:'url("'+url(x[1])+'")',style)
        return '<style>'+css+'</style>\n'
    index=re.sub(r'<link rel="stylesheet" href="([^"]+)">',inline_css,index)
    hashes=[]
    def script(m):
        name=m[1]
        code=read(name)
        if name=='offline.js':
            data={n:url(n) for n in z.namelist() if n.startswith('cast/') or n.endswith('-thumb.webp')}
            code+='\nObject.assign(window.localMedia,'+json.dumps(data,separators=(',',':'))+');\nfor(const v of illustrations)v.thumb=window.localMedia[v.thumb];'
        if name=='core.js':
            code=code.replace("url(cast/'+FRIENDS[k].id+'.webp)","url('+window.localMedia['cast/'+FRIENDS[k].id+'.webp']+')")
            code=code.replace('media/flower.svg',url('media/flower.svg'))
        if name=='family.js':
            code=code.replace("fetch('media/OFL.txt')","fetch('"+url('media/OFL.txt')+"')")
        assert '</script' not in code.lower(),name
        hashes.append("'sha256-"+b64(hashlib.sha256(code.encode()).digest())+"'")
        return '<script>'+code+'</script>\n'
    index=re.sub(r'<script src="([^"]+)"></script>',script,index)
    index=index.replace("script-src 'self'","script-src "+' '.join(hashes))
    assert 'script src=' not in index and 'stylesheet" href' not in index
    notes='\n\n'.join(read(n) for n in ('LICENSE','MEDIA.md','MEDIA.en.md','media/OFL.txt'))
    index=index.replace('</body>','<template id="credits"><pre>'+html.escape(notes)+'</pre></template></body>')
    f.write_text(index)
    print(f.name,f.stat().st_size,hashlib.sha256(f.read_bytes()).hexdigest(),len(hashes),'scripts')

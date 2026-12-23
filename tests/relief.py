from pathlib import Path
from harness import start, sync_playwright
folder=Path(__file__).parent
with sync_playwright() as w:
    b,p,errors=start(w)
    p.evaluate("window.checkBorders=("+ (folder/'linked_audit.js').read_text()+");true")
    p.evaluate("window.audit=("+ (folder/'pixels.js').read_text()+");true")
    ids=p.evaluate('items.map(v=>v.i)')
    assert len(ids)>=32 and ids==list(range(258,258+len(ids)))
    result=[p.evaluate("n=>audit(n)",i) for i in ids]
    assert not errors,errors[:3]
    print('PASS',len(ids),'sheets',{k:sum(row[k] for row in result) for k in result[0]})
    b.close()

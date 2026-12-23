"""Exercise completion thresholds and protected ink on all current and future sheets."""
from pathlib import Path
from harness import start, sync_playwright


with sync_playwright() as pw:
    browser, page, errors = start(pw)
    page.evaluate("data.sound=false;stopMusic();current=data.list[1]")
    script = Path(__file__).with_suffix(".js").read_text()
    page.evaluate("window.checkCompletion=(" + script + ");true")
    ids = page.evaluate("items.map(v=>v.i)")
    results = [page.evaluate("n=>checkCompletion(n)", n) for n in ids]
    assert ids and len(ids) == len(set(ids))
    assert not errors, errors[:4]
    print("PASS", len(ids), "pictures", {k: sum(row[k] for row in results) for k in results[0]})
    browser.close()

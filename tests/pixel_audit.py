"""Check every required subpixel on every registered picture, including new IDs."""
from pathlib import Path

from harness import start, sync_playwright


def audit():
    script = Path(__file__).with_suffix(".js").read_text()
    with sync_playwright() as pw:
        browser, page, errors = start(pw)
        page.evaluate("data.sound=false;stopMusic();current=data.list[1]")
        page.evaluate("window.checkPixels=(" + script + ");true")
        ids = page.evaluate("items.map(v=>v.i)")
        results = [page.evaluate("n=>checkPixels(n)", n) for n in ids]
        browser.close()
    assert not errors, errors[:5]
    assert ids and len(set(ids)) == len(ids)
    bad = [r for r in results if r["errors"]]
    assert not bad, (len(bad), bad[:4])
    print("PASS", len(ids), "pictures,", sum(r["areas"] for r in results),
          "areas,", sum(r["samples"] for r in results), "required subpixels per pass")


if __name__ == "__main__":
    audit()

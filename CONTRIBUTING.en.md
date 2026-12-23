# Contributing to Cloud Village

[한국어](CONTRIBUTING.md) · [Project overview](README.en.md)

If a color spills or a stroke gets stuck, [open an issue](https://github.com/yulepapa/cloud-village/issues) with the picture title, device, browser, steps and expected result. Reproduce with an empty profile. Report security issues [privately](SECURITY.en.md).

## How a picture works

1. `tools/story_catalog.py` joins artwork, outlines, color regions and words. `tools/story_pen.py` fits straight lines, ellipses and smooth curves. `tools/story_coverage.py` maps coordinates near the adjusted borders.
2. `docs/play/paint.js` and `brush.js` process input. The brush renders at a higher resolution while keeping region IDs and the 384 × 384 save grid stable. Eyes stay outside the required painting area.
3. `docs/play/volume.js` applies the lighting in the reference to the chosen colors. Areas matching the reference retain the original pixels. The result is a two-dimensional image.

Preserve existing picture IDs and save formats. `docs/play/catalog.js` is generated. Check the source hash before reusing individual path adjustments. Review the [media terms](MEDIA.en.md) before adapting the project for another service.

## Development

For a quick preview see [Run locally](README.en.md#run-locally). The full checks ran with Python 3.13 and Node.js 22.

```sh
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r requirements-dev.txt
python3 -m playwright install chromium
python3 tools/project.py check
python3 tools/project.py build
python3 tools/standalone.py
python3 tests/flow.py
python3 tests/play_all.py
```

Find the offline ZIP in `build/` and the single-file HTML in `output/`. The full playthrough clicks every region and checks completed pictures after reloading. Tests use disposable profiles.

| What changed | Additional checks |
| --- | --- |
| Outlines and color | `tests/line_quality.py`, `tests/line_pigment.py`, `tests/pixel_audit.py` |
| Strawberry demo | Run `tests/berry.py` to check brush boundaries, expression and saving. Add `--export` to refresh the in-progress screenshot and the five flat previews. |
| Pen and progress | `tests/controls.py`, `tests/completion_audit.py`, `tests/finish.py` |
| Eyes and registration | `tests/eye_touch.py`, `tests/new_eyes.py` |
| Writing and completion | `tests/handwriting.py`, `tests/relief.py`, `tests/story_flow.py` |

Run each script with `python3`. Distinguish browser simulations from tests on physical devices.

With a trusted copy of the v2.0.0 `docs/play` folder, run `python3 tests/flow.py --upgrade-from <previous_folder>` and `python3 tests/upgrade_art.py <previous_folder>`. Both use disposable profiles and temporary copies. Old finishes keep their original rendering. New finishes carry a `fixedDetails` flag to protect facial features and decorations. Drafts retain the stored pigments, while the progress meter excludes newly protected areas.

- **Website**. Edit the bilingual copy in `tools/site.py` and picture titles in `docs/assets/titles.json`. Run `python3 tools/site.py` and review both `docs/index.html` and `docs/en/index.html`. The site is served from `docs/`.
- Run `python3 tools/project.py edition` to regenerate the catalog, vector PDF and both language pages. It checks the PDF with `tests/print_book.py` and needs no running server.
- **Android**. Install JDK 17, Android SDK platform 36 and build tools 36.0.0. Set `ANDROID_HOME`, put the JDK bin directory on PATH and run `python3 tools/project.py build --native`. Keep the unsigned APK and all signing material out of Git.

In your change description include the reason for the change, test results and any untested platforms. For translations, check for layout problems at narrow widths.

## Add a picture

1. Append the next entry to `source/additions.json`. The first could be `{"number":33,"mode":1,"actor":1,"category":"숲속","title":"달팽이와 산책","titleEn":"Snail on a walk"}`. Actor numbers start at 1. Choose an existing category in that book. For the first book (`mode: 0`), also add the strokes for the Korean title to `docs/play/routes.json`.
2. Place `33.png` (672 × 672), `33-thumb.webp` (224 × 224) and matching `33.json` in `docs/play/stories/`. Follow a scene from the same book for colors, centers, the 384 and 1152 region maps and `shape` paths with eye and mouth guides. This is a build step. The app has no photo importer.
3. Run `python3 tools/project.py edition`. It uses the guides to refine the eyes, expression, curves and paint boundaries for the screen and print. If registration stops at an ambiguous mouth, check the artwork and guides. Record custom expressions and props in `source/finishes.json` with the reference SHA-256, actor and title. Use closed paths in `trim`. Each `insets` pair links a zero-based path index to a list of existing region IDs. Put inner contours after outer ones.
4. Rebuild the test files with `python3 tools/project.py build` and `python3 tools/standalone.py`. Run `python3 tests/new_eyes.py` and `python3 tests/play_all.py`. Zoom in on the original, blank sheet, alternative colors, finished picture and PDF. Check expressions and overlapping props. When pages 4 or 19 change, refresh the previews with Poppler.

```sh
for n in 4 19; do
  pdftoppm -f "$n" -l "$n" -scale-to 740 -png -singlefile docs/assets/cloud-village.pdf "docs/assets/paper-$n"
done
```

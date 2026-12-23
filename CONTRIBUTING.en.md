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
| Pen and progress | `tests/controls.py`, `tests/completion_audit.py`, `tests/finish.py` |
| Eyes and registration | `tests/eye_touch.py`, `tests/new_eyes.py` |
| Writing and completion | `tests/handwriting.py`, `tests/relief.py`, `tests/story_flow.py` |

Run each script with `python3`. Distinguish browser simulations from tests on physical devices.

- **Website**. Edit the bilingual copy in `tools/site.py` and picture titles in `docs/assets/titles.json`. Run `python3 tools/site.py` and review both `docs/index.html` and `docs/en/index.html`. The site is served from `docs/`.
- **Printable book**. Run `python3 tools/project.py preview` in one terminal, then `python3 tools/paper.py` in another.
- **Android**. Install JDK 17, Android SDK platform 36 and build tools 36.0.0. Set `ANDROID_HOME`, put the JDK bin directory on PATH and run `python3 tools/project.py build --native`. Keep the unsigned APK and all signing material out of Git.

In your change description include the reason for the change, test results and any untested platforms. For translations, check for layout problems at narrow widths.

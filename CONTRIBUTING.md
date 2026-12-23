# 구름마을에 기여하기

[English](CONTRIBUTING.en.md) · [프로젝트 소개](README.md)

그림을 칠하다 선 밖으로 색이 보이거나 한글 따라쓰기가 멈췄나요? 도안 이름, 기기와 브라우저, 누른 순서, 기대한 결과를 [이슈](https://github.com/yulepapa/cloud-village/issues)에 적어 주세요. 빈 프로필로 재현한 자료만 올려 주세요. 보안 문제는 [비공개로 제보](SECURITY.md)해 주세요.

## 작동 원리

1. `tools/story_catalog.py`가 원화, 선, 색칠 구역과 낱말을 연결합니다. `tools/story_pen.py`는 직선과 타원에 가까운 부분을 찾고 곡선의 접선 방향을 맞춥니다. `tools/story_coverage.py`는 바뀐 선 주변의 좌표만 연결합니다.
2. `docs/play/paint.js`와 `brush.js`가 입력을 처리합니다. 표시용 붓질은 더 촘촘하게 그리되 384 × 384 저장 좌표와 구역 번호는 유지합니다. 눈은 칠해야 하는 칸에서 제외합니다.
3. `docs/play/volume.js`가 완성할 때 고른 물감에 원화의 명암을 반영합니다. 예시 색과 같으면 원화의 해당 부분을 사용합니다. 완성 그림은 2차원 이미지입니다.

기존 도안 번호와 저장 형식을 유지해 주세요. `docs/play/catalog.js`는 생성 파일입니다. 기존 장면을 다시 등록할 때는 소스와 개별 보정 경로의 해시를 먼저 확인하세요. 다른 서비스에 쓰려면 [콘텐츠 조건](MEDIA.md)을 확인하세요.

## 개발 환경

미리보기는 [처음 실행하기](README.md#직접-실행하고-고치기)를 참고하세요. 전체 검사는 Python 3.13과 Node.js 22에서 실행했습니다. 터미널에서 아래 순서로 진행하세요.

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

`build/`에 오프라인 ZIP, `output/`에 단일 HTML이 만들어집니다. `tests/play_all.py`는 모든 도안을 눌러 완성하고 저장 후 다시 엽니다. 테스트에는 일회용 프로필을 씁니다.

| 바꾼 부분 | 추가 검사 |
| --- | --- |
| 선과 물감 | `tests/line_quality.py`, `tests/line_pigment.py`, `tests/pixel_audit.py` |
| 펜과 진행률 | `tests/controls.py`, `tests/completion_audit.py`, `tests/finish.py` |
| 눈동자와 등록 | `tests/eye_touch.py`, `tests/new_eyes.py` |
| 따라쓰기와 완성 | `tests/handwriting.py`, `tests/relief.py`, `tests/story_flow.py` |

스크립트는 각각 `python3`로 실행하세요. 브라우저 모의 입력과 실제 기기 측정을 구별해 주세요.

- **소개 페이지** 문구는 `tools/site.py`, 도안 영어 제목은 `docs/assets/titles.json`에 있습니다. `python3 tools/site.py` 실행 후 `docs/index.html`과 `docs/en/index.html`을 함께 확인하세요. 사이트는 `docs/`에서 배포합니다.
- **인쇄본**은 한 터미널에서 `python3 tools/project.py preview`를 띄우고 다른 터미널에서 `python3 tools/paper.py`로 만듭니다.
- **Android**는 JDK 17과 Android SDK 플랫폼 36, 빌드 도구 36.0.0이 필요합니다. `ANDROID_HOME`을 지정하고 JDK의 bin 경로를 PATH에 추가한 뒤 `python3 tools/project.py build --native`를 실행합니다. 결과는 서명 전 APK입니다. 서명 키와 설치본은 저장소에 넣지 마세요.

기여할 때는 수정 이유, 테스트 결과, 직접 확인하지 못한 환경을 간단히 기록해 주세요. 번역은 문장 길이가 달라져도 화면을 벗어나지 않는지 확인해 주세요.

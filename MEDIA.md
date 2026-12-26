# 구름마을 그림과 소리 이용 안내

[English](MEDIA.en.md) · [처음으로](README.md)

이 저장소에 공개된 이전 버전 코드에는 [MIT 라이선스](LICENSE)가 적용됩니다. v2.0.32 앱 개발 소스는 비공개입니다.

v2.0.32 한글 쓰기에는 네이버의 [나눔스퀘어라운드 ExtraBold](https://hangeul.naver.com/fonts/search?f=nanum)를 사용했습니다. © 2017 NAVER Corporation. 디자인은 산돌커뮤니케이션에서 맡았습니다. [네이버 나눔글꼴 라이선스](https://help.naver.com/service/11029/contents/18088?lang=ko&osType=PC)를 따릅니다.

## 가족과 함께 쓰는 방법

집에서 그림책을 내려받아 가족과 함께 색칠해 보세요. 친구에게도 [구름마을 소개 페이지](https://yulepapa.github.io/cloud-village/)를 편하게 보내 주세요.

## 코드를 이용하는 분께

직접 만든 앱에는 직접 제작했거나 이용 허락을 받은 콘텐츠를 사용해 주세요. [GitHub 이용약관에 따른 저장소 열람과 포크](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service#5-license-grant-to-other-users) 및 법령이 허용하는 이용은 그대로 적용됩니다.

| 콘텐츠 | 저장 위치 |
| --- | --- |
| 캐릭터와 이름, 설정, 제목 | `docs/play/cast/`, `docs/play/cast.js`, `source/plan.json`, `docs/assets/titles.json` |
| 원화, 미리보기, 도안별 영역과 선, 해당 그림을 재현하는 데이터 | `docs/play/stories/`, `docs/play/catalog.js`, `docs/play/routes.json`, `source/line_studies.json`, 도안별 좌표 및 표정 자료 |
| 배경, 아이콘, 로고, 인쇄본, 영상, 그림 예시 | `docs/play/media/`의 그림, `android/res/drawable/`, `docs/assets/`의 미디어, 코드 안에 포함된 그림 |
| 배경음악과 효과음 | `docs/play/audio/` |

주아체는 [Google Fonts 배포본](https://github.com/google/fonts/tree/main/ofl/jua)이며 [SIL Open Font License 1.1](docs/play/media/OFL.txt)이 적용됩니다. 오프라인 ZIP에는 `media/OFL.txt`가 있습니다.

## 어떻게 만들었나요?

구름마을에서 기획한 십이지 친구를 바탕으로 OpenAI의 이미지 생성 도구를 이용해 캐릭터와 장면을 제작했습니다. 원화를 바탕으로 색칠 구역과 윤곽선을 만들고 일부 곡선은 사람이 검토할 수 있도록 별도 경로로 다듬었습니다. 표지에는 쫑아, 모루, 호찌가 등장합니다. 완성 효과는 평면 그림에 빛과 질감을 표현합니다. 영상은 임시 프로필로 실행한 앱 화면을 녹화했습니다. 실제 어린이의 작품이나 입력은 포함하지 않았습니다.

### 구름 위 산책

구름마을 1을 만들 때 ChatGPT로 100초 길이의 배경음악 〈구름 위 산책〉과 두 가지 완성 소리를 만들었습니다. 쓱쓱 그림책에서는 실로폰이 울리고 꼼꼼 그림책에서는 하프와 종소리가 들립니다. v2.0.7 앱과 당시의 44초 소개 영상에 이 세 음원을 사용했습니다.

기존 세 곡인 〈햇살 우체국〉 〈물감 방울 소풍〉 〈별빛 이불〉도 설정에서 고를 수 있습니다.

### 1분 소개 영상 〈호찌의 장화〉

한영 영상은 v2.0.32 화면과 소개 페이지의 장화 색칠 체험을 담았습니다. OpenAI의 Sound로 만든 오리지널 연주곡에 펜과 종이 효과음, 앱의 완성 소리를 섞었습니다. 화면 속 태블릿과 펜, 터치 표시는 동작을 보여 주기 위한 영상 연출입니다.

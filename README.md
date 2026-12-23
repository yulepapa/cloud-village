[English](README.en.md) · [소개 페이지](https://yulepapa.github.io/cloud-village/) · [39초 영상](https://yulepapa.github.io/cloud-village/#film) · [그림책 PDF](https://yulepapa.github.io/cloud-village/assets/cloud-village.pdf)

[![구름마을. 딸기가 꼭 빨개야 할까요? 크리스마스 선물 상자를 열어 보는 열두 띠 친구들](docs/assets/share-ko.jpg)](https://yulepapa.github.io/cloud-village/)

# 구름마을

“보라색 딸기는 무슨 맛일까?”

그림을 다 칠하고 나서 아이에게 건넬 수 있는 질문입니다. 같은 한 장도 오늘은 포도 맛, 내일은 밤하늘 맛이 될 수 있겠죠. 구름마을은 한글 낱말을 따라 쓰고, 열두 띠 친구들을 좋아하는 색으로 칠하는 무료 그림책입니다. 5~9세 어린이와 곁에서 함께 그리는 어른을 위해 만들었습니다.

**[딸기부터 칠해 보기](https://yulepapa.github.io/cloud-village/play/?story=4)**　·　[다른 그림 고르기](https://yulepapa.github.io/cloud-village/#pictures)　·　[오프라인으로 받기](https://github.com/yulepapa/cloud-village/releases/download/v2.0.0/cloud-village-offline.zip)

## 첫 그림을 함께 그려 보세요

1. **쓱쓱 그림책**에서 ‘딸기’를 골라 **한글부터**를 눌러 보세요. 시작점을 따라 한 획씩 쓰면 색칠판이 열립니다. **직접 색칠하기**를 누르면 글자 쓰기를 건너뜁니다.
2. 붓으로 열매를 가로질러 보세요. 씨앗은 나중에 다른 색으로 칠할 수 있습니다. 넓은 칸은 한 번 눌러 채워도 됩니다.
3. 마지막 한 칸을 칠하면 고른 색에 빛과 그림자가 더해집니다. **내 작품**에서 다시 열어 보세요.

| 붓으로 칠한 모습 | 완성한 모습 |
| --- | --- |
| ![보라색 딸기를 든 콩실이의 색칠 화면](docs/assets/strawberry-7762db-paint.webp) | ![내가 고른 보라색에 명암을 입힌 딸기](docs/assets/strawberry-7762db-light.webp) |

[소개 영상과 장면별 설명](https://yulepapa.github.io/cloud-village/#film) · [한글 영상 MP4](https://yulepapa.github.io/cloud-village/assets/cloud-village-ko.mp4) · [English MP4](https://yulepapa.github.io/cloud-village/assets/cloud-village-en.mp4)

## 아이가 고르는 두 권의 그림책

| 그림책 | 들어 있는 그림 | 함께 해 볼 놀이 |
| --- | --- | --- |
| 쓱쓱 16장 | 16개 낱말과 그림마다 큰 칸 8~13개 | [소방차](https://yulepapa.github.io/cloud-village/play/?story=5)를 한 획씩 쓰고 우리 동네 소방차를 칠해요. |
| 꼼꼼 16장 | 한 장에 작은 칸 44~56개 | [달팽이와 버섯 우산](https://yulepapa.github.io/cloud-village/play/?story=19)을 열고 누가 누구에게 우산을 씌워 주는지 이야기해요. |

[32장짜리 A4 그림책](https://yulepapa.github.io/cloud-village/assets/cloud-village.pdf)에는 한글과 영어 제목이 함께 있습니다. 한 장을 두 번 인쇄해 서로 다른 맛의 딸기를 그려 보세요.

## 기기와 작품 보관

- 가로로 놓은 태블릿이나 컴퓨터에서 시작하세요. 손가락과 마우스로 칠할 수 있습니다. 펜과 브라우저가 지원하면 필압을 반영합니다. 예시 그림을 길게 누르면 해당 물감을 찾습니다. 양손 화살표로 물감 위치를 바꿀 수 있습니다.
- 계정과 광고가 없습니다. [친구를 만들어 시작하기](https://yulepapa.github.io/cloud-village/play/?classic)에서 가족별로 그림을 구분하세요. 친구 선택은 잠금 기능이 아닙니다.
- 웹 작품은 해당 브라우저에 저장됩니다. 브라우저를 바꾸면 옮겨지지 않습니다. 사이트 데이터를 지우기 전에 소중한 그림은 PNG로 저장하세요. [저장과 개인정보](SECURITY.md)
- 인터넷 없이 사용하려면 [오프라인 ZIP](https://github.com/yulepapa/cloud-village/releases/download/v2.0.0/cloud-village-offline.zip)을 컴퓨터에 풀고 `index.html`을 여세요. 한국어 읽기에는 기기의 한국어 음성이 필요합니다.

## 직접 실행하고 고치기

Git과 Python 3만 있으면 등록된 그림으로 웹판을 실행할 수 있습니다.

```sh
git clone https://github.com/yulepapa/cloud-village.git
cd cloud-village
python3 -m http.server 8080 --bind 127.0.0.1 --directory docs
```

[한국어 소개](http://127.0.0.1:8080/) · [English](http://127.0.0.1:8080/en/) · [바로 색칠](http://127.0.0.1:8080/play/) · [프로필부터 시작](http://127.0.0.1:8080/play/?classic)

[개발과 기여 안내](CONTRIBUTING.md)에 색칠 엔진, 테스트와 Android 빌드 방법을 담았습니다. 고치고 싶은 부분이 보이면 그림 제목과 재현 순서를 알려 주세요. 아이의 이름이나 실제 작품은 공개 이슈에 올리지 말아 주세요.

## 이용 조건

프로그램 코드는 [MIT](LICENSE)로 공개합니다. 캐릭터, 도안, 음원, 영상에는 [콘텐츠 이용 안내](MEDIA.md)가 적용됩니다. 주아체는 [SIL OFL 1.1](docs/play/media/OFL.txt)을 따릅니다. 캐릭터와 원화 제작에 생성형 이미지 도구를 사용했습니다.

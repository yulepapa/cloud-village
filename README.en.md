[한국어](README.md) · [Project page](https://yulepapa.github.io/cloud-village/en/) · [44-second video](https://yulepapa.github.io/cloud-village/en/#film) · [Printable book](https://yulepapa.github.io/cloud-village/assets/cloud-village.pdf)

[![Cloud Village. Do strawberries have to be red? Three zodiac friends open a box of colored pencils.](docs/assets/share-en.jpg)](https://yulepapa.github.io/cloud-village/en/)

# Cloud Village

“What would a purple strawberry taste like?”

Today it might taste like grapes. Tomorrow, maybe the night sky. Cloud Village is a free coloring book for children aged 5 to 9 and the adults drawing beside them. Trace a word in Hangul, then give one of the twelve zodiac animals a color story of your own.

**[Start with the strawberry](https://yulepapa.github.io/cloud-village/play/?story=4)** · [Choose a picture](https://yulepapa.github.io/cloud-village/en/#pictures) · [Download the offline edition](https://github.com/yulepapa/cloud-village/releases/download/v2.0.1/cloud-village-offline.zip)

## Make a first picture together

The activity uses Korean words and controls. The English walkthrough and this short guide will help you get started.

1. Choose **한글부터** to trace 딸기 (*ttalgi*, strawberry), one stroke at a time. Choose **직접 색칠하기** to skip tracing.
2. Color the seeds yellow, then sweep a purple brush across the berry. The seeds stay yellow, even when you brush right over them.
3. With the last tap, light and shadow appear on the colors you chose. Find the finished picture in **내 작품** (My Art).

| Painting the berry purple | After the last shape is filled |
| --- | --- |
| <img src="docs/assets/strawberry-brush.webp" width="420" alt="The top half of Kongsil’s strawberry is purple and the seeds are still yellow"> | <img src="docs/assets/strawberry-7762db-light.webp" width="420" alt="Light and shadow on the same purple berry"> |

Watch Jjonga try on a blue outfit, move the palette to the left in Moru’s workshop and pick another color for Hojji’s cape. The 44-second walkthrough has English captions and no narration.

[Video with chapter links](https://yulepapa.github.io/cloud-village/en/#film) · [English MP4](https://yulepapa.github.io/cloud-village/assets/cloud-village-en.mp4) · [Korean MP4](https://yulepapa.github.io/cloud-village/assets/cloud-village-ko.mp4)

## Two books to explore

| Book | Inside | Try this together |
| --- | --- | --- |
| 쓱쓱 · First colors | 16 words and 16 pictures with 8–13 large shapes each | Trace 소방차, then design a [fire engine](https://yulepapa.github.io/cloud-village/play/?story=5) for your street. |
| 꼼꼼 · Little details | 16 scenes with 44–56 shapes each | Open [A mushroom umbrella for two](https://yulepapa.github.io/cloud-village/play/?story=19). Who is keeping whom dry? |

The [32-page A4 book](https://yulepapa.github.io/cloud-village/assets/cloud-village.pdf) uses vector outlines and has a Korean and English title on every sheet. Print the strawberry twice, each pick a flavor and color it in, then guess each other’s flavor.

## Devices and saved pictures

- Try a tablet in landscape or a computer. Fingers and mice work. Compatible pens and browsers can vary the brush width with pressure. Press and hold the reference to find a paint. Use the two arrows to move the palette to the other side.
- No account or ads. [Start with a profile](https://yulepapa.github.io/cloud-village/play/?classic) to keep family members’ pictures separate. Anyone using that device can switch profiles.
- Pictures stay in this browser. They do not sync to another device. Export favorites as PNG files before clearing site data. [Storage and privacy](SECURITY.en.md)
- To play offline on a computer, extract the [ZIP](https://github.com/yulepapa/cloud-village/releases/download/v2.0.1/cloud-village-offline.zip) and open `index.html`. Reading words aloud requires a Korean voice on the device.

## Run locally

Git and Python 3 are enough to try the web edition with the bundled pictures.

```sh
git clone https://github.com/yulepapa/cloud-village.git
cd cloud-village
python3 -m http.server 8080 --bind 127.0.0.1 --directory docs
```

[English introduction](http://127.0.0.1:8080/en/) · [한국어](http://127.0.0.1:8080/) · [Color now](http://127.0.0.1:8080/play/) · [Profile mode](http://127.0.0.1:8080/play/?classic)

See the [contributor guide](CONTRIBUTING.en.md) for rendering, tests and Android builds. A picture title and steps to reproduce a problem are especially helpful. Please keep children’s names and their real artwork out of public issues.

## License

The program code is available under [MIT](LICENSE). Characters, illustrations, music and video have [separate media terms](MEDIA.en.md). Jua is distributed under [SIL OFL 1.1](docs/play/media/OFL.txt). The artwork was made with the help of generative image tools.

# Third-party notices

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), made available under the [Open Database License 1.0](public/licenses/ODbL-1.0.txt). Extract from [BBBike](https://download.bbbike.org/osm/bbbike/SanFrancisco/). The transformed database is distributed as public/roads.json and public/land.json under ODbL 1.0. Source, transformations and limitations are in [DATA.md](DATA.md). Local data files are also served as /roads.json and /land.json on a static installation.

Runtime licenses are included in public/licenses and copied to the production build.

- [Inter](public/licenses/inter.txt) and [IBM Plex Mono](public/licenses/ibm-plex-mono.txt) via Fontsource, SIL Open Font License 1.1.
- [Lucide React](public/licenses/lucide-react.txt), ISC including Feather portions under MIT.
- [React](public/licenses/react.txt), [React DOM](public/licenses/react-dom.txt), [Scheduler](public/licenses/scheduler.txt) and [Zod](public/licenses/zod.txt), MIT.

Dependency versions and development tool metadata are recorded in package-lock.json. Repository references in RESEARCH.md informed design only. Screenshots in this repository capture the locally implemented application.

## Optional local tools

The static build does not package model weights, the Python runtime, speech libraries or Ollama binaries. The user supplies local tools separately. This update added no npm dependencies.

- [Ollama](https://github.com/ollama/ollama) exposes the optional local API. Candidate terms are listed in [AI setup](AI_SETUP.md). No Qwen or Gemma files are included.
- [Faster Whisper](https://github.com/SYSTRAN/faster-whisper) and [Whisper Base](https://huggingface.co/Systran/faster-whisper-base) use MIT licenses. The evaluation used local CTranslate2, PyAV, NumPy and ONNX Runtime packages. Record exact components and their notices before distributing a separate runtime.
- [eSpeak NG](https://github.com/espeak-ng/espeak-ng) is GPL-licensed. The optional Python helper uses an externally installed eSpeak NG library through espeakng-loader. The helper and evaluation scripts are outside the static build. Check the applicable source and redistribution obligations before packaging these tools. Generated speech in testing used fictional text. No raw recordings or binary speech assets are bundled.

## Madurai map

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), supplied via [Geofabrik Southern Zone](https://download.geofabrik.de/asia/india/southern-zone.html). The derived Madurai road, land and landmark databases are available in this repository under [ODbL 1.0](public/licenses/ODbL-1.0.txt). [Modification and reproduction details](MADURAI.md). The offline processing tools [pyosmium](https://osmcode.org/pyosmium/) and [NetworkX](https://networkx.org/) are development dependencies only.

## Source license scope

The [MIT License](LICENSE) covers original ResQ Neural source code. Map databases and third-party components retain their separate licenses. See [third-party notices](THIRD_PARTY_NOTICES.md). The map layers and Madurai landmark data remain under ODbL 1.0. Map imagery in screenshots contains © OpenStreetMap contributors data.

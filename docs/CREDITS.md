
## Libraries

| What | Source | Licence |
|---|---|---|
| three.js | https://github.com/mrdoob/three.js | MIT |
| Rapier (`@dimforge/rapier3d-compat`) | https://github.com/dimforge/rapier.js | Apache-2.0 |

## UI

| What | Source | Licence |
|---|---|---|
| Routed Gothic, Routed Gothic Wide (`public/fonts/routed-gothic*.ttf`, unmodified) | Darren Embry, https://github.com/dse/routed-gothic | SIL OFL 1.1, text in `public/fonts/Routed-Gothic-OFL.md` |
| STIX Two Text, variable, latin subset (`public/fonts/stix-two-text-*.woff2`) | The STIX Fonts Project, https://github.com/stipub/stixfonts, packaged by Fontsource (`@fontsource-variable/stix-two-text` 6.0.1) | SIL OFL 1.1, text in `public/fonts/STIX-Two-OFL.txt` |
| Logotype, icons, plates, favicon, menu backdrop | Original work for this game (SVG and canvas code in `src/ui`) | original work |

## Voice

All spoken lines in `public/voice/` are synthetic. They were written for this game (`src/story/lines.ts`) and rendered offline by
`scripts/voice/render.py`. No cloud service, no operating-system voice and no imitation of a real person or existing character was used.

| What | Source | Licence | Shipped? |
|---|---|---|---|
| Speech model Kokoro-82M v1.0, stock voices `bm_george` and `bm_fable` (mixed 60:40, PLUMB) and `bf_isabella` (SYSTEM) | https://huggingface.co/hexgrad/Kokoro-82M | Apache-2.0 | only its audio output |
| `kokoro` and `misaki` (inference, pronunciation) | https://github.com/hexgrad/kokoro, https://github.com/hexgrad/misaki | Apache-2.0 | no |
| eSpeak NG (fallback pronunciation of unknown words) | https://github.com/espeak-ng/espeak-ng | GPL-3.0-or-later | no, build tool only |
| faster-whisper with Whisper base.en (checking the words) | https://github.com/SYSTRAN/faster-whisper, https://github.com/openai/whisper | MIT | no |
| pyloudnorm, NumPy, SciPy, PyTorch, spaCy (processing) | PyPI | MIT / BSD-3-Clause | no |
| FFmpeg with LAME (MP3 encoding) | https://ffmpeg.org, https://lame.sourceforge.io | LGPL/GPL | no, build tool only |

The loudspeaker treatment (filters, plate reverb, doubling, pitch drift) is computed in `scripts/voice/render.py`. The reverb impulse is generated
noise, not a sample.

## Sound

All sound effects and music are original, synthesised in code (`src/audio`). No samples.

## Models and effects

The models in `public/models/` are original work, built in code by `scripts/blender/` (Blender). Textures, signs, particles and shaders are generated in code.
No stock assets.

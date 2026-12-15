# Audio Assets

## Music Disk

*Café Hours* is a four-track instrumental set composed and synthesized for
Jerry’s Room. The keys, plucked strings, bass, percussion and ambient textures
were rendered from note sequences, oscillators and filtered noise. There are
no third-party recordings or samples in these tracks.

| Track | File in `src/os/assets/audio/` | Tempo | Arrangement |
| --- | --- | --- | --- |
| Window Seat | `window-seat.mp3` | 76 BPM | Electric piano, guitar and a swung backbeat |
| Almond Latte | `almond-latte.mp3` | 89 BPM | Nylon guitar, piano, shaker and rim clicks |
| After the Rain | `after-the-rain.mp3` | 70 BPM | Soft keys, rounded bass and a rain texture |
| Last Cup | `last-cup.mp3` | 86 BPM | A jazz waltz with vibraphone, piano and brushes |

All four MP3s use 44.1 kHz stereo audio at approximately −18.5 LUFS integrated.
The player loads one track at a time and starts only on a listener’s request.

## Desktop input

JianweiOS reuses the two mouse switch recordings in `public/audio/mouse/` and the six keystrokes in `public/audio/keyboard/`. Each sample is decoded once. Playback skips the silence before the attack and scales the gain to keep the release softer than the press. Each keystroke gets its own voice so fast typing preserves the preceding sound’s decay.

## Room sounds

The room-entry sounds use downloadable public-domain audio rather than
synthetic WebAudio cues.

| File | Source | License |
| --- | --- | --- |
| `public/audio/room/jerry-room-house-tone.mp3` | BigSoundBank / LaSonotheque, "Sound Atmosphere in a House" (`https://bigsoundbank.com/sound-atmosphere-in-a-house-s2458.html`) | CC0 public domain |
| `public/audio/room/door-open-b-hard-cut-105.mp3` | BigSoundBank / LaSonotheque, "Apartment Door, Opening #2" (`https://bigsoundbank.com/apartment-door-opening-2-s1703.html`), trimmed and faded locally | CC0 public domain |
| `public/audio/room/threshold-whoosh.mp3` | BigSoundBank / LaSonotheque, "Whoosh #8" (`https://bigsoundbank.com/whoosh-8-s1801.html`) | CC0 public domain |

## Ambience Candidates

These are audition-only room ambience candidates. They are available on
`/ambience-candidates.html` and are not wired into the portfolio yet.

| Candidate | File | Source | Intended use |
| --- | --- | --- | --- |
| A | `public/audio/candidates/ambience/a-house-room-tone.mp3` | BigSoundBank / LaSonotheque, "Sound Atmosphere in a House" (`https://bigsoundbank.com/sound-atmosphere-in-a-house-s2458.html`) | Subtle private room tone |
| B | `public/audio/candidates/ambience/b-apartment-closed-window-rainy.mp3` | BigSoundBank / LaSonotheque, "Apartment, Closed Window" (`https://bigsoundbank.com/apartment-closed-window-s2387.html`) | Rainy apartment interior |
| C | `public/audio/candidates/ambience/c-apple-g5-side-fan.mp3` | BigSoundBank / LaSonotheque, "Computer 2 Ventilation" (`https://bigsoundbank.com/computer-2-ventilation-s0126.html`) | Low device hum |
| D | `public/audio/candidates/ambience/d-small-air-conditioner.mp3` | BigSoundBank / LaSonotheque, "Air Conditioner" (`https://bigsoundbank.com/air-conditioner-s1471.html`) | Soft HVAC bed |
| E | `public/audio/candidates/ambience/e-paris-by-night-balcony.mp3` | BigSoundBank / LaSonotheque, "Paris by Night" (`https://bigsoundbank.com/paris-by-night-s0680.html`) | Late-night urban mood |
| F | `public/audio/candidates/ambience/f-night-after-rain-distant-road.mp3` | BigSoundBank / LaSonotheque, "Night After Rain" (`https://bigsoundbank.com/night-after-rain-s0621.html`) | Calm after-rain night mood |
| G | `public/audio/candidates/ambience/g-soft-rain-under-umbrella.mp3` | BigSoundBank / LaSonotheque, "Rain Under an Umbrella" (`https://bigsoundbank.com/rain-under-an-umbrella-s2679.html`) | More explicit rain texture |

BigSoundBank license page: `https://bigsoundbank.com/licenses.html`.

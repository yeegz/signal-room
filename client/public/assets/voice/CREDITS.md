# Signal Room voice credits

Generated 2026-12-06 on an Apple M1 Pro.

**These are synthetic voices; no real person was cloned.** No voice cloning and no reference audio were used. Each Qwen voice was designed from a written text description, and each edge-tts voice is a stock Microsoft neural voice.

All lines were written for this game. Captions in `manifest.json` match the spoken words. Numbers appear in their on-screen form, so `UA-1147`, `16:44` and `FLOOR-3` are spoken as "U A eleven forty-seven", "sixteen forty-four" and "floor three".

## Engines and licences

| Engine | Version | Weights / service licence |
|---|---|---|
| Qwen3-TTS-12Hz-1.7B-VoiceDesign (Alibaba Qwen), run with mlx-audio 0.6.9 on MLX 0.32.5, 8-bit MLX conversion `mlx-community/Qwen3-TTS-12Hz-1.7B-VoiceDesign-8bit` (rev f90d6177) | upstream `Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign` (rev 5ecdb673) | **Apache-2.0**. OK for a public repo and for commercial use, with attribution. |
| edge-tts (rany2/edge-tts), using Microsoft Edge "Read aloud" neural voices | 7.4.2 | Client code is LGPL-3.0/GPL-3.0. The service needs no account or key. Microsoft publishes **no explicit licence for the generated audio**. Fine for a non-commercial hackathon demo, but not openly licensed. Used for one minor character only. |

## Voice per speaker

| Speaker | Engine | Voice |
|---|---|---|
| narrator | Qwen3-TTS VoiceDesign | Designed voice: "mature British man in his fifties, warm low velvety baritone; dry, wry storyteller, calm and gently amused, kind rather than mocking" |
| marcus | Qwen3-TTS VoiceDesign | Designed voice: "friendly man in his late thirties leaving a casual phone voicemail; relaxed, slightly tired, rambling, reassuring". Phone EQ, tempo x1.08 |
| amina | Qwen3-TTS VoiceDesign | Designed voice: "Malaysian woman in her early forties, light Malaysian accent; warm, busy, a little rushed" |
| priya | Qwen3-TTS VoiceDesign | Designed voice: "cheerful young Malaysian Indian woman, light Malaysian accent; bright helpdesk voice". Phone EQ |
| huimin | Qwen3-TTS VoiceDesign | Designed voice: "young Malaysian Chinese woman, light Malaysian accent; soft, worried, hesitant". Phone EQ |
| lim | Qwen3-TTS VoiceDesign | Designed voice: "senior Malaysian Chinese man, finance director; deep, firm, curt, clipped" |
| payroll_office | Qwen3-TTS VoiceDesign | Designed voice: "polite, calm Malaysian office clerk on the phone". Phone EQ |
| scammer | Qwen3-TTS VoiceDesign | Designed voice: "overly smooth, eager, too-friendly salesman on the phone; slick, a little pushy". Phone EQ |
| daniel | edge-tts | `en-SG-WayneNeural`, rate +10%. Qwen VoiceDesign could not hold one consistent male voice for Daniel across his three lines, so his lines use this stock voice. Same voice in the interview scene. |
| rin (interview) | Qwen3-TTS VoiceDesign | Designed voice: "young Malaysian woman in her early twenties, light Malaysian accent; new payroll assistant on her first day, eager, polite, a little anxious, soft light youthful voice, small hesitations" |
| arif (interview) | Qwen3-TTS VoiceDesign | Designed voice: "male voice, mid-low pitch; young Malaysian man in his mid twenties, light Malaysian accent; IT security trainee, calm, kind, clear, patient and reassuring". Gently slowed on fast takes |

The full voice descriptions and seeds are kept in the generation script (`gen_qwen.py`, scratchpad; not committed).

## Post-processing (ffmpeg)

- Leading and trailing silence trimmed.
- Two-pass `loudnorm` to about -16 LUFS integrated, true peak -1.5 dBTP.
- Mono 24 kHz MP3 at 56 kbps.
- Phone calls and the voicemail get a light handset band-pass: 220 Hz to 5.2 kHz, with a +2.5 dB lift at 1.8 kHz.

## Interview scene (`iv/`)

`iv/<id>.mp3` holds one file per line returned by `interviewLines()` in `client/src/ui/Interview.tsx`, and `iv/manifest.json` lists them as `{ id, speaker, text, file, duration, hash, take }`. Speakers are arif, rin, amina and daniel. Amina uses the same designed voice and seed as her main-game lines, and Daniel uses the same edge-tts voice. Engines, licences and post-processing match the tables above, with no phone EQ, plus two changes. Arif's quickest takes are slowed slightly with `atempo` (0.84 to 0.95) so he stays calm and unhurried. Daniel's edge-tts pauses between sentences, about 0.9 s, are cut to about 0.4 s so he sounds busy. The spoken text differs from the caption only where a person would say it differently: clock times are read casually, so `16:38` becomes "four thirty-eight", and `merbau-payrol1` is read as "Merbau dash payroll one". `hash` is the SHA-1 of the spoken text plus the voice settings, so only new or changed lines are regenerated. `iv/_preview.html` lets you listen to every interview line.

`_preview/index.html` lets you listen to every line. It also has the engine comparison takes (edge-tts and Qwen) for `n.intro.solo` and `m.voicemail.1`.


## Marcus's opening call (`m.brief.1`, `m.brief.2`)

Generated locally with Qwen3-TTS 1.7B VoiceDesign (8-bit MLX), the same designed Marcus voice and seed as his other lines; silence trimmed and loudness-normalised with ffmpeg. No voice was cloned.

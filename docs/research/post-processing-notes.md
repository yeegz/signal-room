# Signal Room: post-processing notes

Target: a stylised contemporary office (cool slate, muted blue, off-white, restrained teal, one warm lamp accent) at 60 fps on ordinary laptops with integrated GPUs (Intel Iris Xe / UHD, AMD Radeon integrated, Apple M-series base).

Versions installed in this repo: three 0.187, postprocessing 6.39.6, @react-three/postprocessing 3.2.2, n8ao 2.1.1. The props named below were checked against those typings. **The GPU costs are estimates from general experience and are not measured on our scene.** Measure with `r3f-perf` or `renderer.info` plus frame time before trusting any number here.

## Recommended stack (in order)

| Effect | Use? | Starting settings | Cost on integrated GPU | Why |
|---|---|---|---|---|
| **Baked or contact shadows** (drei `ContactShadows` / `AccumulativeShadows`, not post) | Yes | ContactShadows `frames={1}` (static), `blur 2–2.5`, `opacity 0.35–0.45`, `resolution 512`, one per desk cluster | About free after the first frame when `frames={1}` | Grounds furniture far more cheaply than real-time shadow maps |
| **N8AO** | Yes, "High" preset only | `quality="performance"`, `halfRes`, `depthAwareUpsampling`, `aoRadius 0.4–0.6` (world units ≈ metres), `distanceFalloff 0.5–1`, `intensity 1.5–2.5`, `color` = shadow navy `#1c2a38` (never black) | Estimate 1.5–3 ms at 1080p half-res on Iris Xe. Turn it off on "Low" | Gives the soft contact darkening under keyboards, monitors and cable trays that reads as "designed". The tinted colour keeps shadows on palette (Firewatch lesson: shadows are a colour). |
| SSAO (postprocessing) | No | n/a | Needs a normal pass and costs more than N8AO for a worse result | N8AO replaces it |
| **Tone mapping** | Yes | **AgX** (`ToneMappingMode.AGX`, three ≥ r160) or **Neutral** (`NEUTRAL`, three ≥ r162). Exposure about 1.0. Avoid ACES_FILMIC for this palette | Negligible | ACES shifts saturated blues toward purple and crushes off-white into yellow-grey. AgX and Neutral keep slate and teal honest and roll off bright screens gently. Pick one after an A/B on the hero shot; Neutral keeps UI colours closest to sRGB. |
| **Bloom** | Yes, subtle | `mipmapBlur`, `luminanceThreshold 0.9–1.0`, `luminanceSmoothing 0.1`, `intensity 0.25–0.5`, `radius 0.6`. Only true emitters (LEDs, lamp bulbs, the isolation-switch ring) go above 1.0 via `emissiveIntensity` and `toneMapped={false}` | Estimate 0.5–1.5 ms with mipmapBlur. Use `resolutionScale 0.5` on Low | A soft halo on the port LEDs and the lamp. **Monitor screens must stay below the threshold** (emissive about 0.8, or `SelectiveBloom` excluding them) or the text turns to mush. |
| **Vignette** | Yes, faint | `offset 0.35`, `darkness 0.35–0.45`. Raise darkness by about 0.1 during the alert phase | Negligible | Pulls the eye to the centre and reticle. Never above 0.5. |
| **Colour grade** | Yes, two presets | `HueSaturation` (saturation −0.05 to −0.1) + `BrightnessContrast` (contrast +0.05), **or** one `LUT3DEffect` with a 32³ `.cube` made in Resolve/Photoshop from a hero screenshot. Two grades: *calm* and *alert* (alert: −8 % saturation, a slightly cooler white balance, +0.05 contrast). Tween between them over 2 s for the phase change | LUT about 0.2 ms; HueSat + BC about 0.1 ms | Gives one coherent look and the light-driven act break (vocabulary item 20). |
| **Fine grain** (`Noise`) | Optional, world only | `premultiply`, `opacity 0.02–0.035`, `BlendFunction.SOFT_LIGHT` or `OVERLAY` | Negligible | Breaks up gradient banding on large flat walls (needed with HalfFloat → 8-bit output). It is turned off in focus mode (see below). |
| Anti-aliasing | Yes | `multisampling={4}` on the composer (this version defaults to 4) on Medium/High. On Low use `multisampling={0}` plus `<SMAA />` | MSAA 4x estimate 1–2 ms at 1080p; SMAA about 0.5 ms | Thin cable and bezel edges flicker badly without it. |
| Outline for look-at | Prefer **drei `<Outlines>`** (inverted hull, per mesh) over postprocessing `<Outline>` | thickness 0.015–0.025, colour teal `#3fa39a`, toggled on hover only | Hull: one extra draw for the hovered mesh. The post Outline effect adds mask, depth and blur passes | Cheap, crisp, matches the softened-edge equipment style. |
| Depth of field | **No** in world. Possibly a tiny blur behind a focused screen | n/a | Expensive and blurs text | Focus mode uses a dim overlay instead (Escape Sim / Operator pattern) |
| Chromatic aberration, glitch, scanlines | **No** (one 300 ms glitch accent at most, on the phishing reveal) | n/a | Cheap | Hurts legibility and reads "hacker cliché", which goes against the friendly brief |

## Quality tiers

- **High**: N8AO + Bloom + Vignette + LUT + Noise + MSAA 4. `dpr [1, 1.5]`.
- **Medium (default for laptops)**: Bloom (mipmapBlur, `resolutionScale 0.75`) + Vignette + LUT + Noise + MSAA 4. N8AO off. Baked or contact shadows carry the grounding. `dpr [1, 1.25]`.
- **Low**: Tone mapping + Vignette + SMAA only, `dpr 1`. Auto-drop to Low if the median frame time stays above 20 ms for 3 s (drei `PerformanceMonitor`).
- Set `frameBufferType={HalfFloatType}` (the default here) so bloom sees values above 1.0. Turn three's own tone mapping off (`gl={{ toneMapping: NoToneMapping }}`) when using the `ToneMapping` effect, so tone mapping does not run twice.

## Legibility rules

1. **All readable text is DOM**, not in the WebGL canvas: prompts, captions, transcripts, held documents, focused app UIs. Use drei `<Html transform occlude>` for screen content pinned in the world, or a plain DOM overlay once in focus mode. Post effects then never touch text.
2. **Focus mode switches effects off.** On entering focus (monitor, phone, held paper), fade grain, vignette and bloom to 0 over the 350 ms camera ease and restore them on exit. No grain, CA or vignette sits over focused UI.
3. In-world screens seen from a distance use `toneMapped={false}` materials, so screen colours match the UI palette exactly and do not bloom (emissive below the bloom threshold).
4. Captions and prompts: 16 px minimum, off-white `#e9ecef` on a navy `#1c2a38` plate at 85 % opacity, 4.5:1 contrast or better. Never only colour: the teal hover state also changes the outline and the prompt text.
5. Key prompts and LEDs carry meaning by shape and text, not hue alone (amber steady vs green blinking also differ in blink pattern), so they stay readable for colour-blind players.
6. Grade and vignette are tuned on the hero shot **with the HUD visible**. If a caption becomes harder to read, the grade is wrong, not the caption.

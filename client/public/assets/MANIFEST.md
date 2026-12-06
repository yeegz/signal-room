# Signal Room asset manifest

All paths are relative to `client/public/assets/` (served at `/assets/...`).
Everything here is **CC0** (public domain) unless a row says otherwise. Generated sounds were made for this project with ffmpeg and are dedicated CC0.

## Conventions (apply to every GLB)

- **Units: metres.** Every GLB has been rescaled so that 1 unit = 1 m. Load with scale 1.
- **Pivot: bottom-centre.** Each model is centred on X/Z with its base at y = 0. Place it with `position=[x, 0, z]` (or the surface height, e.g. desk top = 0.77).
- **Forward: +Z.** The front or user side of every model (monitor screen, chair seat, laptop keyboard, character face) faces +Z, which is the three.js default. To face a model toward a point, use `rotation.y` / `lookAt`.
- Each model wraps its content in a wrapper node that holds the scale, centring and facing fix: `SR_Facing` > `SR_Root` for the furniture, just `SR_Root` for the characters. Don't strip these nodes.
- No Draco or Meshopt compression and no extensions, so a plain `useGLTF(url)` works with no decoder setup.
- Kenney furniture uses flat colour materials (no textures). Swap in a material if you want texture.
- Sizes are W x H x D in metres (X x Y x Z) after loading.

## Characters (`characters/`), Quaternius Ultimate Animated Character Pack (Nov 2019)

Skinned and animated low-poly stylised humans (chibi proportions, black faces with white eyes). All five share the same armature (`CharacterArmature`) and the same 11 clips.
- Height **1.70 m** when loaded. They face **+Z** (verified: Face mesh centroid z = +0.20, Foot.L at +X).
- Rest-pose width is about 1.65 m because the bind pose is a T-pose. That's normal and doesn't matter once a clip plays.
- Each file has 1 skinned mesh (about 6-9k verts) and 6-7 flat-colour materials with no textures. Bones: `Hips, Abdomen, Torso, Neck, Head, Shoulder/UpperArm/LowerArm/Fist .L/.R, UpperLeg/LowerLeg/Foot .L/.R`. Character choice per role went by the pack's file names, not a visual check.

| File | Suggested role | Size |
|---|---|---|
| `characters/suit-female.glb` | **Amina** (payroll officer): black suit and tie, long hair | 616 KB |
| `characters/casual-male.glb` | **Daniel** (developer): casual tee and jeans | 595 KB |
| `characters/suit-male.glb` | Manager / visitor / caller: black suit | 599 KB |
| `characters/casual2-female.glb` | Extra staff member (casual) | 614 KB |
| `characters/worker-male.glb` | Facilities / IT tech (hard hat, overalls) | 376 KB |

**Animation clip names**, identical in every character file. Use these exact strings with drei `useAnimations`:

| Clip | Length (s) | Use for |
|---|---|---|
| `CharacterArmature\|Idle` | 4.17, loop | standing idle. Also use it for **talk**: play Idle plus a small procedural head/arm bob |
| `CharacterArmature\|Walk` | 1.25, loop | walking (moves in place; drive the root yourself) |
| `CharacterArmature\|Walk_Carry` | 1.25, loop | walking while carrying something (papers, laptop) |
| `CharacterArmature\|SitDown` | 0.96, once | stand-to-sit. Set `clampWhenFinished = true` and `loop = LoopOnce` to **hold the seated pose** (sitting/typing) |
| `CharacterArmature\|StandUp` | 1.29, once | sit-to-stand |
| `CharacterArmature\|PickUp` | 1.25, once | reach down / pick up. Can pass as reaching to a keyboard or phone |
| `CharacterArmature\|Victory` | 1.88, once/loop | arms-up cheer. A **wave/gesture** stand-in |
| `CharacterArmature\|Defeat` | 2.50, once | slump / disappointed reaction |
| `CharacterArmature\|RecieveHit` | 0.62, once | flinch/startle (note the pack's spelling) |
| `CharacterArmature\|Punch` | 0.75, once | (not office-appropriate) |
| `CharacterArmature\|Shoot_OneHanded` | 0.54, once | arm raised and pointing. Usable as a "point at screen" pose if paused mid-clip |

There is no dedicated typing, talking or seated-idle loop in this pack. For **typing**, play `SitDown` clamped on its last frame, then add a small procedural forearm/hand jitter (bones `LowerArm.L/R`, `Fist.L/R`), or simply loop the `keyboard` audio. For **talking**, use `Idle` with a head bone nod (`Head`) driven by code.

Source: Quaternius, Ultimate Animated Character Pack. <https://quaternius.com/packs/ultimatedanimatedcharacter.html> (the page states licence **CC0**). The file was downloaded from Quaternius's own OpenGameArt upload: <https://opengameart.org/content/animated-characters-pack> (`ultimate_animated_character_pack_by_quaternius.zip`, uploader `quaternius`, licence field **CC0**). FBX files were converted to GLB with FBX2glTF (npm `fbx2gltf`), then rescaled and re-centred with gltf-transform.

## Furniture, props and room pieces (`models/`), Kenney Furniture Kit / "Furniture Pack (1.0)"

Low-poly flat-coloured props. Pivot is bottom-centre, units are metres, front is +Z. The Kenney source has 1 unit = 5 m-ish, so a uniform 0.2 scale was applied to all of them, which keeps relative sizes consistent.
Some items are oversized for an office. Suggested per-instance scale: `computer-screen` 0.7, `radio` 0.45 (used as a desk phone), `trashcan` 0.6, `speaker-small` 1.0 (used as a PC tower / network box).

| File | What | W x H x D (m) | Size |
|---|---|---|---|
| `models/bookcase-closed.glb` | Bookcase, closed back, shelves | 0.8 x 1.7 x 0.5 | 16 KB |
| `models/bookcase-closed-doors.glb` | Bookcase/storage cabinet with doors (use as filing cabinet) | 0.8 x 1.7 x 0.5 | 16 KB |
| `models/bookcase-closed-wide.glb` | Wide low bookcase/credenza | 1.6 x 1.58 x 0.5 | 16 KB |
| `models/bookcase-open.glb` | Open shelving unit | 0.8 x 1.76 x 0.5 | 12 KB |
| `models/bookcase-open-low.glb` | Low open shelf | 0.8 x 0.8 x 0.5 | 8 KB |
| `models/books.glb` | Small stack of books | 0.301 x 0.208 x 0.189 | 6 KB |
| `models/cardboard-box-closed.glb` | Cardboard box, closed | 0.425 x 0.562 x 0.425 | 5 KB |
| `models/cardboard-box-open.glb` | Cardboard box, open flaps | 0.744 x 0.562 x 0.425 | 5 KB |
| `models/ceiling-fan.glb` | Ceiling fan | 0.909 x 0.267 x 1.05 | 12 KB |
| `models/chair.glb` | Simple wooden chair | 0.4 x 0.94 x 0.4 | 7 KB |
| `models/chair-cushion.glb` | Chair with cushion | 0.4 x 0.92 x 0.4 | 9 KB |
| `models/chair-desk.glb` | Office swivel chair (desk chair) | 0.67 x 1.215 x 0.629 | 27 KB |
| `models/coat-rack-standing.glb` | Standing coat rack | 0.546 x 1.54 x 0.546 | 9 KB |
| `models/computer-keyboard.glb` | Computer keyboard | 0.564 x 0.055 x 0.236 | 3 KB |
| `models/computer-mouse.glb` | Computer mouse | 0.099 x 0.047 x 0.17 | 4 KB |
| `models/computer-screen.glb` | Computer monitor on stand (Kenney size is large; scale ~0.7 for a 24in monitor) | 0.785 x 0.589 x 0.208 | 5 KB |
| `models/desk.glb` | Office desk with drawer unit | 1.469 x 0.769 x 0.785 | 11 KB |
| `models/desk-corner.glb` | L-shaped corner desk (good for the security desk) | 1.949 x 0.769 x 1.949 | 13 KB |
| `models/doorway.glb` | Door frame with closed door | 0.972 x 2.019 x 0.227 | 11 KB |
| `models/doorway-front.glb` | Door frame with closed door (front variant) | 0.972 x 2.019 x 0.227 | 10 KB |
| `models/doorway-open.glb` | Empty door frame (no door leaf) | 0.972 x 2.019 x 0.178 | 3 KB |
| `models/floor-full.glb` | 2x2 m floor tile slab (0.1 m thick) | 2 x 0.1 x 2 | 2 KB |
| `models/kitchen-bar.glb` | Kitchen bar counter piece | 0.86 x 0.84 x 0.42 | 6 KB |
| `models/kitchen-cabinet.glb` | Base kitchen cabinet with counter top (coffee corner) | 0.86 x 0.9 x 0.9 | 9 KB |
| `models/kitchen-cabinet-upper.glb` | Wall-mounted upper cabinet (hang ~1.5 m) | 0.86 x 0.78 x 0.44 | 7 KB |
| `models/kitchen-coffee-machine.glb` | Coffee machine (counter-top) | 0.379 x 0.355 x 0.48 | 10 KB |
| `models/kitchen-fridge-small.glb` | Small under-counter fridge | 0.86 x 1.2 x 0.584 | 11 KB |
| `models/kitchen-microwave.glb` | Microwave | 0.58 x 0.36 x 0.46 | 10 KB |
| `models/kitchen-sink.glb` | Sink cabinet | 0.86 x 0.98 x 0.9 | 19 KB |
| `models/lamp-round-floor.glb` | Round floor lamp | 0.304 x 1.72 x 0.351 | 5 KB |
| `models/lamp-round-table.glb` | Round table/desk lamp | 0.304 x 0.628 x 0.351 | 5 KB |
| `models/lamp-square-ceiling.glb` | Square ceiling pendant lamp | 0.24 x 0.46 x 0.24 | 5 KB |
| `models/lamp-square-table.glb` | Square desk lamp | 0.24 x 0.58 x 0.24 | 5 KB |
| `models/laptop.glb` | Open laptop | 0.528 x 0.324 x 0.48 | 5 KB |
| `models/lounge-chair.glb` | Lounge armchair | 0.98 x 0.92 x 0.82 | 8 KB |
| `models/lounge-sofa.glb` | Two-seat sofa | 1.96 x 0.92 x 0.82 | 8 KB |
| `models/paneling.glb` | Wall paneling/wainscot panel | 1 x 1.19 x 0.06 | 3 KB |
| `models/plant-small1.glb` | Small desk plant 1 | 0.189 x 0.28 x 0.189 | 6 KB |
| `models/plant-small2.glb` | Small desk plant 2 | 0.189 x 0.28 x 0.189 | 10 KB |
| `models/plant-small3.glb` | Small desk plant 3 | 0.196 x 0.29 x 0.17 | 6 KB |
| `models/potted-plant.glb` | Large floor potted plant | 0.424 x 1.308 x 0.483 | 6 KB |
| `models/radio.glb` | Radio (can double as desk phone/base unit at scale ~0.4) | 0.63 x 0.456 x 0.195 | 19 KB |
| `models/rug-rectangle.glb` | Rectangular rug | 3.14 x 0.02 x 1.84 | 3 KB |
| `models/rug-square.glb` | Square rug | 1.809 x 0.02 x 1.84 | 3 KB |
| `models/side-table.glb` | Side table/sideboard | 1.069 x 0.769 x 0.44 | 7 KB |
| `models/side-table-drawers.glb` | Sideboard with drawers (cabinet / printer stand) | 1.069 x 0.769 x 0.445 | 13 KB |
| `models/speaker-small.glb` | Small speaker (can stand in as computer tower / network box) | 0.296 x 0.596 x 0.266 | 11 KB |
| `models/stool-bar.glb` | Bar stool | 0.531 x 0.87 x 0.46 | 9 KB |
| `models/table.glb` | Table (meeting table) | 1.683 x 0.653 x 0.895 | 6 KB |
| `models/table-coffee.glb` | Coffee table | 1.322 x 0.46 x 0.8 | 6 KB |
| `models/television-modern.glb` | Flat-screen TV (wall display / CCTV screen) | 1.37 x 0.91 x 0.257 | 5 KB |
| `models/trashcan.glb` | Trash can | 0.415 x 0.856 x 0.468 | 5 KB |
| `models/wall.glb` | Wall segment 2 m | 2 x 2.579 x 0.1 | 3 KB |
| `models/wall-corner.glb` | Wall corner piece | 1.1 x 2.579 x 1.1 | 4 KB |
| `models/wall-doorway.glb` | Wall segment with doorway opening | 2 x 2.579 x 0.178 | 5 KB |
| `models/wall-doorway-wide.glb` | Wall segment with wide doorway | 2 x 2.579 x 0.178 | 5 KB |
| `models/wall-half.glb` | Half wall segment 1 m | 1 x 2.579 x 0.1 | 3 KB |
| `models/wall-window.glb` | Wall segment with window | 2 x 2.579 x 0.178 | 8 KB |
| `models/wall-window-slide.glb` | Wall segment with sliding window | 2 x 2.579 x 0.178 | 10 KB |
Source: Kenney (www.kenney.nl), Furniture Kit (bundled as "Furniture Pack (1.0)"). Kenney's page: <https://kenney.nl/assets/furniture-kit> (licence shown: **CC0**). The file was downloaded from Kenney's OpenGameArt upload: <https://opengameart.org/content/furniture-kit> (`kenney_furniturePack.zip`). The pack's `License.txt` says "License: (Creative Commons Zero, CC0)". OBJ+MTL files were converted with obj2gltf, then rescaled, centred and turned 180 degrees with gltf-transform.

### Extra: server unit (`models/server-tower.glb`)

| File | What | W x H x D (m) | Size |
|---|---|---|---|
| `models/server-tower.glb` | "Hi-Tech Sci-Fi computer/server tower": a dark metal box with vent grilles, a big orange fan on the front, and **emissive** light panels (diffuse, normal and emissive textures embedded as JPG, 1024x512). Use it in the **network closet** as the server/switch cabinet, or set scale y to about 1.8 for a full rack. The fan face is the front (+Z). 134 tris. | 0.95 x 1.0 x 0.49 | 344 KB |

Source: Nobiax / yughues, "Free Hi-Tech Sci-Fi IT thing". <https://opengameart.org/content/free-hi-tech-sci-fi-it-thing>, licence field **CC0**. The bundled `readme.txt` says "CC0 1.0 Universal (CC0 1.0) Public Domain Dedication". The medium-LOD OBJ was converted with obj2gltf. The TGA textures were converted to JPG and attached with gltf-transform (metallic 0.4, roughness 0.55).

### Placement notes (checked visually in a three.js viewer)
- At their default scale, the desk, chair, monitor, laptop and characters all face +Z, so the user side of the desk is +Z.
- Characters sitting: play `SitDown` with `clampWhenFinished`. At its last frame the character is seated with its hips about 0.45 m up and its feet on the floor. Put the character root about 0.1 to 0.15 m in front (+Z) of the `chair-desk` origin, facing the same way as the chair.
- `wall-doorway.glb`: the door opening is **not centred** in the 2 m wall piece. It sits left of centre when you look from +Z. Line up `doorway.glb` (door leaf + frame, 0.97 m wide) by eye, or just use `doorway.glb` on its own in a gap between `wall-half` pieces.
- Walls are 2.58 m tall and 0.1 m thick (window and doorway pieces are 0.18 m thick), with their faces along X.

**Not available as a model** (build with primitives): a proper 19-inch rack / network switch (`server-tower` is the stand-in), desk phone, whiteboard, badge reader, CCTV camera. Primitive suggestions: rack = 0.6 x 2.0 x 1.0 m dark box with emissive LED strips; whiteboard = 1.8 x 1.2 m white plane in a grey frame; desk phone = 0.2 x 0.06 x 0.2 m dark box plus a handset capsule. Stand-ins from this kit: `speaker-small` for a network box or PC tower, `television-modern` for a wall monitor.

## Audio (`audio/`), all MP3 mono 44.1 kHz (MP3 chosen so Safari plays everything)

| File | Length | What | Source |
|---|---|---|---|
| `audio/ui-click.mp3` | 0.09 s | soft UI click | Kenney Interface Sounds `click_001` |
| `audio/ui-select.mp3` | 0.04 s | select blip | Kenney Interface Sounds `select_001` |
| `audio/ui-open.mp3` | 0.14 s | panel open | Kenney Interface Sounds `open_001` |
| `audio/ui-close.mp3` | 0.14 s | panel close | Kenney Interface Sounds `close_001` |
| `audio/tick.mp3` | 0.04 s | tick (timer, hover) | Kenney Interface Sounds `tick_001` |
| `audio/switch-1.mp3` | 0.61 s | switch / button clunk | Kenney Interface Sounds `switch_001` |
| `audio/switch-2.mp3` | 0.49 s | switch / button clunk 2 | Kenney Interface Sounds `switch_004` |
| `audio/toggle.mp3` | 0.13 s | toggle | Kenney Interface Sounds `toggle_001` |
| `audio/confirm.mp3` | 0.28 s | confirm chime | Kenney Interface Sounds `confirmation_001` |
| `audio/confirm-2.mp3` | 0.53 s | confirm chime (longer) | Kenney Interface Sounds `confirmation_002` |
| `audio/error.mp3` | 0.50 s | error / denied | Kenney Interface Sounds `error_006` |
| `audio/error-2.mp3` | 0.13 s | short error buzz | Kenney Interface Sounds `error_008` |
| `audio/notify.mp3` | 0.49 s | notification / question ping | Kenney Interface Sounds `question_001` |
| `audio/door-open.mp3` | 1.0 s | door opening | qubodup, Door Open/Close Set `DoorOpen01` |
| `audio/door-close.mp3` | 1.0 s | door closing | qubodup, Door Open/Close Set `DoorClose01` |
| `audio/door-creak.mp3` | 0.43 s | short door/hinge | rubberduck, 100 CC0 metal and wood SFX `door_open_01` |
| `audio/lock-latch.mp3` | 0.73 s | lock / latch clunk (network closet) | rubberduck `lock_open_01` |
| `audio/cabinet-open.mp3` | 1.15 s | metal cabinet/rack door open | rubberduck `metal_open_01` |
| `audio/cabinet-close.mp3` | 0.86 s | metal cabinet/rack door close | rubberduck `metal_close_01` |
| `audio/keys-jingle.mp3` | 0.40 s | keys jingle | rubberduck `keys_01` |
| `audio/typing-loop.mp3` | 5.9 s | steady keyboard typing (loopable) | Unicae Games, Keyboard Soundpack 1 `generated-004_medium` |
| `audio/typing-burst.mp3` | 5.0 s | human typing burst (fades out) | Unicae Games `human_vel-003` (trimmed) |
| `audio/keypress-001.mp3`, `keypress-005.mp3`, `keypress-010.mp3` | 0.25 s | single key presses | Unicae Games single keys |
| `audio/phone-ring.mp3` | 6.0 s | electronic desk-phone trill, 2 rings (loopable) | **generated** for this project (ffmpeg), CC0 |
| `audio/alarm-beep.mp3` | 1.2 s | 4 fast high beeps (alert) | **generated** for this project, CC0 |
| `audio/badge-accept.mp3` | 0.45 s | two-tone badge-reader accept chirp | **generated** for this project, CC0 |

Audio sources and licences:
- Kenney, Interface Sounds (1.0). <https://opengameart.org/content/interface-sounds> (Kenney's own upload, licence field **CC0**). The pack's `License.txt` says "Creative Commons Zero, CC0".
- qubodup, Door Open, Door Close Set. <https://opengameart.org/content/door-open-door-close-set>, licence field **CC0**.
- rubberduck, 100 CC0 metal and wood SFX. <https://opengameart.org/content/100-cc0-metal-and-wood-sfx>, licence field **CC0**.
- Unicae Games (inconsequentialist), Keyboard Soundpack 1. <https://opengameart.org/content/keyboard-soundpack-1-typing-and-single-keystrokes>, licence field **CC0** (readme: "Free to use however you like").

## HDRI (`hdri/`)

| File | What | Size |
|---|---|---|
| `hdri/office_small_empty_room_3_1k.hdr` | Poly Haven "Small Empty Room 3": a small empty office room with an LED panel ceiling, white walls and a wooden floor. 1k equirect Radiance HDR. Use it as `<Environment files="/assets/hdri/office_small_empty_room_3_1k.hdr" />` for reflections and ambient light. Keep `background` off and use your own room. | 1.5 MB |

Source: <https://polyhaven.com/a/small_empty_room_3> (via `https://api.polyhaven.com/files/small_empty_room_3`). Licence: **CC0**; all Poly Haven assets are CC0 (<https://polyhaven.com/license>).

## Textures (`textures/`), Poly Haven, 1k JPG, **CC0**

Each set has `_diff` (colour, sRGB), `_nor_gl` (OpenGL normal map, so use it directly in three.js) and `_rough` (roughness, linear). They tile seamlessly. One tile is about 1-2 m, so set `repeat` to the room size in metres divided by 1.5.

| Files | What | Source |
|---|---|---|
| `textures/laminate_floor_02_{diff,nor_gl,rough}_1k.jpg` | clean light-wood laminate floor | <https://polyhaven.com/a/laminate_floor_02> |
| `textures/plastered_wall_04_{diff,nor_gl,rough}_1k.jpg` | clean indoor painted plaster wall | <https://polyhaven.com/a/plastered_wall_04> |
| `textures/ceiling_interior_{diff,nor_gl,rough}_1k.jpg` | interior ceiling (tiles) | <https://polyhaven.com/a/ceiling_interior> |

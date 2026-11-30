# MediaPipe hand landmarker

These files let "Live op je hand" (`js/live-nails.js`) find the hand in the camera image on the visitor's own device.
They are served from this site, so the visitor's browser never asks Google for them.

| File | Source | SHA-256 |
|---|---|---|
| `vision_bundle.js` | npm `@mediapipe/tasks-vision` 1.2.3, `vision_bundle.mjs` (renamed, so every server sends it as JavaScript) | `fb0c02c296f44ce0cc324ba16bd646d8773eb4a7847db4019cc4d0430db7a9b5` |
| `wasm/vision_wasm_internal.js` | same package, `wasm/vision_wasm_internal.js` | `2aa5fd3fdd3d8208cd7587df0bb19fb6925c4ea16a76dd025aedc1f64d6a6309` |
| `wasm/vision_wasm_internal.wasm` | same package, `wasm/vision_wasm_internal.wasm` | `225bc06c0f51a9cf31fea0e9e0b0243e9e01fb5ef332cc1a7fa6656dbdfdaabf` |
| `hand_landmarker.task` | https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task | `fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1` |

- **Licence:** Apache-2.0 (Google), for the package and the model.
- **Integrity:** the package tarball matched the registry's integrity `sha512-sxJyfhbN…qWkNeQ==`.
- **Downloaded:** 30 November 2026, with the owner's permission.

**Usage log.** The bundle has a logger that posts usage statistics to `https://odml.pa.googleapis.com/v1/log` once a
minute. Those statistics are the task, its running mode and its timings, never images.

`js/live-nails.js` answers that request in the browser before MediaPipe loads, so it never leaves the device. The live
page's Content-Security-Policy (`connect-src`) blocks it as well.

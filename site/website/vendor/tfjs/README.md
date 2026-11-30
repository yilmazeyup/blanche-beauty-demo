# TensorFlow.js

These two files run NailNet (`js/nail-model.js`, the model in `vendor/nails`) on the phone's GPU through WebGL, for
"Live op je hand". They are served from this site, so the visitor's browser never asks anyone else for them.

| File | Source | SHA-256 |
|---|---|---|
| `tf-core.min.js` | npm `@tensorflow/tfjs-core` 4.22.0, `dist/tf-core.min.js` | `0924438788ff7da57b14d0f7c45a05d81611a5a4b52653da6d065e86d348757c` |
| `tf-backend-webgl.min.js` | npm `@tensorflow/tfjs-backend-webgl` 4.22.0, `dist/tf-backend-webgl.min.js` | `b41fcbb4aee7721af0cc77ecfede60b44ad4ed6d5782a8392b84f774f4359a45` |

- **Licence:** Apache-2.0 (Google).
- **Integrity:** both package tarballs matched the npm registry's integrity hashes.
- **Downloaded:** 30 November 2026, with the owner's permission.
- **Usage:** only the core and the WebGL backend are used, about 0.7 MB together. Only the `tf.*` functions are
  available, without the chained tensor methods.

/**
 * NailNet in the browser, on the phone's GPU with TensorFlow.js: the crop model finds the nail in the middle of a crop,
 * the nail finder finds every nail in the whole frame, and the nail check tells a nail the finder found on a finger from
 * a lamp, an eye or a logo it took for one.
 *
 * All three are trained in ml/nails and exported to vendor/nails (nailnet, finder and check: .json + .bin).
 * TensorFlow.js (vendor/tfjs, Apache-2.0) is served from this site, so nothing is fetched from anywhere else.
 *
 *   const model = await loadNailModel();         // null if this browser cannot run it
 *   const masks = await model.run([canvas, …]);  // per crop a Float32Array of SIZE × SIZE probabilities
 *   model.run(crops, { mirror: false })           // each crop once, for half the work (the camera)
 *
 *   const finder = await loadNailFinder();       // null if there is none or this browser cannot run it
 *   const { prob, dir, width, height } = await finder.run(canvas);  // the frame, scaled, its sides divisible by 16
 *
 *   const check = await loadNailCheck();         // null if there is none or this browser cannot run it
 *   const sure = await check.run([canvas, …]);   // per crop around a found nail: is it a nail on a finger (0–1)
 *
 * A crop is a SIZE × SIZE canvas around one nail, turned so the nail points up; the crop is about twice as long as the
 * nail, as in training (ml/nails/common.py, standard_crop). The finder's answer per pixel: the probability of a nail
 * (prob, width × height) and, where there is one, the direction from its cuticle to its free edge (dir, x and y per
 * pixel, not of unit length). ml/nails/finder.py turns it into nails; js/live-nails.js does the same.
 */

const VENDOR = new URL('../vendor/', import.meta.url);

function script(src) {
  return new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = src;
    el.async = false;
    el.onload = resolve;
    el.onerror = () => reject(new Error(`could not load ${src}`));
    document.head.append(el);
  });
}

let ready = null;
function tfjs() {
  ready ??= (async () => {
    if (!window.tf?.conv2d) {
      await script(new URL('tfjs/tf-core.min.js', VENDOR).href);
      await script(new URL('tfjs/tf-backend-webgl.min.js', VENDOR).href);
    }
    const tf = window.tf;
    if (!(await tf.setBackend('webgl'))) throw new Error('no WebGL');
    await tf.ready();
    tf.env().set('WEBGL_PACK', true);
    // TF.js keeps every freed GPU texture for reuse, one set per tensor shape: with the finder's three frame sizes that
    // grew to 1.6 GB on a Mac (22 December 2026), too much for a phone. Above 256 MB a freed texture is deleted instead;
    // the same runs took as long.
    tf.env().set('WEBGL_DELETE_TEXTURE_THRESHOLD', 256 * 1024 * 1024);
    // Not WEBGL_USE_SHAPES_UNIFORMS: with it (TF.js 4.22) the finder answers 0 everywhere on frames of 352 × 192 and
    // 464 × 256 (checked against PyTorch, 22 December 2026). The crop model keeps to two batch sizes instead (CHUNK).
    return tf;
  })();
  return ready;
}

/** The network of a manifest and its weights (ml/nails/export.py): forward(x), x of N × H × W × 3 in [-1, 1]. */
async function network(name) {
  const tf = await tfjs();
  const [manifest, buffer] = await Promise.all([
    fetch(new URL(`nails/${name}.json`, VENDOR)).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`no ${name}`)))),
    fetch(new URL(`nails/${name}.bin`, VENDOR)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`no ${name} weights`)))),
  ]);
  const all = new Float32Array(buffer);
  const layers = {};
  for (const l of manifest.layers) {
    const size = l.shape.reduce((a, b) => a * b, 1);
    layers[l.name] = {
      ...l,
      w: tf.tensor(all.subarray(l.offset, l.offset + size), l.shape),
      b: tf.tensor1d(all.subarray(l.bias, l.bias + l.shape[l.op === 'depthwise' ? 2 : 3])),
    };
  }
  const step = (x, layer) => {
    const l = layers[layer];
    const y = l.op === 'depthwise' ? tf.depthwiseConv2d(x, l.w, l.stride, l.pad) : tf.conv2d(x, l.w, l.stride, l.pad);
    const z = tf.add(y, l.b);
    return l.relu === false ? z : tf.relu(z);
  };
  const sep = (x, layer) => step(step(x, `${layer}.dw`), `${layer}.pw`);
  const up = (x) => tf.image.resizeBilinear(x, [x.shape[1] * 2, x.shape[2] * 2], false, true);
  const forward = (x) => {
    const x1 = sep(step(x, 'stem'), 'e1');
    const x2 = sep(sep(x1, 'e2.0'), 'e2.1');
    const x3 = sep(sep(x2, 'e3.0'), 'e3.1');
    const x4 = sep(sep(x3, 'e4.0'), 'e4.1');
    const x5 = sep(sep(x4, 'e5.0'), 'e5.1');
    let y = sep(tf.concat([up(x5), x4], 3), 'd4');
    y = sep(tf.concat([up(y), x3], 3), 'd3');
    y = sep(tf.concat([up(y), x2], 3), 'd2');
    y = sep(tf.concat([up(y), x1], 3), 'd1');
    return step(y, 'head');
  };
  // the nail check (ml/nails/model.py NailCheck): the encoder alone, its mean over the crop, one logit
  const check = (x) => {
    let y = sep(step(x, 'stem'), 'e1');
    for (const e of ['e2', 'e3', 'e4', 'e5']) y = sep(sep(y, `${e}.0`), `${e}.1`);
    return step(tf.mean(y, [1, 2], true), 'head');
  };
  return { tf, manifest, forward, check };
}

/**
 * The crop model runs on batches of CHUNK crops, the last one filled up with copies of its first crop (whose answers
 * are dropped). WebGL compiles every program of the network anew for each new batch size: a stall of a second for most
 * sizes and of six seconds for some (7, 20 and 40 crops on a Mac, 22 December 2026), while with the nail finder the
 * number of nails changes from frame to frame. So there are only two sizes, CHUNK on the camera and twice that on a
 * photo (each crop and its mirror image), both compiled on loading.
 */
const CHUNK = 5;

let loading = null;
/** The crop model, loaded once per page: TensorFlow.js, the layer list and the weights. Resolves to null on failure. */
export function loadNailModel() {
  if (!loading) {
    loading = (async () => {
      const { tf, manifest, forward } = await network('nailnet');
      const SIZE = manifest.size;

      /**
       * Probabilities (0–1) of SIZE × SIZE per crop; the crops are canvases (or anything tf.browser.fromPixels reads).
       * With mirror (the default), each crop and its mirror image are run and the two answers averaged: about a point
       * of IoU better than the crop alone, for twice the work (ml/nails/model.py predict does the same).
       */
      async function run(crops, { mirror = true } = {}) {
        if (!crops.length) return [];
        const outs = [];
        for (let i = 0; i < crops.length; i += CHUNK) {
          const part = crops.slice(i, i + CHUNK);
          const batched = part.concat(Array(CHUNK - part.length).fill(part[0]));
          outs.push(tf.tidy(() => {
            // tfjs-core alone has no chained methods (x.div): only the tf.* functions.
            const pixels = tf.cast(tf.stack(batched.map((c) => tf.browser.fromPixels(c, 3))), 'float32');
            const batch = tf.sub(tf.div(pixels, 127.5), 1);
            if (!mirror) return tf.sigmoid(forward(batch));
            // Each crop and its mirror image in one batch; the mirrored answer is flipped back and the two averaged.
            const both = tf.sigmoid(forward(tf.concat([batch, tf.reverse(batch, 2)], 0)));
            const [plain, mirrored] = tf.split(both, 2, 0);
            return tf.div(tf.add(plain, tf.reverse(mirrored, 2)), 2);
          }));
        }
        const data = await Promise.all(outs.map((t) => t.data()));
        outs.forEach((t) => t.dispose());
        const n = SIZE * SIZE;
        return crops.map((_, i) => data[Math.floor(i / CHUNK)].subarray((i % CHUNK) * n, ((i % CHUNK) + 1) * n));
      }

      /** The logits of a fixed input, to compare with what PyTorch gave on export (manifest.check). */
      function logitsOf(input) {
        return tf.tidy(() => forward(tf.tensor(input, [1, SIZE, SIZE, 3])).dataSync());
      }

      // Warm up both ways once, so the first real frame does not wait for the GPU programs to compile.
      const blank = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE });
      await run([blank]);
      await run([blank], { mirror: false });
      return { size: SIZE, run, logitsOf, manifest };
    })().catch((error) => {
      console.warn('NailNet is not available; the nails are drawn without it.', error);
      return null;
    });
  }
  return loading;
}

let checking = null;
/**
 * The nail check, loaded once per page; null when the site has none or this browser cannot run it. Its run(crops) gives
 * per crop (manifest.size × manifest.size pixels of manifest.context nail lengths around a nail the finder found, the
 * nail pointing up) the probability that it is a nail at the end of a finger, not a lamp, an eye or a logo.
 */
export function loadNailCheck() {
  if (!checking) {
    checking = (async () => {
      const { tf, manifest, check } = await network('check');
      const SIZE = manifest.size;

      async function run(crops) {
        if (!crops.length) return [];
        const outs = [];
        for (let i = 0; i < crops.length; i += CHUNK) {
          const part = crops.slice(i, i + CHUNK);
          const batched = part.concat(Array(CHUNK - part.length).fill(part[0]));
          outs.push(tf.tidy(() => {
            const pixels = tf.cast(tf.stack(batched.map((c) => tf.browser.fromPixels(c, 3))), 'float32');
            return tf.sigmoid(check(tf.sub(tf.div(pixels, 127.5), 1)));
          }));
        }
        const data = await Promise.all(outs.map((t) => t.data()));
        outs.forEach((t) => t.dispose());
        return crops.map((_, i) => data[Math.floor(i / CHUNK)][i % CHUNK]);
      }

      const blank = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE });
      await run([blank]);
      return { size: SIZE, context: manifest.context, run, manifest };
    })().catch((error) => {
      console.warn('The nail check is not available; nails the finder finds are not painted.', error);
      return null;
    });
  }
  return checking;
}

let finding = null;
/**
 * The nail finder, loaded once per page; null when the site has none or this browser cannot run it. Its run(canvas)
 * answers for the whole canvas, whose sides must be divisible by 16 (the network halves the image four times).
 */
export function loadNailFinder() {
  if (!finding) {
    finding = (async () => {
      const { tf, manifest, forward } = await network('finder');

      async function run(canvas) {
        const { width, height } = canvas;
        const out = tf.tidy(() => {
          const pixels = tf.cast(tf.browser.fromPixels(canvas, 3), 'float32');
          const logits = forward(tf.expandDims(tf.sub(tf.div(pixels, 127.5), 1), 0));
          const [nail, direction] = tf.split(logits, [1, 2], 3);
          return [tf.sigmoid(nail), direction];
        });
        const [prob, dir] = await Promise.all(out.map((t) => t.data()));
        out.forEach((t) => t.dispose());
        return { prob, dir, width, height };
      }

      /** The logits of a fixed input, to compare with what PyTorch gave on export (manifest.check). */
      function logitsOf(input, height, width) {
        return tf.tidy(() => forward(tf.tensor(input, [1, height, width, 3])).dataSync());
      }

      return { run, logitsOf, manifest, sides: manifest.sides ?? [256, 128] };
    })().catch((error) => {
      console.warn('The nail finder is not available; nails are found from the hand alone.', error);
      return null;
    });
  }
  return finding;
}

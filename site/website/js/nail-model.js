/**
 * NailNet in the browser: finds the nail in the middle of a crop, on the phone's GPU with TensorFlow.js.
 *
 * The network is trained in ml/nails and exported to vendor/nails (nailnet.json + nailnet.bin). TensorFlow.js
 * (vendor/tfjs, Apache-2.0) is served from this site, so nothing is fetched from anywhere else.
 *
 *   const model = await loadNailModel();         // null if this browser cannot run it
 *   const masks = await model.run([canvas, …]);  // per crop a Float32Array of SIZE × SIZE probabilities
 *   model.run(crops, { mirror: false })           // each crop once, for half the work (the camera)
 *
 * A crop is a SIZE × SIZE canvas around one nail, turned so the nail points up; the crop is twice as long as the
 * nail, as in training (ml/nails/common.py, standard_crop).
 */

const VENDOR = new URL('../vendor/', import.meta.url);
let loading = null;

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

async function tfjs() {
  if (!window.tf?.conv2d) {
    await script(new URL('tfjs/tf-core.min.js', VENDOR).href);
    await script(new URL('tfjs/tf-backend-webgl.min.js', VENDOR).href);
  }
  const tf = window.tf;
  if (!(await tf.setBackend('webgl'))) throw new Error('no WebGL');
  await tf.ready();
  tf.env().set('WEBGL_PACK', true);
  return tf;
}

/** The model, loaded once per page: TensorFlow.js, the layer list and the weights. Resolves to null on failure. */
export function loadNailModel() {
  if (!loading) {
    loading = (async () => {
      const tf = await tfjs();
      const [manifest, buffer] = await Promise.all([
        fetch(new URL('nails/nailnet.json', VENDOR)).then((r) => (r.ok ? r.json() : Promise.reject(new Error('no model')))),
        fetch(new URL('nails/nailnet.bin', VENDOR)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('no weights')))),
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
      const SIZE = manifest.size;

      const step = (x, name) => {
        const l = layers[name];
        const y = l.op === 'depthwise' ? tf.depthwiseConv2d(x, l.w, l.stride, l.pad) : tf.conv2d(x, l.w, l.stride, l.pad);
        const z = tf.add(y, l.b);
        return l.relu === false ? z : tf.relu(z);
      };
      const sep = (x, name) => step(step(x, `${name}.dw`), `${name}.pw`);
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

      /**
       * Probabilities (0–1) of SIZE × SIZE per crop; the crops are canvases (or anything tf.browser.fromPixels reads).
       * With mirror (the default), each crop and its mirror image are run and the two answers averaged: about a point
       * of IoU better than the crop alone, for twice the work (ml/nails/model.py predict does the same).
       */
      async function run(crops, { mirror = true } = {}) {
        if (!crops.length) return [];
        const out = tf.tidy(() => {
          // tfjs-core alone has no chained methods (x.div): only the tf.* functions.
          const pixels = tf.cast(tf.stack(crops.map((c) => tf.browser.fromPixels(c, 3))), 'float32');
          const batch = tf.sub(tf.div(pixels, 127.5), 1);
          if (!mirror) return tf.sigmoid(forward(batch));
          // Each crop and its mirror image in one batch; the mirrored answer is flipped back and the two averaged.
          const both = tf.sigmoid(forward(tf.concat([batch, tf.reverse(batch, 2)], 0)));
          const [plain, mirrored] = tf.split(both, 2, 0);
          return tf.div(tf.add(plain, tf.reverse(mirrored, 2)), 2);
        });
        const data = await out.data();
        out.dispose();
        const n = SIZE * SIZE;
        return crops.map((_, i) => data.subarray(i * n, (i + 1) * n));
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

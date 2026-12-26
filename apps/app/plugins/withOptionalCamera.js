// "Live op je hand" uses the camera (android.permission.CAMERA in app.json). Google Play reads that permission as "this
// app needs a camera" and would hide Blanche from tablets and phones without one; the rest of the app works there, so
// this says the camera is welcome but not required.
const { withAndroidManifest } = require('expo/config-plugins');

const FEATURES = ['android.hardware.camera', 'android.hardware.camera.autofocus'];

module.exports = function withOptionalCamera(config) {
  return withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults.manifest;
    const features = (manifest['uses-feature'] ??= []);
    for (const name of FEATURES) {
      const known = features.find((f) => f.$['android:name'] === name);
      if (known) known.$['android:required'] = 'false';
      else features.push({ $: { 'android:name': name, 'android:required': 'false' } });
    }
    return mod;
  });
};

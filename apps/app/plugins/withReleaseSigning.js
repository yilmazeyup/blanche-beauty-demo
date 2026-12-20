// Signs the Android release build (the .aab for Google Play) with Blanche's upload key, when that key is on this
// computer. The android/ folder is generated (`npx expo prebuild`), so the signing goes in here instead of by hand.
//
// The key and its passwords never go into git: they live in apps/app/store/play/signing/ (git-ignored, see the
// README there), in `upload.properties`:
//   storeFile=upload-key.jks          (next to the properties file, or an absolute path)
//   storePassword=…
//   keyAlias=blanche-upload
//   keyPassword=…
// BLANCHE_SIGNING=/some/other/upload.properties points elsewhere. Without the file, the release build keeps the
// template's debug signing, which Google Play refuses, so nothing can be uploaded by mistake.
const { withAppBuildGradle } = require('expo/config-plugins');
const path = require('node:path');

const MARK = '// Blanche: release signing (plugins/withReleaseSigning.js)';

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (mod) => {
    let gradle = mod.modResults.contents;
    if (gradle.includes(MARK)) return mod;
    const fallback = path.join(mod.modRequest.projectRoot, 'store', 'play', 'signing', 'upload.properties');
    const block = `
${MARK}
def blancheSigning = new File(System.getenv('BLANCHE_SIGNING') ?: ${JSON.stringify(fallback)})
def blancheKey = new Properties()
if (blancheSigning.exists()) blancheSigning.withInputStream { blancheKey.load(it) }
`;
    // Read the properties before `android { … }`, add a `release` signing config, and let the release build type use it.
    gradle = gradle.replace(/\nandroid\s*\{/, `${block}\nandroid {`);
    gradle = gradle.replace(
      /signingConfigs\s*\{/,
      `signingConfigs {
        if (blancheSigning.exists()) {
            release {
                def keyFile = new File(blancheKey.getProperty('storeFile'))
                storeFile(keyFile.isAbsolute() ? keyFile : new File(blancheSigning.parentFile, blancheKey.getProperty('storeFile')))
                storePassword(blancheKey.getProperty('storePassword'))
                keyAlias(blancheKey.getProperty('keyAlias'))
                keyPassword(blancheKey.getProperty('keyPassword'))
            }
        }`,
    );
    gradle = gradle.replace(
      /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/,
      `$1signingConfig(blancheSigning.exists() ? signingConfigs.release : signingConfigs.debug)`,
    );
    mod.modResults.contents = gradle;
    return mod;
  });
};

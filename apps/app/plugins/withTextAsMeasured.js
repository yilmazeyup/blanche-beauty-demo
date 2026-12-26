// Android 15 draws text a little wider than React Native 0.88 measures it (TextView's useBoundsForWidth, on for every app
// that targets Android 15 or later). Letters that reach past their own width, as in Arabic, then no longer fit the line
// they were measured for, and the last word drops out of sight: "فن الأظافر" became "فن". This draws them as measured.
const { AndroidConfig, withAndroidStyles } = require('expo/config-plugins');

const STYLE = { name: 'BlancheText', parent: 'Widget.AppCompat.TextView' };

module.exports = function withTextAsMeasured(config) {
  return withAndroidStyles(config, (mod) => {
    const set = (parent, name, value) => {
      mod.modResults = AndroidConfig.Styles.assignStylesValue(mod.modResults, { add: true, parent, name, value });
    };
    set(STYLE, 'android:useBoundsForWidth', 'false');
    set(STYLE, 'android:shiftDrawingOffsetForStartOverhang', 'false');
    set(AndroidConfig.Styles.getAppThemeGroup(), 'android:textViewStyle', `@style/${STYLE.name}`);
    return mod;
  });
};

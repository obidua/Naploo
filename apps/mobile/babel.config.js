module.exports = function (api) {
  api.cache(true);
  return {
    // babel-preset-expo (SDK 54) auto-adds react-native-worklets/plugin when
    // react-native-worklets is installed — do NOT add it manually or it gets
    // transformed twice and the app crashes on launch with
    // "Cannot read property 'S' of undefined".
    presets: ['babel-preset-expo'],
  };
};

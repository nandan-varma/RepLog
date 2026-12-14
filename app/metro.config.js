const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// expo-sqlite's web build loads its SQLite WebAssembly file as an asset.
config.resolver.assetExts.push('wasm');

module.exports = config;

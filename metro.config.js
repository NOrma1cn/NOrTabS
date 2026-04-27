const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Enable caching for faster subsequent builds
config.cache = true;
config.maxWorkers = 0; // Use all available CPU cores

// Performance optimizations
config.resolver.unstable_enableSymlinks = true;
config.resolver.unstable_enablePackageExports = true;
config.resolver.unstable_conditionNames = ['require', 'react', 'react-native', 'asset'];

// Enable source map caching
config.transformer.unstable_allowRequireContext = true;

module.exports = config;

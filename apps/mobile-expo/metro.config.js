const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");
const { createDomBootstrapMiddleware } = require("../../scripts/expo-dom-bootstrap.cjs");
const { withDomExportCompatibility } = require("../../scripts/expo-dom-export.cjs");
const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "../..");
if (process.argv.slice(2).includes('start')) {
  require('../../scripts/watch-widget-previews.mjs').watchWidgetPreviews();
}
const config = getDefaultConfig(projectRoot);
// Include 'bin' for generated ./metro-assets/**/*.bin aliases (kept outside public/
// so Expo DOM export does not copy them into www.bundle, while Android keeps them in res/raw).
config.resolver.assetExts = [...new Set([...config.resolver.assetExts, 'glb', 'hdr', 'woff2', 'bin', 'wasm'])];
config.serializer.customSerializer = withDomExportCompatibility(config.serializer.customSerializer);
if (process.env.WBR_METRO_CACHE) {
  const { FileStore } = require('metro-cache');
  config.cacheStores = [new FileStore({ root: process.env.WBR_METRO_CACHE })];
}
// Only the Mac internal archive uses this transformer. Do not persist a
// transformed credential or reuse a cached console after a token rotation.
if (process.env.WBR_MAC_AB_INTERNAL === '1') {
  config.transformer.babelTransformerPath = require.resolve('../../scripts/ios-release/ab-transformer.cjs');
  config.cacheStores = [];
}
const originalEnhanceMiddleware = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, server) =>
  createDomBootstrapMiddleware(
    originalEnhanceMiddleware ? originalEnhanceMiddleware(middleware, server) : middleware,
  );
// Expo's DOM transform contains absolute entry paths. Do not reuse another
// checkout's transformed module when moving between drives / Git worktrees.
config.cacheVersion = `world-blessing:${workspaceRoot}`;
config.watchFolders = [workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.join(projectRoot, "node_modules"),
  path.join(workspaceRoot, "node_modules"),
];
const originalResolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, name, platform) => {
  // noble 1.x's browser alias adds .js to an export that Metro then warns about.
  // Select its browser-safe crypto shim explicitly; never bundle node:crypto.
  if (name === "@noble/hashes/crypto" || name === "@noble/hashes/crypto.js")
    return {
      type: "sourceFile",
      filePath: path.join(
        path.dirname(require.resolve("@noble/hashes/sha256")),
        "crypto.js",
      ),
    };
  if (name === "@dimforge/rapier3d-simd")
    return {
      type: "sourceFile",
      filePath: path.join(
        path.dirname(require.resolve("@dimforge/rapier3d-simd/package.json")),
        "rapier.js",
      ),
    };
  if (/^react(?:\/|$)|^react-dom(?:\/|$)/.test(name))
    return {
      type: "sourceFile",
      filePath: require.resolve(name, { paths: [projectRoot] }),
    };
  return originalResolve
    ? originalResolve(context, name, platform)
    : context.resolveRequest(context, name, platform);
};
module.exports = config;

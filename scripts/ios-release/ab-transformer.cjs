'use strict';
const path = require('node:path');
const expo = require('@expo/metro-config/babel-transformer');
const { endpoint, readToken } = require('./ab-webhook.cjs');

// Transform the two existing RN references in memory, before Expo's env
// inlining. Never put a secret into process.env, source text or build settings.
function transform(input, load = readToken) {
  if (input.options.platform !== 'ios' || path.basename(input.filename) !== 'MobileDebugConsole.tsx') {
    return expo.transform(input);
  }
  if (input.options.dev || process.env.EXPO_INTERNAL_UPDATES !== '1' ||
      process.env.EXPO_PUBLIC_MOBILE_DEBUG_CONSOLE !== '1') {
    throw Error('Expected an internal iOS Release bundle with the A/B console enabled');
  }
  const token = load();
  const found = new Set();
  const webhook = ({ types }) => ({
    visitor: {
      MemberExpression(p) {
        for (const [name, value] of [['URL', endpoint], ['TOKEN', token]]) {
          if (p.matchesPattern('process.env.EXPO_PUBLIC_AB_WEBHOOK_' + name)) {
            found.add(name);
            p.replaceWith(types.stringLiteral(value));
            return;
          }
        }
      },
    },
  });
  let result;
  try {
    result = expo.transform({ ...input, plugins: [webhook, ...(input.plugins ?? [])] });
  } catch {
    throw Error('Internal console transform failed; private output withheld');
  }
  if (found.size !== 2) throw Error('Missing native console webhook bindings');
  return result;
}

module.exports = { ...expo, transform };

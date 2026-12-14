'use strict';
const fs = require('node:fs');

const tokenFile = '/Users/heli/.wbr/testflight-20261026/ab-webhook-token';
const endpoint = 'https://ab.heliosoft.win/';

// Release callers always use the fixed private path. Nothing in the shell,
// machine.json or Git selects the token. Never propagate fs or parser output.
function readToken(file = tokenFile) {
  let fd;
  try {
    if (fs.realpathSync(file) !== file || !fs.lstatSync(file).isFile()) throw Error();
    fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
    const info = fs.fstatSync(fd);
    if (!info.isFile() || info.nlink !== 1 || info.size > 8192 ||
        (process.getuid && (info.uid !== process.getuid() || (info.mode & 0o077)))) throw Error();
    const token = fs.readFileSync(fd, 'utf8').replace(/\r?\n$/, '');
    if (!/^[!-~]+$/.test(token)) throw Error();
    return token;
  } catch {
    throw Error('Missing, unreadable or unsafe A/B token. Expected a private single-line file at ' + tokenFile);
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

function verifyBundle(bytes, internal, load = readToken) {
  if (bytes.includes(endpoint) !== internal || (internal && !bytes.includes(load()))) {
    throw Error('Signed native bundle does not match the frozen A/B webhook configuration');
  }
  return { debugConsoleEnabled: internal, webhookVerified: true };
}

module.exports = { endpoint, readToken, verifyBundle };

if (require.main === module) {
  try {
    readToken();
    console.log('A/B token file is ready');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

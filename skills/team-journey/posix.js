'use strict';
// A repo-relative path is stored and compared with "/", as records and git write it, on every OS.
const path = require('node:path');

const toPosix = (rel) => rel.split(path.sep).join('/');
const relPosix = (from, to) => toPosix(path.relative(from, to));

module.exports = { relPosix };

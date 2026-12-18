'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { relPosix } = require('../../skills/team-journey/posix.js');

// The product path takes native paths, so a Windows input is only exercised on Windows CI.
test('relPosix: the native relative path, with "/"', () => {
  const rel = relPosix(path.join('a', 'b'), path.join('a', 'b', 'c', 'd.md'));
  assert.strictEqual(rel, 'c/d.md');
  assert.ok(!rel.includes('\\'));
});

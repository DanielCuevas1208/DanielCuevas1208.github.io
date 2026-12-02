import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { writeCompactEffectJson, normalizeEffectFile, readJson } from './lib.mjs';
import { isGlobalCourseAvailable } from './course-policy.mjs';

test('Global course policy admits Funabashi 2400m (11404) and other NAR/JRA tracks, excludes tracks 116 and 117', () => {
  assert.equal(isGlobalCourseAvailable(11404), true);
  assert.equal(isGlobalCourseAvailable(11401), true);
  assert.equal(isGlobalCourseAvailable(11403), true);
  assert.equal(isGlobalCourseAvailable(10202), true);
  assert.equal(isGlobalCourseAvailable(10403), true);
  assert.equal(isGlobalCourseAvailable(11001), true);
  assert.equal(isGlobalCourseAvailable(11612), false);
  assert.equal(isGlobalCourseAvailable(11703), false);
});

test('writeCompactEffectJson writes valid schema-v1 compact-per-row JSON', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uma-compact-test-'));
  try {
    const file = path.join(dir, 'runner.json');
    const payload = normalizeEffectFile({
      server: 'jp',
      courseId: 11404,
      style: 'runner',
      generatedAt: '2026-12-01T00:00:00.000Z',
      profile: { courseSource: 'umalator-simulation' },
      skills: [
        { id: 200331, expectedEffect: 1.76, source: 'umalator-simulation' },
        { id: 900201, expectedEffect: 0.22, source: 'umalator-simulation' },
      ],
    });
    writeCompactEffectJson(file, payload);
    const raw = fs.readFileSync(file, 'utf8');
    const parsed = readJson(file);
    assert.deepEqual(parsed, payload);
    assert.ok(raw.includes('{"id":200331,'), 'each skill row is serialized on one compact line');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

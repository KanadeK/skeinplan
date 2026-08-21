import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { validateProject, validateStash } from '../src/contract.js';
import { readJsonFile } from '../src/io.js';

function validStash() {
  return {
    version: 1,
    lots: [
      {
        id: 'harbour-blue-73g',
        name: 'Harbour blue merino remainder',
        yarn_id: 'north-mill-220',
        remaining_grams: 73,
        label_grams: 100,
        label_meters: 220,
        fibers: { wool: 100 },
        care: 'hand-wash',
        color_family: 'blue',
        dye_lot: 'A17'
      }
    ]
  };
}

function validProject() {
  return {
    version: 1,
    name: 'Textured weekend wrap',
    required_meters: 440,
    safety_margin_percent: 10,
    density: {
      target_meters_per_100g: 220,
      tolerance_percent: 12
    },
    allowed_fibers: ['wool', 'alpaca'],
    forbidden_fibers: ['mohair'],
    allowed_care: ['hand-wash'],
    combination_policy: 'same_color_family',
    max_lots: 4
  };
}

test('accepts a valid stash and project', () => {
  assert.deepEqual(validateStash(validStash()), validStash());
  assert.deepEqual(validateProject(validProject()), validProject());
});

test('rejects unknown stash and lot fields', () => {
  assert.throws(
    () => validateStash({ ...validStash(), typo: true }),
    /stash has unknown field "typo"/
  );
  const stash = validStash();
  stash.lots[0].metres = 10;
  assert.throws(
    () => validateStash(stash),
    /stash\.lots\[0\] has unknown field "metres"/
  );
});

test('rejects duplicate IDs and malformed IDs', () => {
  const duplicate = validStash();
  duplicate.lots.push({ ...duplicate.lots[0] });
  assert.throws(() => validateStash(duplicate), /duplicate lot id/);

  const malformed = validStash();
  malformed.lots[0].id = 'Not safe';
  assert.throws(() => validateStash(malformed), /stash\.lots\[0\]\.id/);
});

test('requires positive measurements and exactly 100 percent fibre', () => {
  const badWeight = validStash();
  badWeight.lots[0].remaining_grams = 0;
  assert.throws(() => validateStash(badWeight), /remaining_grams must be greater than 0/);

  const badFiber = validStash();
  badFiber.lots[0].fibers = { wool: 80, alpaca: 10 };
  assert.throws(() => validateStash(badFiber), /fibers must total 100/);
});

test('rejects unknown project fields and invalid combination limits', () => {
  assert.throws(
    () => validateProject({ ...validProject(), maybe: true }),
    /project has unknown field "maybe"/
  );
  assert.throws(
    () => validateProject({ ...validProject(), max_lots: 5 }),
    /max_lots must be an integer from 1 to 4/
  );
  assert.throws(
    () => validateProject({ ...validProject(), combination_policy: 'held-together' }),
    /combination_policy/
  );
});

test('rejects duplicate and overlapping project constraints', () => {
  assert.throws(
    () => validateProject({ ...validProject(), allowed_fibers: ['wool', 'wool'] }),
    /allowed_fibers contains duplicate value "wool"/
  );
  assert.throws(
    () => validateProject({ ...validProject(), forbidden_fibers: ['wool'] }),
    /both allowed_fibers and forbidden_fibers/
  );
});

test('rejects out-of-range margins and density tolerances', () => {
  assert.throws(
    () => validateProject({ ...validProject(), safety_margin_percent: 51 }),
    /safety_margin_percent must be from 0 to 50/
  );
  const project = validProject();
  project.density.tolerance_percent = -1;
  assert.throws(() => validateProject(project), /tolerance_percent must be from 0 to 50/);
});

test('reads a valid UTF-8 JSON document', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'skeinplan-contract-'));
  const path = join(directory, 'stash.json');
  try {
    await writeFile(path, JSON.stringify(validStash()), 'utf8');
    assert.deepEqual(await readJsonFile(path), validStash());
  } finally {
    await rm(directory, { recursive: true });
  }
});

test('rejects malformed and oversized JSON files', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'skeinplan-contract-'));
  try {
    const malformed = join(directory, 'malformed.json');
    await writeFile(malformed, '{', 'utf8');
    await assert.rejects(() => readJsonFile(malformed), /is not valid JSON/);

    const oversized = join(directory, 'oversized.json');
    await writeFile(oversized, ' '.repeat(1024 * 1024 + 1), 'utf8');
    await assert.rejects(() => readJsonFile(oversized), /exceeds the 1 MiB limit/);
  } finally {
    await rm(directory, { recursive: true });
  }
});


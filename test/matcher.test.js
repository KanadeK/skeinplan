import assert from 'node:assert/strict';
import test from 'node:test';

import { matchStash } from '../src/matcher.js';

function lot(id, availableMeters, overrides = {}) {
  const labelGrams = 100;
  const labelMeters = overrides.label_meters ?? 220;
  return {
    id,
    name: overrides.name ?? id,
    yarn_id: overrides.yarn_id ?? 'mill-220',
    remaining_grams: availableMeters * labelGrams / labelMeters,
    label_grams: labelGrams,
    label_meters: labelMeters,
    fibers: overrides.fibers ?? { wool: 100 },
    care: overrides.care ?? 'hand-wash',
    color_family: overrides.color_family ?? 'blue',
    dye_lot: overrides.dye_lot ?? 'A1'
  };
}

function project(overrides = {}) {
  return {
    version: 1,
    name: 'Test wrap',
    required_meters: 200,
    safety_margin_percent: 10,
    density: {
      target_meters_per_100g: 220,
      tolerance_percent: 10
    },
    allowed_fibers: ['wool', 'alpaca'],
    forbidden_fibers: ['mohair'],
    allowed_care: ['hand-wash'],
    combination_policy: 'mixed',
    max_lots: 4,
    ...overrides
  };
}

function stash(lots) {
  return { version: 1, lots };
}

test('calculates a safety-adjusted target and a feasible single-lot plan', () => {
  const result = matchStash(stash([lot('blue', 230)]), project());

  assert.equal(result.status, 'feasible');
  assert.equal(result.target_meters, 220);
  assert.equal(result.minimum_purchase_meters, 0);
  assert.equal(result.plans.length, 1);
  assert.equal(result.plans[0].total_available_meters, 230);
  assert.equal(result.plans[0].remaining_after_plan_meters, 10);
  assert.deepEqual(result.plans[0].lots.map(({ id, use_meters }) => ({ id, use_meters })), [
    { id: 'blue', use_meters: 220 }
  ]);
});

test('rejects lots by density, fibre, forbidden fibre, and care', () => {
  const result = matchStash(
    stash([
      lot('too-thick', 300, { label_meters: 150 }),
      lot('cotton', 300, { fibers: { cotton: 100 } }),
      lot('fuzzy', 300, { fibers: { wool: 80, mohair: 20 } }),
      lot('machine', 300, { care: 'machine-wash' })
    ]),
    project()
  );

  assert.equal(result.status, 'shortfall');
  assert.equal(result.eligible_lot_count, 0);
  assert.match(result.rejections.find(({ id }) => id === 'too-thick').reasons[0], /density/);
  assert.deepEqual(result.rejections.find(({ id }) => id === 'cotton').reasons, [
    'fiber "cotton" is not allowed'
  ]);
  assert.deepEqual(result.rejections.find(({ id }) => id === 'fuzzy').reasons, [
    'fiber "mohair" is forbidden'
  ]);
  assert.deepEqual(result.rejections.find(({ id }) => id === 'machine').reasons, [
    'care "machine-wash" is not allowed'
  ]);
});

test('same_color_family never combines lots from different families', () => {
  const result = matchStash(
    stash([
      lot('blue-a', 120),
      lot('blue-b', 110),
      lot('green-a', 115, { color_family: 'green' }),
      lot('green-b', 115, { color_family: 'green' })
    ]),
    project({ combination_policy: 'same_color_family' })
  );

  assert.equal(result.status, 'feasible');
  for (const plan of result.plans) {
    assert.equal(new Set(plan.lots.map(({ color_family }) => color_family)).size, 1);
  }
});

test('same_yarn_and_dye_lot groups by both yarn and dye lot', () => {
  const result = matchStash(
    stash([
      lot('a1-small', 120),
      lot('a1-large', 105),
      lot('a2', 120, { dye_lot: 'A2' }),
      lot('other-yarn', 120, { yarn_id: 'other-220' })
    ]),
    project({ combination_policy: 'same_yarn_and_dye_lot' })
  );

  assert.equal(result.status, 'feasible');
  assert.deepEqual(result.plans[0].lots.map(({ id }) => id), ['a1-large', 'a1-small']);
});

test('ranks the least selected remainder before fewer lots', () => {
  const result = matchStash(
    stash([lot('large', 250), lot('small-a', 110), lot('small-b', 112)]),
    project()
  );

  assert.deepEqual(result.plans[0].lots.map(({ id }) => id), ['small-a', 'small-b']);
  assert.equal(result.plans[0].remaining_after_plan_meters, 2);
  assert.deepEqual(result.plans[1].lots.map(({ id }) => id), ['large']);
});

test('allocates from the smallest remainder first', () => {
  const result = matchStash(
    stash([lot('large', 150), lot('small', 80)]),
    project({ required_meters: 210, safety_margin_percent: 0 })
  );

  assert.deepEqual(result.plans[0].lots.map(({ id, use_meters, remaining_meters }) => ({
    id,
    use_meters,
    remaining_meters
  })), [
    { id: 'small', use_meters: 80, remaining_meters: 0 },
    { id: 'large', use_meters: 130, remaining_meters: 20 }
  ]);
});

test('returns the exact minimum purchase gap and ranked near misses', () => {
  const result = matchStash(
    stash([lot('first', 100), lot('second', 90), lot('third', 70)]),
    project({ required_meters: 300, safety_margin_percent: 0, max_lots: 2 })
  );

  assert.equal(result.status, 'shortfall');
  assert.equal(result.plans.length, 0);
  assert.equal(result.minimum_purchase_meters, 110);
  assert.deepEqual(result.near_misses[0].lots.map(({ id }) => id), ['second', 'first']);
  assert.equal(result.near_misses[0].shortage_meters, 110);
});

test('returns byte-stable data for the same input', () => {
  const input = stash([lot('z', 111), lot('a', 111), lot('m', 111)]);
  const first = JSON.stringify(matchStash(input, project()));
  const second = JSON.stringify(matchStash(input, project()));
  assert.equal(first, second);
});


import assert from 'node:assert/strict';
import { access, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const executable = join(root, 'bin', 'skeinplan.js');

function lot(id, availableMeters) {
  return {
    id,
    name: id,
    yarn_id: 'mill-220',
    remaining_grams: availableMeters / 2.2,
    label_grams: 100,
    label_meters: 220,
    fibers: { wool: 100 },
    care: 'hand-wash',
    color_family: 'blue',
    dye_lot: 'A1'
  };
}

function project(requiredMeters) {
  return {
    version: 1,
    name: 'CLI wrap',
    required_meters: requiredMeters,
    safety_margin_percent: 0,
    density: { target_meters_per_100g: 220, tolerance_percent: 10 },
    allowed_fibers: ['wool'],
    forbidden_fibers: [],
    allowed_care: ['hand-wash'],
    combination_policy: 'mixed',
    max_lots: 2
  };
}

function run(args) {
  return spawnSync(process.execPath, [executable, ...args], {
    cwd: root,
    encoding: 'utf8'
  });
}

async function fixtureDirectory(t) {
  const directory = await mkdtemp(join(tmpdir(), 'skeinplan-cli-'));
  t.after(() => rm(directory, { recursive: true }));
  const stashPath = join(directory, 'stash.json');
  const projectPath = join(directory, 'project.json');
  await writeFile(stashPath, JSON.stringify({ version: 1, lots: [lot('blue', 230)] }), 'utf8');
  await writeFile(projectPath, JSON.stringify(project(220)), 'utf8');
  return { directory, stashPath, projectPath };
}

test('validate exits 0 for valid files', async (t) => {
  const { stashPath, projectPath } = await fixtureDirectory(t);
  const execution = run(['validate', '--stash', stashPath, '--project', projectPath]);
  assert.equal(execution.status, 0, execution.stderr);
  assert.equal(execution.stdout, 'Inputs are valid.\n');
});

test('match writes all report formats and exits 0 when feasible', async (t) => {
  const { directory, stashPath, projectPath } = await fixtureDirectory(t);
  const output = join(directory, 'report');
  const execution = run([
    'match', '--stash', stashPath, '--project', projectPath, '--out', output, '--format', 'all'
  ]);

  assert.equal(execution.status, 0, execution.stderr);
  assert.match(execution.stdout, /Found 1 feasible plan/);
  for (const file of ['report.json', 'report.md', 'report.html']) {
    await access(join(output, file));
  }
  const report = JSON.parse(await readFile(join(output, 'report.json'), 'utf8'));
  assert.equal(report.status, 'feasible');
});

test('match writes a shortfall report and exits 3 when no plan fits', async (t) => {
  const { directory, stashPath, projectPath } = await fixtureDirectory(t);
  await writeFile(projectPath, JSON.stringify(project(300)), 'utf8');
  const output = join(directory, 'shortfall');
  const execution = run(['match', '--stash', stashPath, '--project', projectPath, '--out', output]);

  assert.equal(execution.status, 3, execution.stderr);
  assert.match(execution.stdout, /Minimum purchase: 70 m/);
  const report = JSON.parse(await readFile(join(output, 'report.json'), 'utf8'));
  assert.equal(report.minimum_purchase_meters, 70);
});

test('invalid input exits 2 before creating output', async (t) => {
  const { directory, stashPath, projectPath } = await fixtureDirectory(t);
  await writeFile(projectPath, '{', 'utf8');
  const output = join(directory, 'must-not-exist');
  const execution = run(['match', '--stash', stashPath, '--project', projectPath, '--out', output]);

  assert.equal(execution.status, 2);
  assert.match(execution.stderr, /not valid JSON/);
  await assert.rejects(() => access(output), /ENOENT/);
});

test('unknown commands and missing options exit 2 with usage help', () => {
  const unknown = run(['guess']);
  assert.equal(unknown.status, 2);
  assert.match(unknown.stderr, /Unknown command "guess"/);

  const missing = run(['validate']);
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /--stash is required/);
});

test('--help and --version are executable without input files', () => {
  const help = run(['--help']);
  assert.equal(help.status, 0, help.stderr);
  assert.match(help.stdout, /skeinplan match/);

  const version = run(['--version']);
  assert.equal(version.status, 0, version.stderr);
  assert.equal(version.stdout, '0.1.0\n');
});


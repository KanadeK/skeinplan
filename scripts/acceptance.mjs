import assert from 'node:assert/strict';
import { access, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const executable = join(root, 'bin', 'skeinplan.js');
const stash = join(root, 'examples', 'stash.json');
const feasibleProject = join(root, 'examples', 'project-feasible.json');
const shortfallProject = join(root, 'examples', 'project-shortfall.json');

function run(args) {
  return spawnSync(process.execPath, [executable, ...args], {
    cwd: root,
    encoding: 'utf8'
  });
}

function requireStatus(execution, expected, label) {
  assert.equal(
    execution.status,
    expected,
    `${label} exited ${execution.status}\nstdout:\n${execution.stdout}\nstderr:\n${execution.stderr}`
  );
}

const temporary = await mkdtemp(join(tmpdir(), 'skeinplan-acceptance-'));
try {
  const validation = run(['validate', '--stash', stash, '--project', feasibleProject]);
  requireStatus(validation, 0, 'validate');

  const first = join(temporary, 'first');
  const second = join(temporary, 'second');
  const feasibleArgs = ['match', '--stash', stash, '--project', feasibleProject, '--format', 'all'];
  const feasible = run([...feasibleArgs, '--out', first]);
  requireStatus(feasible, 0, 'feasible example');
  const repeated = run([...feasibleArgs, '--out', second]);
  requireStatus(repeated, 0, 'repeated feasible example');

  for (const file of ['report.json', 'report.md', 'report.html']) {
    await access(join(first, file));
    assert.equal(
      await readFile(join(first, file), 'utf8'),
      await readFile(join(second, file), 'utf8'),
      `${file} must be deterministic`
    );
  }
  const feasibleReport = JSON.parse(await readFile(join(first, 'report.json'), 'utf8'));
  assert.equal(feasibleReport.status, 'feasible');
  assert.equal(feasibleReport.target_meters, 418);
  assert.equal(feasibleReport.plans[0].remaining_after_plan_meters, 36.8);
  assert.equal(feasibleReport.rejected_lot_count, 3);

  const shortfallOutput = join(temporary, 'shortfall');
  const shortfall = run([
    'match', '--stash', stash, '--project', shortfallProject, '--out', shortfallOutput
  ]);
  requireStatus(shortfall, 3, 'shortfall example');
  const shortfallReport = JSON.parse(await readFile(join(shortfallOutput, 'report.json'), 'utf8'));
  assert.equal(shortfallReport.status, 'shortfall');
  assert.equal(shortfallReport.minimum_purchase_meters, 117.2);

  const malformed = join(temporary, 'malformed.json');
  const forbiddenOutput = join(temporary, 'must-not-exist');
  await writeFile(malformed, '{', 'utf8');
  const invalid = run([
    'match', '--stash', stash, '--project', malformed, '--out', forbiddenOutput
  ]);
  requireStatus(invalid, 2, 'malformed input');
  await assert.rejects(() => access(forbiddenOutput), /ENOENT/);

  process.stdout.write('PASS validate\nPASS feasible reports\nPASS deterministic rerun\nPASS shortfall gap\nPASS fail-fast invalid input\n');
} finally {
  await rm(temporary, { recursive: true });
}


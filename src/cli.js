import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

import { validateProject, validateStash } from './contract.js';
import { readJsonFile } from './io.js';
import { matchStash } from './matcher.js';
import { renderHtml, renderJson, renderMarkdown } from './report.js';

const require = createRequire(import.meta.url);
const { version: VERSION } = require('../package.json');
const FORMATS = new Set(['all', 'json', 'md', 'html']);

export const HELP = `SkeinPlan — match partial yarn stash to one project

Usage:
  skeinplan validate --stash <file> --project <file>
  skeinplan match --stash <file> --project <file> --out <directory> [--format all|json|md|html]
  skeinplan --help
  skeinplan --version

Exit codes:
  0  valid input and a feasible plan
  2  invalid arguments or input
  3  valid input but no feasible plan
  1  unexpected internal failure
`;

export class CliUsageError extends Error {}

function requireOption(values, name) {
  if (typeof values[name] !== 'string' || values[name].length === 0) {
    throw new CliUsageError(`--${name} is required`);
  }
}

function rejectOptions(values, allowed) {
  for (const name of Object.keys(values)) {
    if (!allowed.includes(name)) {
      throw new CliUsageError(`--${name} is not valid for this command`);
    }
  }
}

async function loadDocuments(values) {
  const stash = await readJsonFile(values.stash);
  const project = await readJsonFile(values.project);
  return { stash, project };
}

async function writeReports(result, outputDirectory, format) {
  const renderers = {
    json: ['report.json', renderJson],
    md: ['report.md', renderMarkdown],
    html: ['report.html', renderHtml]
  };
  const selected = format === 'all' ? Object.keys(renderers) : [format];
  await mkdir(outputDirectory, { recursive: true });
  for (const name of selected) {
    const [file, render] = renderers[name];
    await writeFile(join(outputDirectory, file), render(result), 'utf8');
  }
}

export function isExpectedInputError(error) {
  return error instanceof CliUsageError
    || error instanceof SyntaxError
    || error instanceof TypeError
    || ['EACCES', 'EISDIR', 'ENOENT', 'ENOTDIR'].includes(error?.code);
}

export async function runCli(args, output = process.stdout) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    strict: true,
    options: {
      stash: { type: 'string' },
      project: { type: 'string' },
      out: { type: 'string' },
      format: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
      version: { type: 'boolean', short: 'v' }
    }
  });

  if (values.help) {
    output.write(HELP);
    return 0;
  }
  if (values.version) {
    output.write(`${VERSION}\n`);
    return 0;
  }
  if (positionals.length !== 1) {
    throw new CliUsageError(positionals.length === 0 ? 'A command is required' : 'Only one command is allowed');
  }

  const command = positionals[0];
  if (command === 'validate') {
    rejectOptions(values, ['stash', 'project']);
    requireOption(values, 'stash');
    requireOption(values, 'project');
    const { stash, project } = await loadDocuments(values);
    validateStash(stash);
    validateProject(project);
    output.write('Inputs are valid.\n');
    return 0;
  }

  if (command === 'match') {
    rejectOptions(values, ['stash', 'project', 'out', 'format']);
    requireOption(values, 'stash');
    requireOption(values, 'project');
    requireOption(values, 'out');
    const format = values.format ?? 'all';
    if (!FORMATS.has(format)) {
      throw new CliUsageError('--format must be all, json, md, or html');
    }
    const { stash, project } = await loadDocuments(values);
    const result = matchStash(stash, project);
    await writeReports(result, values.out, format);
    if (result.status === 'feasible') {
      output.write(`Found ${result.plans.length} feasible ${result.plans.length === 1 ? 'plan' : 'plans'}.\n`);
      return 0;
    }
    output.write(`No feasible plan. Minimum purchase: ${result.minimum_purchase_meters} m.\n`);
    return 3;
  }

  throw new CliUsageError(`Unknown command "${command}"`);
}


const STASH_FIELDS = ['version', 'lots'];
const LOT_FIELDS = [
  'id',
  'name',
  'yarn_id',
  'remaining_grams',
  'label_grams',
  'label_meters',
  'fibers',
  'care',
  'color_family',
  'dye_lot'
];
const PROJECT_FIELDS = [
  'version',
  'name',
  'required_meters',
  'safety_margin_percent',
  'density',
  'allowed_fibers',
  'forbidden_fibers',
  'allowed_care',
  'combination_policy',
  'max_lots'
];
const DENSITY_FIELDS = ['target_meters_per_100g', 'tolerance_percent'];
const ID_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/;
const POLICIES = new Set(['mixed', 'same_color_family', 'same_yarn_and_dye_lot']);

function requireObject(value, path) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`${path} must be an object`);
  }
}

function requireExactFields(value, fields, path) {
  requireObject(value, path);
  for (const field of Object.keys(value)) {
    if (!fields.includes(field)) {
      throw new TypeError(`${path} has unknown field "${field}"`);
    }
  }
  for (const field of fields) {
    if (!Object.hasOwn(value, field)) {
      throw new TypeError(`${path} is missing field "${field}"`);
    }
  }
}

function requireVersion(value, path) {
  if (value !== 1) {
    throw new TypeError(`${path} must be 1`);
  }
}

function requireString(value, path) {
  if (typeof value !== 'string' || value.length === 0 || value.length > 100) {
    throw new TypeError(`${path} must be a non-empty string of at most 100 characters`);
  }
}

function requireSlug(value, path) {
  if (typeof value !== 'string' || !SLUG_PATTERN.test(value)) {
    throw new TypeError(`${path} must be a lowercase slug of at most 64 characters`);
  }
}

function requirePositiveNumber(value, path) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new TypeError(`${path} must be greater than 0`);
  }
}

function requireRange(value, minimum, maximum, path) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < minimum || value > maximum) {
    throw new TypeError(`${path} must be from ${minimum} to ${maximum}`);
  }
}

function requireSlugList(value, path, { allowEmpty = false } = {}) {
  if (!Array.isArray(value) || value.length > 32 || (!allowEmpty && value.length === 0)) {
    const qualifier = allowEmpty ? 'at most 32' : '1 to 32';
    throw new TypeError(`${path} must contain ${qualifier} lowercase slugs`);
  }
  const seen = new Set();
  for (let index = 0; index < value.length; index += 1) {
    requireSlug(value[index], `${path}[${index}]`);
    if (seen.has(value[index])) {
      throw new TypeError(`${path} contains duplicate value "${value[index]}"`);
    }
    seen.add(value[index]);
  }
}

function validateFibers(value, path) {
  requireObject(value, path);
  const entries = Object.entries(value);
  if (entries.length === 0 || entries.length > 32) {
    throw new TypeError(`${path} must contain 1 to 32 fibre percentages`);
  }
  let total = 0;
  for (const [fiber, percentage] of entries) {
    requireSlug(fiber, `${path} key`);
    requirePositiveNumber(percentage, `${path}.${fiber}`);
    total += percentage;
  }
  if (Math.abs(total - 100) > Number.EPSILON * 100) {
    throw new TypeError(`${path} must total 100`);
  }
}

function validateLot(lot, index) {
  const path = `stash.lots[${index}]`;
  requireExactFields(lot, LOT_FIELDS, path);
  if (typeof lot.id !== 'string' || !ID_PATTERN.test(lot.id)) {
    throw new TypeError(`${path}.id must match [a-z0-9][a-z0-9._-]{0,63}`);
  }
  requireString(lot.name, `${path}.name`);
  requireString(lot.yarn_id, `${path}.yarn_id`);
  requirePositiveNumber(lot.remaining_grams, `${path}.remaining_grams`);
  requirePositiveNumber(lot.label_grams, `${path}.label_grams`);
  requirePositiveNumber(lot.label_meters, `${path}.label_meters`);
  validateFibers(lot.fibers, `${path}.fibers`);
  requireSlug(lot.care, `${path}.care`);
  requireString(lot.color_family, `${path}.color_family`);
  requireString(lot.dye_lot, `${path}.dye_lot`);
}

export function validateStash(stash) {
  requireExactFields(stash, STASH_FIELDS, 'stash');
  requireVersion(stash.version, 'stash.version');
  if (!Array.isArray(stash.lots) || stash.lots.length < 1 || stash.lots.length > 64) {
    throw new TypeError('stash.lots must contain 1 to 64 lots');
  }
  const ids = new Set();
  for (let index = 0; index < stash.lots.length; index += 1) {
    const lot = stash.lots[index];
    validateLot(lot, index);
    if (ids.has(lot.id)) {
      throw new TypeError(`stash contains duplicate lot id "${lot.id}"`);
    }
    ids.add(lot.id);
  }
  return stash;
}

export function validateProject(project) {
  requireExactFields(project, PROJECT_FIELDS, 'project');
  requireVersion(project.version, 'project.version');
  requireString(project.name, 'project.name');
  requirePositiveNumber(project.required_meters, 'project.required_meters');
  requireRange(project.safety_margin_percent, 0, 50, 'project.safety_margin_percent');

  requireExactFields(project.density, DENSITY_FIELDS, 'project.density');
  requirePositiveNumber(project.density.target_meters_per_100g, 'project.density.target_meters_per_100g');
  requireRange(project.density.tolerance_percent, 0, 50, 'project.density.tolerance_percent');

  requireSlugList(project.allowed_fibers, 'project.allowed_fibers');
  requireSlugList(project.forbidden_fibers, 'project.forbidden_fibers', { allowEmpty: true });
  requireSlugList(project.allowed_care, 'project.allowed_care');
  const allowed = new Set(project.allowed_fibers);
  for (const fiber of project.forbidden_fibers) {
    if (allowed.has(fiber)) {
      throw new TypeError(`"${fiber}" appears in both allowed_fibers and forbidden_fibers`);
    }
  }

  if (!POLICIES.has(project.combination_policy)) {
    throw new TypeError('project.combination_policy must be mixed, same_color_family, or same_yarn_and_dye_lot');
  }
  if (!Number.isInteger(project.max_lots) || project.max_lots < 1 || project.max_lots > 4) {
    throw new TypeError('project.max_lots must be an integer from 1 to 4');
  }
  return project;
}


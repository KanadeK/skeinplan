import { validateProject, validateStash } from './contract.js';

const RESULT_LIMIT = 5;

function round2(value) {
  const rounded = Math.round((value + Number.EPSILON) * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function metricsForLot(lot, project) {
  const availableMeters = lot.remaining_grams * lot.label_meters / lot.label_grams;
  const density = lot.label_meters / lot.label_grams * 100;
  const densityDeviation = Math.abs(density - project.density.target_meters_per_100g)
    / project.density.target_meters_per_100g * 100;
  return { lot, availableMeters, density, densityDeviation };
}

function rejectionReasons(metrics, project) {
  const reasons = [];
  if (metrics.densityDeviation > project.density.tolerance_percent + Number.EPSILON) {
    reasons.push(
      `density ${round2(metrics.density)} m/100g is ${round2(metrics.densityDeviation)}% from target `
      + `(limit ${round2(project.density.tolerance_percent)}%)`
    );
  }

  const allowedFibers = new Set(project.allowed_fibers);
  const forbiddenFibers = new Set(project.forbidden_fibers);
  for (const fiber of Object.keys(metrics.lot.fibers).sort()) {
    if (forbiddenFibers.has(fiber)) {
      reasons.push(`fiber "${fiber}" is forbidden`);
    } else if (!allowedFibers.has(fiber)) {
      reasons.push(`fiber "${fiber}" is not allowed`);
    }
  }

  if (!project.allowed_care.includes(metrics.lot.care)) {
    reasons.push(`care "${metrics.lot.care}" is not allowed`);
  }
  return reasons;
}

function groupKey(metrics, policy) {
  if (policy === 'same_color_family') {
    return `color:${metrics.lot.color_family}`;
  }
  if (policy === 'same_yarn_and_dye_lot') {
    return `yarn:${metrics.lot.yarn_id}\u0000dye:${metrics.lot.dye_lot}`;
  }
  return 'mixed';
}

function visitCombinations(items, size, visitor, start = 0, selected = []) {
  if (selected.length === size) {
    visitor(selected);
    return;
  }
  const remaining = size - selected.length;
  for (let index = start; index <= items.length - remaining; index += 1) {
    selected.push(items[index]);
    visitCombinations(items, size, visitor, index + 1, selected);
    selected.pop();
  }
}

function candidateFrom(selected, targetMeters, group) {
  const allocationOrder = [...selected].sort(
    (left, right) => left.availableMeters - right.availableMeters
      || left.lot.id.localeCompare(right.lot.id)
  );
  const totalAvailable = selected.reduce((sum, item) => sum + item.availableMeters, 0);
  const feasible = totalAvailable + Number.EPSILON >= targetMeters;
  let remainingNeed = targetMeters;
  const lots = allocationOrder.map((item) => {
    const useMeters = Math.min(item.availableMeters, remainingNeed);
    remainingNeed = Math.max(0, remainingNeed - useMeters);
    return {
      id: item.lot.id,
      name: item.lot.name,
      yarn_id: item.lot.yarn_id,
      dye_lot: item.lot.dye_lot,
      color_family: item.lot.color_family,
      available_meters: round2(item.availableMeters),
      use_meters: round2(useMeters),
      remaining_meters: round2(item.availableMeters - useMeters),
      density_meters_per_100g: round2(item.density),
      density_deviation_percent: round2(item.densityDeviation)
    };
  });
  const meanDensityDeviation = selected.reduce((sum, item) => sum + item.densityDeviation, 0)
    / selected.length;
  const shortage = Math.max(0, targetMeters - totalAvailable);
  const remaining = Math.max(0, totalAvailable - targetMeters);

  return {
    feasible,
    shortage,
    remaining,
    meanDensityDeviation,
    lotCount: selected.length,
    idsKey: selected.map(({ lot }) => lot.id).sort().join('\u0000'),
    output: {
      group,
      feasible,
      target_meters: round2(targetMeters),
      total_available_meters: round2(totalAvailable),
      shortage_meters: round2(shortage),
      remaining_after_plan_meters: round2(remaining),
      mean_density_deviation_percent: round2(meanDensityDeviation),
      lots
    }
  };
}

function compareFeasible(left, right) {
  return left.remaining - right.remaining
    || left.lotCount - right.lotCount
    || left.meanDensityDeviation - right.meanDensityDeviation
    || left.idsKey.localeCompare(right.idsKey);
}

function compareNearMiss(left, right) {
  return left.shortage - right.shortage
    || left.lotCount - right.lotCount
    || left.meanDensityDeviation - right.meanDensityDeviation
    || left.idsKey.localeCompare(right.idsKey);
}

function retainBest(list, candidate, comparator) {
  list.push(candidate);
  list.sort(comparator);
  if (list.length > RESULT_LIMIT) {
    list.length = RESULT_LIMIT;
  }
}

function rankedOutput(candidates) {
  return candidates.map((candidate, index) => ({ rank: index + 1, ...candidate.output }));
}

export function matchStash(stash, project) {
  validateStash(stash);
  validateProject(project);

  const targetMeters = project.required_meters * (1 + project.safety_margin_percent / 100);
  const eligible = [];
  const rejections = [];

  for (const lot of stash.lots) {
    const metrics = metricsForLot(lot, project);
    const reasons = rejectionReasons(metrics, project);
    if (reasons.length === 0) {
      eligible.push(metrics);
    } else {
      rejections.push({ id: lot.id, name: lot.name, reasons });
    }
  }

  const groups = new Map();
  for (const metrics of eligible) {
    const key = groupKey(metrics, project.combination_policy);
    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key).push(metrics);
  }

  const feasible = [];
  const nearMisses = [];
  let evaluatedCombinationCount = 0;
  for (const [key, items] of groups) {
    const maximumSize = Math.min(project.max_lots, items.length);
    for (let size = 1; size <= maximumSize; size += 1) {
      visitCombinations(items, size, (selected) => {
        evaluatedCombinationCount += 1;
        const candidate = candidateFrom(selected, targetMeters, key);
        if (candidate.feasible) {
          retainBest(feasible, candidate, compareFeasible);
        } else {
          retainBest(nearMisses, candidate, compareNearMiss);
        }
      });
    }
  }

  const status = feasible.length > 0 ? 'feasible' : 'shortfall';
  return {
    schema_version: 1,
    status,
    project_name: project.name,
    required_meters: round2(project.required_meters),
    safety_margin_percent: round2(project.safety_margin_percent),
    target_meters: round2(targetMeters),
    combination_policy: project.combination_policy,
    max_lots: project.max_lots,
    eligible_lot_count: eligible.length,
    rejected_lot_count: rejections.length,
    evaluated_combination_count: evaluatedCombinationCount,
    minimum_purchase_meters: status === 'feasible'
      ? 0
      : round2(nearMisses[0]?.shortage ?? targetMeters),
    plans: rankedOutput(feasible),
    near_misses: status === 'shortfall' ? rankedOutput(nearMisses) : [],
    rejections
  };
}


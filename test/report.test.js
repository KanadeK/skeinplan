import assert from 'node:assert/strict';
import test from 'node:test';

import { renderHtml, renderJson, renderMarkdown } from '../src/report.js';

const result = {
  schema_version: 1,
  status: 'feasible',
  project_name: '<script>alert("x")</script> & wrap',
  required_meters: 200,
  safety_margin_percent: 10,
  target_meters: 220,
  combination_policy: 'mixed',
  max_lots: 4,
  eligible_lot_count: 1,
  rejected_lot_count: 1,
  evaluated_combination_count: 1,
  minimum_purchase_meters: 0,
  plans: [
    {
      rank: 1,
      group: 'mixed',
      feasible: true,
      target_meters: 220,
      total_available_meters: 230,
      shortage_meters: 0,
      remaining_after_plan_meters: 10,
      mean_density_deviation_percent: 0,
      lots: [
        {
          id: 'blue',
          name: '<b>Blue</b>',
          yarn_id: 'mill-220',
          dye_lot: 'A1',
          color_family: 'blue',
          available_meters: 230,
          use_meters: 220,
          remaining_meters: 10,
          density_meters_per_100g: 220,
          density_deviation_percent: 0
        }
      ]
    }
  ],
  near_misses: [],
  rejections: [{ id: 'bad', name: 'Bad & fuzzy', reasons: ['fiber "mohair" is forbidden'] }]
};

test('renders stable pretty JSON with a trailing newline', () => {
  const output = renderJson(result);
  assert.equal(output, `${JSON.stringify(result, null, 2)}\n`);
});

test('renders a Markdown plan with escaped user content', () => {
  const output = renderMarkdown(result);
  assert.match(output, /Status: \*\*FEASIBLE\*\*/);
  assert.match(output, /\| 220 m \| 230 m \|/);
  assert.match(output, /&lt;script&gt;/);
  assert.doesNotMatch(output, /<script>/);
  assert.match(output, /fiber &quot;mohair&quot; is forbidden/);
});

test('renders a self-contained HTML report and escapes user content', () => {
  const output = renderHtml(result);
  assert.match(output, /<!doctype html>/i);
  assert.match(output, /<style>/);
  assert.match(output, /SkeinPlan report/);
  assert.match(output, /&lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt;/);
  assert.match(output, /&lt;b&gt;Blue&lt;\/b&gt;/);
  assert.doesNotMatch(output, /<script>alert/);
});

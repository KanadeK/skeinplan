function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function markdownText(value) {
  return escapeHtml(value).replaceAll('|', '&#124;').replace(/[\r\n]+/g, ' ');
}

function meters(value) {
  return `${value} m`;
}

function markdownPlan(plan, heading) {
  const lines = [
    `### ${heading} ${plan.rank}`,
    '',
    `- Selected: ${meters(plan.total_available_meters)}`,
    `- Target: ${meters(plan.target_meters)}`,
    plan.feasible
      ? `- Remaining after plan: ${meters(plan.remaining_after_plan_meters)}`
      : `- Shortage: ${meters(plan.shortage_meters)}`,
    `- Mean density deviation: ${plan.mean_density_deviation_percent}%`,
    '',
    '| Lot | Use | Available | Remaining | Density |',
    '| --- | ---: | ---: | ---: | ---: |'
  ];
  for (const lot of plan.lots) {
    lines.push(
      `| ${markdownText(lot.name)} (\`${lot.id}\`) | ${meters(lot.use_meters)} | `
      + `${meters(lot.available_meters)} | ${meters(lot.remaining_meters)} | `
      + `${lot.density_meters_per_100g} m/100g |`
    );
  }
  return lines.join('\n');
}

export function renderJson(result) {
  return `${JSON.stringify(result, null, 2)}\n`;
}

export function renderMarkdown(result) {
  const lines = [
    '# SkeinPlan report',
    '',
    `Project: **${markdownText(result.project_name)}**`,
    '',
    `Status: **${result.status.toUpperCase()}**`,
    '',
    '| Target | Eligible lots | Rejected lots | Combinations checked |',
    '| ---: | ---: | ---: | ---: |',
    `| ${meters(result.target_meters)} | ${result.eligible_lot_count} | `
      + `${result.rejected_lot_count} | ${result.evaluated_combination_count} |`,
    ''
  ];

  if (result.status === 'feasible') {
    lines.push('## Feasible plans', '');
    for (const plan of result.plans) {
      lines.push(markdownPlan(plan, 'Plan'), '');
    }
  } else {
    lines.push(
      '## Shortfall',
      '',
      `Minimum purchase: **${meters(result.minimum_purchase_meters)}**`,
      ''
    );
    for (const plan of result.near_misses) {
      lines.push(markdownPlan(plan, 'Near miss'), '');
    }
  }

  if (result.rejections.length > 0) {
    lines.push('## Rejected lots', '');
    for (const rejection of result.rejections) {
      lines.push(`- **${markdownText(rejection.name)}** (\`${rejection.id}\`): `
        + rejection.reasons.map(markdownText).join('; '));
    }
    lines.push('');
  }

  lines.push(
    '> Planning evidence only. Make and wash a gauge swatch before committing the full project.',
    ''
  );
  return lines.join('\n');
}

function planHtml(plan, label) {
  const rows = plan.lots.map((lot) => `
          <tr>
            <td><strong>${escapeHtml(lot.name)}</strong><small>${escapeHtml(lot.id)}</small></td>
            <td>${meters(lot.use_meters)}</td>
            <td>${meters(lot.available_meters)}</td>
            <td>${meters(lot.remaining_meters)}</td>
            <td>${lot.density_meters_per_100g} m/100g</td>
          </tr>`).join('');
  const outcome = plan.feasible
    ? `<span class="good">${meters(plan.remaining_after_plan_meters)} left</span>`
    : `<span class="warn">${meters(plan.shortage_meters)} short</span>`;
  return `
      <article class="plan">
        <div class="plan-heading">
          <div><span class="eyebrow">${label} ${plan.rank}</span><h2>${meters(plan.total_available_meters)} selected</h2></div>
          ${outcome}
        </div>
        <div class="table-wrap"><table>
          <thead><tr><th>Lot</th><th>Use</th><th>Available</th><th>After</th><th>Density</th></tr></thead>
          <tbody>${rows}
          </tbody>
        </table></div>
      </article>`;
}

export function renderHtml(result) {
  const plans = result.status === 'feasible'
    ? result.plans.map((plan) => planHtml(plan, 'Plan')).join('')
    : result.near_misses.map((plan) => planHtml(plan, 'Near miss')).join('');
  const rejections = result.rejections.length === 0 ? '' : `
      <section class="rejections">
        <span class="eyebrow">Why lots were excluded</span>
        <h2>Rejected lots</h2>
        <ul>${result.rejections.map((rejection) => `
          <li><strong>${escapeHtml(rejection.name)}</strong><small>${escapeHtml(rejection.id)}</small><br>${rejection.reasons.map(escapeHtml).join('; ')}</li>`).join('')}
        </ul>
      </section>`;
  const statusLine = result.status === 'feasible'
    ? `${result.plans.length} workable ${result.plans.length === 1 ? 'plan' : 'plans'}`
    : `${meters(result.minimum_purchase_meters)} minimum purchase`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>SkeinPlan report — ${escapeHtml(result.project_name)}</title>
  <style>
    :root { color-scheme: light; --ink:#211b19; --muted:#6f625d; --paper:#fbf7ef; --card:#fffdf8; --berry:#8f2d4f; --moss:#45634b; --line:#dfd4c6; --gold:#c28b38; }
    * { box-sizing: border-box; }
    body { margin:0; color:var(--ink); background:radial-gradient(circle at 90% 5%,#ead5dc 0,transparent 26rem),var(--paper); font:16px/1.55 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif; }
    main { width:min(1040px,calc(100% - 32px)); margin:0 auto; padding:64px 0 80px; }
    header { display:grid; grid-template-columns:1fr auto; gap:28px; align-items:end; margin-bottom:28px; }
    .brand { color:var(--berry); font-weight:800; letter-spacing:.09em; text-transform:uppercase; }
    h1 { max-width:760px; margin:.3rem 0 0; font:clamp(2.4rem,7vw,5.4rem)/.96 Georgia,serif; letter-spacing:-.045em; }
    h2 { margin:.2rem 0 0; font:1.55rem/1.2 Georgia,serif; }
    .status { padding:11px 16px; border:1px solid currentColor; border-radius:999px; color:${result.status === 'feasible' ? 'var(--moss)' : 'var(--berry)'}; font-weight:750; white-space:nowrap; }
    .metrics { display:grid; grid-template-columns:repeat(4,1fr); gap:12px; margin:28px 0 44px; }
    .metric { padding:18px; border:1px solid var(--line); border-radius:18px; background:rgba(255,253,248,.76); }
    .metric strong { display:block; font:1.7rem/1 Georgia,serif; margin-bottom:7px; }
    .metric span,.eyebrow,small { color:var(--muted); font-size:.76rem; letter-spacing:.06em; text-transform:uppercase; }
    .plan,.rejections { margin:18px 0; padding:24px; border:1px solid var(--line); border-radius:22px; background:var(--card); box-shadow:0 14px 40px rgba(65,45,37,.07); }
    .plan-heading { display:flex; justify-content:space-between; gap:20px; align-items:center; margin-bottom:18px; }
    .good,.warn { padding:8px 12px; border-radius:999px; font-weight:700; }
    .good { color:var(--moss); background:#e9f0e8; } .warn { color:var(--berry); background:#f5e4e9; }
    .table-wrap { overflow:auto; } table { width:100%; border-collapse:collapse; min-width:640px; }
    th,td { padding:12px 10px; border-top:1px solid var(--line); text-align:right; }
    th:first-child,td:first-child { text-align:left; } th { color:var(--muted); font-size:.78rem; text-transform:uppercase; letter-spacing:.05em; }
    td small,.rejections small { display:block; text-transform:none; letter-spacing:0; }
    .rejections { margin-top:42px; } .rejections ul { padding-left:1.25rem; } .rejections li { margin:.8rem 0; }
    footer { margin-top:32px; color:var(--muted); border-left:3px solid var(--gold); padding-left:14px; }
    @media (max-width:720px) { header { grid-template-columns:1fr; } .status { justify-self:start; } .metrics { grid-template-columns:repeat(2,1fr); } main { padding-top:36px; } }
  </style>
</head>
<body>
  <main>
    <header>
      <div><div class="brand">SkeinPlan report</div><h1>${escapeHtml(result.project_name)}</h1></div>
      <div class="status">${escapeHtml(statusLine)}</div>
    </header>
    <section class="metrics" aria-label="Summary">
      <div class="metric"><strong>${meters(result.target_meters)}</strong><span>Safety-adjusted target</span></div>
      <div class="metric"><strong>${result.eligible_lot_count}</strong><span>Eligible lots</span></div>
      <div class="metric"><strong>${result.rejected_lot_count}</strong><span>Rejected lots</span></div>
      <div class="metric"><strong>${result.evaluated_combination_count}</strong><span>Combinations checked</span></div>
    </section>${plans || '<p>No compatible stash combinations were available.</p>'}${rejections}
    <footer>Planning evidence only. Make and wash a gauge swatch before committing the full project.</footer>
  </main>
</body>
</html>
`;
}


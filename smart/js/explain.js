// Deterministic, evidence-grounded explanation (no LLM). Every sentence is derived from a computed field
// of the assessment, so each claim is traceable to an indicator and its source.
import { STR } from './i18n.js';
import { CRITERIA } from './core/scoring.js';

export function explain(a, lang = 'ar') {
  const S = STR[lang];
  const lines = [];
  const purpose = S.purposes[a.input.purpose] || a.input.purpose;
  lines.push(a.score.score == null ? S.narr.suppressedLine : S.narr.scoreLine(a.score.score, purpose));
  lines.push(S.narr.hazardLine(S.level[a.hazard.label]));
  const avail = a.score.rows.filter((r) => r.available && r.effectiveWeight > 0.02);
  const strengths = avail.filter((r) => r.subScore >= 75).sort((x, y) => y.effectiveWeight - x.effectiveWeight).slice(0, 3);
  const weaknesses = avail.filter((r) => r.subScore < 50).sort((x, y) => y.effectiveWeight * (100 - y.subScore) - x.effectiveWeight * (100 - x.subScore)).slice(0, 3);
  const name = (r) => CRITERIA[r.id].label[lang];
  const strengthsTxt = strengths.length ? strengths.map(name).join(lang === 'ar' ? '، ' : ', ') : S.narr.none;
  const weaknessesTxt = weaknesses.length ? weaknesses.map(name).join(lang === 'ar' ? '، ' : ', ') : S.narr.none;
  const m = a.modules.market;
  if (m?.summary) {
    lines.push(S.narr.marketLine(m.summary));
    const vs = a.criteriaInputs.value_vs_comps?.value;
    if (vs != null) lines.push(S.narr.vsLine(vs));
  }
  // Unknowns: missing criteria + evidence gaps + module notes
  const unknowns = [];
  for (const id of a.score.missing) unknowns.push(CRITERIA[id].label[lang]);
  for (const al of a.hazard.alerts.filter((x) => x.gap)) unknowns.push(S.alerts[al.id](al));
  for (const p of a.planned) unknowns.push(`${p.module}: ${S.status[p.status]}`);
  const notes = [...new Set(Object.values(a.modules).flatMap((mm) => mm.notes || []))].map((n) => S.notes[n]).filter(Boolean);
  // Checks: default + targeted
  const checks = [...S.defaultChecks];
  if ((a.hazard.level ?? 3) >= 2) checks.unshift(lang === 'ar' ? 'اطلب رأيًا هندسيًا مختصًا بالتصريف ومخاطر الأودية قبل الالتزام.' : 'Obtain a specialist drainage / wadi-risk engineering opinion before committing.');
  if (a.input.yearBuilt && +a.input.yearBuilt < new Date().getFullYear() - 15) checks.push(lang === 'ar' ? 'المبنى أقدم من 15 سنة: افحص العزل وتآكل الحديد.' : 'Building is over 15 years old: check insulation and rebar corrosion.');
  return { lines, strengths: strengthsTxt, weaknesses: weaknessesTxt, unknowns, notes, checks };
}

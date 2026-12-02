import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_SKILLS_URL,
  DEFAULT_UTOOLS_EFFECT_ROOT,
  STYLES,
  effectFile,
  fetchJson,
  indexSkills,
  loadSkills,
  mechanicsHash,
  normalizeEffectFile,
  parseArgs,
  readJson,
  writeJson,
} from './lib.mjs';
import { fetchUtoolsExpectedEffects, UTOOLS_SITE_BASE } from './utools-live.mjs';

const UTOOLS_SITEMAP_URL = `${UTOOLS_SITE_BASE}/sitemap-0.xml`;

function isSimulatedEffectFile(data) {
  if (!data || typeof data !== 'object') return false;
  if (data.profile?.courseSource === 'umalator-simulation') return true;
  const rows = Array.isArray(data.skills) ? data.skills : [];
  return rows.length > 0 && rows.every((row) => row?.source === 'umalator-simulation');
}

async function discoverUtoolsSitemapCourses() {
  try {
    const response = await fetch(UTOOLS_SITEMAP_URL, {
      headers: {
        accept: 'application/xml,text/xml',
        'user-agent': 'Mozilla/5.0 (compatible; UmaTrainingLab/1.0; +https://github.com/DanielCuevas1208/DanielCuevas1208.github.io)',
      },
    });
    if (!response.ok) return [];
    const xml = await response.text();
    const ids = new Set();
    for (const match of xml.matchAll(/\/race\/courses\/(\d+)\/effects\//g)) {
      const id = Number(match[1]);
      if (Number.isInteger(id) && id > 0) ids.add(id);
    }
    return [...ids];
  } catch {
    return [];
  }
}

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', 'skill-effects');
const args = parseArgs(process.argv.slice(2));
const skillsUrl = args['skills-url'] || DEFAULT_SKILLS_URL;
const discoveryRoot = args['discovery-root'] || DEFAULT_UTOOLS_EFFECT_ROOT;
const onlyCourse = args.course ? Number(args.course) : null;
const onlyStyle = args.style || null;

const skillList = await loadSkills(skillsUrl);
const skills = indexSkills(skillList);
const nameToIds = new Map();
for (const skill of skills.values()) {
  for (const rawName of [skill?.jpname, skill?.name_en, skill?.enname]) {
    const name = String(rawName || '').trim();
    if (!name) continue;
    const ids = nameToIds.get(name) || [];
    const id = Number(skill.id);
    if (!ids.includes(id)) ids.push(id);
    nameToIds.set(name, ids);
  }
}

const localJpRoot = path.join(root, 'jp');
const localCourses = fs.existsSync(localJpRoot)
  ? fs.readdirSync(localJpRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^\d+$/.test(entry.name))
    .map((entry) => Number(entry.name))
  : [];
let upstreamCourses = [];
try {
  const index = await fetchJson(`${discoveryRoot}/available.json`);
  upstreamCourses = (index.courseIds || []).map(Number);
} catch (error) {
  if (!localCourses.length) throw error;
  process.stderr.write(`WARN course discovery: ${error.message}; using local course set only\n`);
}
const sitemapCourses = await discoverUtoolsSitemapCourses();
if (sitemapCourses.length) {
  process.stdout.write(`discovered ${sitemapCourses.length} course(s) from live U-tools sitemap\n`);
}
const discovered = [...localCourses, ...upstreamCourses, ...sitemapCourses];

const courseIds = [...new Set(discovered)]
  .filter((id) => Number.isInteger(id) && (!onlyCourse || id === onlyCourse))
  .sort((a, b) => a - b);
const styles = onlyStyle ? [onlyStyle] : STYLES;
let written = 0;
let upgradedFromSimulation = 0;
let retainedSimulated = 0;
let inheritedRows = 0;
let fullUniqueRows = 0;
let reusedExisting = 0;
const failures = [];

function sameNumber(a, b) {
  if (a == null && b == null) return true;
  return Number.isFinite(Number(a)) && Number.isFinite(Number(b)) && Math.abs(Number(a) - Number(b)) <= 1e-12;
}

for (const courseId of courseIds) {
  for (const style of styles) {
    try {
      const dest = effectFile(root, 'jp', courseId, style);
      const existing = fs.existsSync(dest) ? readJson(dest) : null;
      const wasSimulated = isSimulatedEffectFile(existing);
      // Skip live scraping for simulated courses when U-tools sitemap succeeded
      // and confirms U-tools still has no /effects/ page for this course.
      if (wasSimulated && sitemapCourses.length && !sitemapCourses.includes(courseId)) {
        retainedSimulated += 1;
        continue;
      }
      const oldById = new Map((existing?.skills || []).map((row) => [Number(row.id), row]));
      const source = await fetchUtoolsExpectedEffects(courseId, style, nameToIds);
      let changed = !existing || wasSimulated;
      const rows = source.rows
        .map((row) => {
          const skill = skills.get(Number(row.id));
          if (!skill) return null;
          if (skill.__geneParentId) inheritedRows += 1;
          else if (Number(skill.rarity) >= 3 && skill.gene_version) fullUniqueRows += 1;
          const hash = mechanicsHash(skill, 'jp');
          const old = oldById.get(Number(row.id));
          const unchanged = !!old
            && sameNumber(old.expectedEffect, row.expectedEffect)
            && sameNumber(old.minEffect, row.minEffect)
            && sameNumber(old.maxEffect, row.maxEffect)
            && sameNumber(old.averageEffect, row.averageEffect)
            && sameNumber(old.medianEffect, row.medianEffect)
            && sameNumber(old.activationRate, row.activationRate)
            && sameNumber(old.pointEfficiency, row.pointEfficiency)
            && old.mechanicsHash === hash;
          if (!unchanged) changed = true;
          return {
            id: Number(row.id),
            expectedEffect: Number(row.expectedEffect),
            minEffect: row.minEffect == null ? null : Number(row.minEffect),
            averageEffect: row.averageEffect == null ? null : Number(row.averageEffect),
            medianEffect: row.medianEffect == null ? null : Number(row.medianEffect),
            maxEffect: row.maxEffect == null ? null : Number(row.maxEffect),
            activationRate: row.activationRate == null ? null : Number(row.activationRate),
            pointEfficiency: row.pointEfficiency == null ? null : Number(row.pointEfficiency),
            p05Effect: null,
            p95Effect: null,
            samples: null,
            mechanicsHash: hash,
            source: 'utools-live',
            sourceUpdatedAt: unchanged ? (old.sourceUpdatedAt || source.fetchedAt) : source.fetchedAt,
          };
        })
        .filter(Boolean);
      if (rows.length < 10) throw new Error(`Only ${rows.length} live rows matched the current skill catalog`);
      if (existing && rows.length !== (existing.skills || []).length) changed = true;
      const out = normalizeEffectFile({
        server: 'jp',
        courseId,
        style,
        generatedAt: changed ? source.fetchedAt : (existing.generatedAt || source.fetchedAt),
        profile: {
          evaluator: 'U-tools live',
          sourceUrl: source.url,
          importedFrom: source.transport,
          precision: source.transport.startsWith('direct-rsc') ? 'full source precision where exposed; reader-enriched rows retain displayed precision' : 'U-tools displayed precision via reader proxy',
        },
        skills: rows,
      });
      writeJson(dest, out);
      written += 1;
      if (wasSimulated) upgradedFromSimulation += 1;
      process.stdout.write(`jp ${courseId}/${style}: ${rows.length} live U-tools rows via ${source.transport}${wasSimulated ? ' (upgraded from simulation)' : changed ? ' (changed)' : ''}\n`);
    } catch (error) {
      const dest = effectFile(root, 'jp', courseId, style);
      if (fs.existsSync(dest)) {
        const existing = readJson(dest);
        if (isSimulatedEffectFile(existing)) {
          retainedSimulated += 1;
          process.stderr.write(`INFO ${courseId}/${style}: U-tools not published yet (${error.message}); retaining Umalator simulation\n`);
          continue;
        }
        reusedExisting += 1;
        process.stderr.write(`WARN ${courseId}/${style}: ${error.message}; retaining previously validated file\n`);
        continue;
      }
      failures.push(`${courseId}/${style}: ${error.message}`);
      process.stderr.write(`FAIL ${courseId}/${style}: ${error.message}\n`);
    }
  }
}

process.stdout.write(`wrote ${written} JP course/style files from live U-tools (${upgradedFromSimulation} upgraded from simulation); retained ${retainedSimulated} simulated file(s); indexed ${fullUniqueRows} full-unique row occurrence(s) and ${inheritedRows} inherited-unique row occurrence(s); reused ${reusedExisting} previous file(s) after transient fetch failures\n`);
if (failures.length) throw new Error(`Live U-tools refresh failed for ${failures.length} course/style pages with no previous file available; refusing an incomplete database`);
if (reusedExisting > 8) throw new Error(`Live U-tools refresh had ${reusedExisting} transient page failures; refusing to publish a refresh with too much stale source data`);

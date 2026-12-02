import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_SKILLS_URL,
  STYLES,
  effectFile,
  indexSkills,
  isGlobalReleased,
  loadSkills,
  mechanicsEqualAcrossServers,
  mechanicsHash,
  normalizeEffectFile,
  parseArgs,
  readJson,
  writeCompactEffectJson,
  writeJson,
} from './lib.mjs';
import { isGlobalCourseAvailable } from './course-policy.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', 'skill-effects');
const args = parseArgs(process.argv.slice(2));
const skillsUrl = args['skills-url'] || DEFAULT_SKILLS_URL;
const onlyCourse = args.course ? Number(args.course) : null;
const onlyStyle = args.style || null;
const skills = indexSkills(await loadSkills(skillsUrl));
const jpRoot = path.join(root, 'jp');
let written = 0;
let droppedStale = 0;
let droppedLegacySimulation = 0;
let droppedUnavailableCourses = 0;

if (!fs.existsSync(jpRoot)) throw new Error('No JP files found. Run bootstrap-utools.mjs first or add JP data.');

for (const courseDir of fs.readdirSync(jpRoot, { withFileTypes: true })) {
  if (!courseDir.isDirectory() || !/^\d+$/.test(courseDir.name)) continue;
  const courseId = Number(courseDir.name);
  if (onlyCourse && courseId !== onlyCourse) continue;

  if (!isGlobalCourseAvailable(courseId)) {
    const globalCourseDir = path.join(root, 'global', String(courseId));
    if (fs.existsSync(globalCourseDir)) {
      fs.rmSync(globalCourseDir, { recursive: true, force: true });
      droppedUnavailableCourses += 1;
    }
    continue;
  }

  for (const style of onlyStyle ? [onlyStyle] : STYLES) {
    const jpFile = effectFile(root, 'jp', courseId, style);
    if (!fs.existsSync(jpFile)) continue;
    const jp = readJson(jpFile);
    const jpById = new Map((jp.skills || []).map((row) => [Number(row.id), row]));
    const rows = [];
    for (const row of jp.skills || []) {
      const skill = skills.get(Number(row.id));
      if (!isGlobalReleased(skill) || !mechanicsEqualAcrossServers(skill)) continue;
      rows.push({
        ...row,
        mechanicsHash: mechanicsHash(skill, 'global'),
        source: String(row.source || '').startsWith('utools') ? 'utools-compatible' : row.source,
      });
    }

    const dest = effectFile(root, 'global', courseId, style);
    const existing = fs.existsSync(dest) ? readJson(dest) : null;
    const byId = new Map(rows.map((row) => [Number(row.id), row]));
    const jpIsSimulated = jp?.profile?.courseSource === 'umalator-simulation';
    const preservedSources = new Set(jpIsSimulated ? ['umalator-simulation', 'manual'] : ['utools-delta-global', 'manual']);

    for (const row of existing?.skills || []) {
      if (row.source === 'simulation') {
        droppedLegacySimulation += 1;
        continue;
      }
      if (!preservedSources.has(row.source)) continue;
      const skill = skills.get(Number(row.id));
      const currentHash = isGlobalReleased(skill) ? mechanicsHash(skill, 'global') : null;
      const currentRef = jpById.get(Number(row.id));
      const anchorChanged = row.source === 'utools-delta-global'
        && (!currentRef
          || !Number.isFinite(Number(row.referenceExpectedEffect))
          || Math.abs(Number(row.referenceExpectedEffect) - Number(currentRef.expectedEffect)) > 1e-12);
      if (!currentHash || row.mechanicsHash !== currentHash || anchorChanged) {
        droppedStale += 1;
        continue;
      }
      if (!byId.has(Number(row.id)) || row.source === 'manual' || row.source === 'utools-delta-global') {
        byId.set(Number(row.id), row);
      }
    }

    const out = normalizeEffectFile({
      server: 'global',
      courseId,
      style,
      generatedAt: jpIsSimulated ? (existing?.generatedAt || jp.generatedAt || new Date().toISOString()) : new Date().toISOString(),
      profile: jpIsSimulated
        ? {
            ...(existing?.profile || jp.profile || {}),
            courseSource: 'umalator-simulation',
            note: 'Simulated directly with patched kachi-dev Umalator using Global skill mechanics (no live U-tools effect page published for this course yet).',
          }
        : {
            evaluator: 'mixed',
            note: 'Mechanically identical JP rows bridge directly from live U-tools; changed Global mechanics use live-U-tools-anchored JP→Global simulation deltas.',
          },
      skills: [...byId.values()],
    });
    if (jpIsSimulated) writeCompactEffectJson(dest, out);
    else writeJson(dest, out);
    written += 1;
    process.stdout.write(`global ${courseId}/${style}: ${out.skills.length}\n`);
  }
}

process.stdout.write(`wrote ${written} Global bridge files; removed ${droppedUnavailableCourses} unavailable Global course director${droppedUnavailableCourses === 1 ? 'y' : 'ies'}; dropped ${droppedStale} stale row(s) and ${droppedLegacySimulation} legacy absolute-simulation row(s)\n`);

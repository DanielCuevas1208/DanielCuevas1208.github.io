import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_SKILLS_URL,
  STYLES,
  effectFile,
  ensureDir,
  fetchJson,
  indexSkills,
  isGlobalReleased,
  loadSkills,
  mechanicsEqualAcrossServers,
  mechanicsHash,
  normalizeEffectFile,
  parseArgs,
  parseIdList,
  readJson,
  writeCompactEffectJson,
} from './lib.mjs';
import { isGlobalCourseAvailable } from './course-policy.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..');
const dbRoot = path.resolve(here, '..', 'skill-effects');
const args = parseArgs(process.argv.slice(2));

const toolsDir = args['tools-dir'] ? path.resolve(args['tools-dir']) : null;
const jpDataPath = args['jp-data'] ? path.resolve(args['jp-data']) : null;
const globalDataPath = args['global-data'] ? path.resolve(args['global-data']) : null;
const skillsUrl = args['skills-url'] || DEFAULT_SKILLS_URL;
const racesUrl = args['races-url'] || 'https://daftuyda.moe/assets/races.json';
const samples = Math.max(1, Number(args.samples || 200));
const jobs = Math.max(1, Math.floor(Number(args.jobs || Math.min(4, os.cpus().length || 2))));
const force = !!args.force;
const forceUtools = !!args['force-utools'];
const checkRefresh = !!args['check-refresh'];
const EVALUATOR = 'kachi-dev/uma-tools/uma-skill-tools';
const RUNNER = '.training-lab-batch-course.ts';
const RUNNER_SRC = path.join(repoRoot, '.github', 'scripts', 'umalator-batch-course.ts');

if (!checkRefresh) {
  if (!toolsDir) throw new Error('--tools-dir is required');
  if (!jpDataPath || !fs.existsSync(jpDataPath)) throw new Error('--jp-data is required');
  if (!globalDataPath || !fs.existsSync(globalDataPath)) throw new Error('--global-data is required');
}

let evaluatorRevision = null;
let kachiCourseIds = new Set();
if (!checkRefresh) {
  const runnerDest = path.join(toolsDir, RUNNER);
  if (!fs.existsSync(runnerDest) && fs.existsSync(RUNNER_SRC)) {
    fs.copyFileSync(RUNNER_SRC, runnerDest);
  }
  if (!fs.existsSync(runnerDest)) {
    throw new Error(`${RUNNER} not found in --tools-dir and ${RUNNER_SRC} does not exist`);
  }
  try {
    evaluatorRevision = execFileSync('git', ['-C', toolsDir, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  } catch {}
  const courseDataPath = path.join(toolsDir, 'data', 'course_data.json');
  const courseGeometry = readJson(courseDataPath);
  kachiCourseIds = new Set(Object.keys(courseGeometry).map(Number).filter(Number.isInteger));
}

export function isSimulatedCourseFile(data) {
  if (!data || typeof data !== 'object') return false;
  if (data.profile?.courseSource === 'umalator-simulation') return true;
  const rows = Array.isArray(data.skills) ? data.skills : [];
  return rows.length > 0 && rows.every((row) => row?.source === 'umalator-simulation');
}

const rawSkillList = await loadSkills(skillsUrl);
const skills = indexSkills(rawSkillList);
const scenarioEvolvedIds = rawSkillList
  .filter((s) => Number(s?.rarity) === 6 && Array.isArray(s?.sce_e) && s.sce_e.length > 0)
  .map((s) => Number(s.id))
  .filter(Number.isInteger);

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'uma-sim-courses-'));
const includeIdsPath = path.join(tmpRoot, 'scenario-evolved.json');
fs.writeFileSync(includeIdsPath, JSON.stringify(scenarioEvolvedIds), 'utf8');

function existingJpCourses() {
  const jpRoot = path.join(dbRoot, 'jp');
  if (!fs.existsSync(jpRoot)) return new Map();
  const map = new Map();
  for (const entry of fs.readdirSync(jpRoot, { withFileTypes: true })) {
    if (!entry.isDirectory() || !/^\d+$/.test(entry.name)) continue;
    const id = Number(entry.name);
    const sampleFile = STYLES.map((s) => effectFile(dbRoot, 'jp', id, s)).find((f) => fs.existsSync(f));
    const sample = sampleFile ? readJson(sampleFile) : null;
    map.set(id, { simulated: isSimulatedCourseFile(sample) });
  }
  return map;
}

function simulatedCourseNeedsRefresh(courseId) {
  for (const style of STYLES) {
    const jpFile = effectFile(dbRoot, 'jp', courseId, style);
    if (!fs.existsSync(jpFile)) return true;
    const jpData = readJson(jpFile);
    for (const row of jpData.skills || []) {
      const skill = skills.get(Number(row.id));
      if (!skill || row.mechanicsHash !== mechanicsHash(skill, 'jp')) return true;
    }
    if (isGlobalCourseAvailable(courseId)) {
      const glFile = effectFile(dbRoot, 'global', courseId, style);
      if (!fs.existsSync(glFile)) return true;
      const glData = readJson(glFile);
      for (const row of glData.skills || []) {
        const skill = skills.get(Number(row.id));
        if (!skill || !isGlobalReleased(skill) || row.mechanicsHash !== mechanicsHash(skill, 'global')) return true;
      }
    }
  }
  return false;
}

const existing = existingJpCourses();
if (checkRefresh) {
  const stale = [...existing.entries()]
    .filter(([id, info]) => info.simulated && simulatedCourseNeedsRefresh(id))
    .map(([id]) => id);
  process.stdout.write(`${JSON.stringify({ count: stale.length, courseIds: stale })}\n`);
  fs.rmSync(tmpRoot, { recursive: true, force: true });
  process.exit(0);
}
const requested = new Set();

if (args.courses) {
  for (const id of parseIdList(args.courses)) requested.add(id);
}
if (args['missing-races']) {
  const races = await fetchJson(racesUrl);
  const raceCourseIds = new Set((Array.isArray(races) ? races : []).map((r) => Number(r.course_id)).filter(Number.isInteger));
  for (const id of raceCourseIds) {
    if (kachiCourseIds.has(id) && !existing.has(id)) requested.add(id);
  }
}
if (args['all-missing-kachi']) {
  for (const id of kachiCourseIds) {
    if (!existing.has(id)) requested.add(id);
  }
}
if (args['refresh-simulated']) {
  for (const [id, info] of existing.entries()) {
    if (info.simulated && kachiCourseIds.has(id) && (force || simulatedCourseNeedsRefresh(id))) {
      requested.add(id);
    }
  }
}

const targetCourses = [...requested]
  .filter((id) => {
    if (!kachiCourseIds.has(id)) {
      process.stderr.write(`SKIP ${id}: course geometry not present in kachi course_data.json\n`);
      return false;
    }
    const info = existing.get(id);
    if (info && !info.simulated && !forceUtools) {
      process.stderr.write(`SKIP ${id}: already has live U-tools data (pass --force-utools to override)\n`);
      return false;
    }
    return true;
  })
  .sort((a, b) => a - b);

if (!targetCourses.length) {
  process.stdout.write('No courses to simulate.\n');
  fs.rmSync(tmpRoot, { recursive: true, force: true });
  process.exit(0);
}

const globalDifferentIds = [...skills.values()]
  .filter((skill) => isGlobalReleased(skill) && !mechanicsEqualAcrossServers(skill))
  .filter((skill) => Number(skill.rarity) !== 6 || scenarioEvolvedIds.includes(Number(skill.id)))
  .map((skill) => Number(skill.id))
  .filter(Number.isInteger);
const globalDiffIdsPath = path.join(tmpRoot, 'global-diff-ids.json');
fs.writeFileSync(globalDiffIdsPath, JSON.stringify(globalDifferentIds), 'utf8');

function prepareWorkerTools(workerId) {
  const workerRoot = path.join(tmpRoot, `worker-${workerId}`);
  const workerTools = path.join(workerRoot, 'uma-skill-tools');
  fs.mkdirSync(workerRoot, { recursive: true });
  const rootNodeModules = path.join(toolsDir, 'node_modules');
  fs.cpSync(toolsDir, workerTools, {
    recursive: true,
    filter: (source) => path.resolve(source) !== path.resolve(rootNodeModules),
  });
  if (fs.existsSync(rootNodeModules)) {
    fs.symlinkSync(rootNodeModules, path.join(workerTools, 'node_modules'), 'dir');
  }
  return workerTools;
}

function runBatch(workerTools, skillDataFile, { courseId, style, outPath, skillsFile = null }) {
  fs.copyFileSync(skillDataFile, path.join(workerTools, 'data', 'skill_data.json'));
  const cmdArgs = [
    'ts-node', '--transpile-only', RUNNER,
    '--course', String(courseId),
    '--style', style,
    '--samples', String(samples),
    '--out', outPath,
    '--include-ids-file', includeIdsPath,
  ];
  if (skillsFile) cmdArgs.push('--skills-file', skillsFile);

  return new Promise((resolve, reject) => {
    const child = spawn('npx', cmdArgs, {
      cwd: workerTools,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stderr = '';
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`batch exit ${code} for ${courseId}/${style}: ${stderr.trim()}`));
    });
  });
}

function toSkillRow(simRow, skill, server, now) {
  return {
    id: Number(simRow.id),
    expectedEffect: Number(simRow.expectedEffect),
    minEffect: Number(simRow.minEffect),
    p05Effect: Number(simRow.p05Effect),
    medianEffect: Number(simRow.medianEffect),
    p95Effect: Number(simRow.p95Effect),
    maxEffect: Number(simRow.maxEffect),
    stddevEffect: Number(simRow.stddevEffect),
    samples: Number(simRow.samples),
    mechanicsHash: mechanicsHash(skill, server),
    source: 'umalator-simulation',
    sourceUpdatedAt: now,
  };
}

const tasks = [];
for (const courseId of targetCourses) {
  for (const style of STYLES) {
    tasks.push({ courseId, style });
  }
}

let nextTask = 0;
let completed = 0;
const failures = [];
const tStart = Date.now();

async function worker(workerId) {
  const workerTools = prepareWorkerTools(workerId);
  const jpOutPath = path.join(tmpRoot, `w${workerId}-jp.json`);
  const glOutPath = path.join(tmpRoot, `w${workerId}-gl.json`);

  while (true) {
    const idx = nextTask++;
    if (idx >= tasks.length) return;
    const { courseId, style } = tasks[idx];
    const t0 = Date.now();
    try {
      await runBatch(workerTools, jpDataPath, { courseId, style, outPath: jpOutPath });
      const jpResult = readJson(jpOutPath);
      const now = new Date().toISOString();

      const jpRows = (jpResult.rows || [])
        .map((row) => {
          const skill = skills.get(Number(row.id));
          return skill ? toSkillRow(row, skill, 'jp', now) : null;
        })
        .filter(Boolean);

      const jpFile = normalizeEffectFile({
        server: 'jp',
        courseId,
        style,
        generatedAt: now,
        profile: {
          evaluator: EVALUATOR,
          courseSource: 'umalator-simulation',
          note: 'Simulated directly with patched kachi-dev Umalator (no live U-tools effect page published for this course yet). Automatically upgrades to live U-tools when published.',
          evaluatorRevision,
          horseStats: jpResult.horseStats,
          samples,
          timestep: jpResult.timestep,
        },
        skills: jpRows,
      });
      writeCompactEffectJson(effectFile(dbRoot, 'jp', courseId, style), jpFile);

      let glCount = 0;
      if (isGlobalCourseAvailable(courseId)) {
        const glById = new Map();
        for (const row of jpRows) {
          const skill = skills.get(Number(row.id));
          if (!isGlobalReleased(skill) || !mechanicsEqualAcrossServers(skill)) continue;
          glById.set(Number(row.id), {
            ...row,
            mechanicsHash: mechanicsHash(skill, 'global'),
          });
        }

        if (globalDifferentIds.length) {
          await runBatch(workerTools, globalDataPath, {
            courseId,
            style,
            outPath: glOutPath,
            skillsFile: globalDiffIdsPath,
          });
          const glDiffResult = readJson(glOutPath);
          for (const row of glDiffResult.rows || []) {
            const skill = skills.get(Number(row.id));
            if (!skill || !isGlobalReleased(skill)) continue;
            glById.set(Number(row.id), toSkillRow(row, skill, 'global', now));
          }
        }

        const glFile = normalizeEffectFile({
          server: 'global',
          courseId,
          style,
          generatedAt: now,
          profile: {
            evaluator: EVALUATOR,
            courseSource: 'umalator-simulation',
            note: 'Simulated directly with patched kachi-dev Umalator using Global skill mechanics (no live U-tools effect page published for this course yet).',
            evaluatorRevision,
            horseStats: jpResult.horseStats,
            samples,
            timestep: jpResult.timestep,
          },
          skills: [...glById.values()],
        });
        writeCompactEffectJson(effectFile(dbRoot, 'global', courseId, style), glFile);
        glCount = glFile.skills.length;
      }

      completed += 1;
      const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
      process.stdout.write(`[${completed}/${tasks.length}] ${courseId}/${style}: jp=${jpRows.length} global=${glCount} (${elapsed}s)\n`);
    } catch (error) {
      failures.push(`${courseId}/${style}: ${error.message}`);
      process.stderr.write(`FAIL ${courseId}/${style}: ${error.message}\n`);
    }
  }
}

const workerCount = Math.min(jobs, tasks.length);
process.stdout.write(`Simulating ${targetCourses.length} course(s) (${tasks.length} style jobs) with ${workerCount} worker(s), ${samples} samples.\n`);
await Promise.all(Array.from({ length: workerCount }, (_, id) => worker(id)));
fs.rmSync(tmpRoot, { recursive: true, force: true });

const totalSec = ((Date.now() - tStart) / 1000).toFixed(1);
process.stdout.write(`Done: ${completed}/${tasks.length} course/style pairs simulated in ${totalSec}s; ${failures.length} failure(s).\n`);
if (failures.length) process.exit(1);

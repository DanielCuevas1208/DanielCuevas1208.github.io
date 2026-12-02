import fs from 'node:fs';
import {
  RaceSolverBuilder,
  Perspective,
  buildSkillData,
  buildBaseStats,
  parseGroundCondition,
  parseWeather,
  parseSeason,
  parseTime,
  parseGrade,
} from './RaceSolverBuilder';
import { PosKeepMode, RaceSolver } from './RaceSolver';
import { Region, RegionList } from './Region';
import { CourseHelpers } from './CourseData';
import { getParser } from './ConditionParser';
import { ConditionsWithActivateCountsAsRandom } from './ActivationConditions';
import { ImmediatePolicy } from './ActivationSamplePolicy';

function arg(name: string, fallback: string | null = null) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
}

function required(name: string) {
  const value = arg(name);
  if (value == null) throw new Error(`Missing --${name}`);
  return value;
}

const courseId = Number(required('course'));
const style = required('style').toLowerCase();
const outFile = required('out');
const nsamples = Math.max(1, Number(arg('samples', '200')));
const timestepText = arg('timestep', '1/15')!;
const timestep = timestepText.includes('/')
  ? timestepText.split('/').map(Number).reduce((a, b) => a / b)
  : Number(timestepText);
const seedBase = Number.isInteger(Number(arg('seed'))) ? (Number(arg('seed')) >>> 0) : 0x6d2b79f5;
const skillsFile = arg('skills-file');
const includeIdsFile = arg('include-ids-file');

const STYLE_TO_STRATEGY: Record<string, string> = {
  runner: 'Nige',
  leader: 'Senkou',
  betweener: 'Sasi',
  chaser: 'Oikomi',
};
if (!STYLE_TO_STRATEGY[style]) throw new Error(`Unsupported style: ${style}`);

const course = CourseHelpers.getCourse(courseId);
const dist = Number(course.distance);
// Distance-scaled stamina ensures a realistic competitive baseline where the
// runner finishes cleanly without stamina collapse distorting velocity skills.
const stamina = dist <= 1400 ? 700
  : dist <= 1800 ? 900
  : dist <= 2200 ? 1100
  : dist <= 2600 ? 1300
  : 1500;

const horseDesc = {
  speed: 1700,
  stamina,
  power: 1400,
  guts: 1200,
  wisdom: 1200,
  strategy: STYLE_TO_STRATEGY[style],
  distanceAptitude: 'S',
  surfaceAptitude: 'A',
  strategyAptitude: 'A',
  mood: 2 as const,
};

const skillData: Record<string, any> = JSON.parse(fs.readFileSync('./data/skill_data.json', 'utf8'));
const parser = getParser(ConditionsWithActivateCountsAsRandom);
const wholeCourse = new RegionList();
wholeCourse.push(new Region(0, course.distance));
const baseHorse = buildBaseStats(horseDesc, 2);

const DEFAULT_ENV = Object.freeze({
  season: 'spring',
  weather: 'sunny',
  ground: 'good',
  time: 'midday',
  grade: 'g1',
});
const ENV_FIELDS: Record<string, { arg: keyof typeof DEFAULT_ENV; values: Record<number, string> }> = {
  season: { arg: 'season', values: { 1: 'spring', 2: 'summer', 3: 'autumn', 4: 'winter', 5: 'sakura' } },
  weather: { arg: 'weather', values: { 1: 'sunny', 2: 'cloudy', 3: 'rainy', 4: 'snowy' } },
  ground_condition: { arg: 'ground', values: { 1: 'good', 2: 'yielding', 3: 'soft', 4: 'heavy' } },
  time: { arg: 'time', values: { 0: 'notime', 1: 'morning', 2: 'midday', 3: 'evening', 4: 'night' } },
  grade: { arg: 'grade', values: { 100: 'g1', 200: 'g2', 300: 'g3', 400: 'op', 700: 'preop', 800: 'maiden', 900: 'debut', 999: 'daily' } },
};

function staticEnvironment(record: any) {
  let best = { score: -1, env: { ...DEFAULT_ENV } };
  for (const alt of record?.alternatives || []) {
    for (const branch of String(alt?.condition || '').split('@')) {
      const env: Record<string, string> = { ...DEFAULT_ENV };
      let score = 0;
      let conflict = false;
      for (const [field, info] of Object.entries(ENV_FIELDS)) {
        const match = branch.match(new RegExp(`(?:^|&)${field}==(-?\\d+)(?:&|$)`));
        if (!match) continue;
        const value = info.values[Number(match[1])];
        if (!value) {
          conflict = true;
          break;
        }
        env[info.arg] = value;
        score += 1;
      }
      if (!conflict && score > best.score) best = { score, env: env as typeof DEFAULT_ENV };
    }
  }
  return best.env;
}

function derivedCourseSeed() {
  let x = (seedBase ^ courseId) >>> 0;
  for (const ch of style) x = Math.imul(x ^ ch.charCodeAt(0), 16777619) >>> 0;
  return x >>> 0;
}

const courseSeed = derivedCourseSeed();
const baselineCache = new Map<string, Float64Array[]>();

function getBaselineTraces(env: typeof DEFAULT_ENV, count: number): Float64Array[] {
  const key = `${env.season}/${env.weather}/${env.ground}/${env.time}/${env.grade}:${count}`;
  const cached = baselineCache.get(key);
  if (cached) return cached;

  const gen = new RaceSolverBuilder(count)
    .seed(courseSeed)
    .course(courseId)
    .horse(horseDesc)
    .ground(env.ground)
    .weather(env.weather)
    .season(env.season)
    .time(env.time)
    .grade(env.grade)
    .posKeepMode(PosKeepMode.Approximate)
    .skillWisdomCheck(false)
    .withActivateCountsAsRandom()
    .build();

  const traces: Float64Array[] = [];
  const maxSteps = Math.ceil((dist / 8) / timestep) + 400;
  for (let i = 0; i < count; i++) {
    const s0 = gen.next().value as RaceSolver;
    const positions: number[] = [0];
    // Run slightly past finish distance so a slower skilled run never outruns the trace.
    while (s0.pos < dist + 80 && positions.length < maxSteps) {
      s0.step(timestep);
      positions.push(s0.pos);
    }
    traces.push(Float64Array.from(positions));
  }
  baselineCache.set(key, traces);
  return traces;
}

function quantile(sorted: number[], p: number) {
  if (sorted.length === 1) return sorted[0];
  const x = (sorted.length - 1) * p;
  const lo = Math.floor(x);
  const hi = Math.ceil(x);
  const t = x - lo;
  return sorted[lo] * (1 - t) + sorted[hi] * t;
}

function round6(v: number) {
  return Math.round(v * 1e6) / 1e6;
}

const explicitSkillIds = skillsFile
  ? new Set((JSON.parse(fs.readFileSync(skillsFile, 'utf8')) as number[]).map(String))
  : null;
const allowedEvolvedIds = includeIdsFile
  ? new Set((JSON.parse(fs.readFileSync(includeIdsFile, 'utf8')) as number[]).map(String))
  : new Set<string>();

const targetIds = explicitSkillIds
  ? [...explicitSkillIds].filter((id) => Object.prototype.hasOwnProperty.call(skillData, id))
  : Object.keys(skillData);

const rows: Array<Record<string, unknown>> = [];
let skippedImpossible = 0;
let skippedZero = 0;
let errors = 0;

for (const idStr of targetIds) {
  const id = Number(idStr);
  const rec = skillData[idStr];
  if (!rec) continue;
  // Character-exclusive evolved skills (rarity 6) are omitted unless explicitly
  // allowed (e.g. scenario-evolved skills), matching U-tools course tables.
  if (!explicitSkillIds && Number(rec.rarity) === 6 && !allowedEvolvedIds.has(idStr)) {
    skippedImpossible += 1;
    continue;
  }

  const env = staticEnvironment(rec);
  try {
    const raceParams = {
      mood: 2 as const,
      groundCondition: parseGroundCondition(env.ground),
      weather: parseWeather(env.weather),
      season: parseSeason(env.season),
      time: parseTime(env.time),
      grade: parseGrade(env.grade),
      popularity: 1,
      skillId: '',
      orderRange: null,
      numUmas: 9,
    };
    const sd = buildSkillData(baseHorse, raceParams, course, wholeCourse, parser, idStr, Perspective.Self);
    const active = (sd || []).filter((t: any) => t.regions.some((r: any) => r.start < dist));
    if (!active.length) {
      skippedImpossible += 1;
      continue;
    }

    const condText = (rec.alternatives || [])
      .map((a: any) => `${a.precondition || ''}&${a.condition || ''}`)
      .join('@');
    const isDeterministic = active.every((t: any) => t.samplePolicy === ImmediatePolicy)
      && !/random_lot/.test(condText);
    const sampleCount = isDeterministic ? 1 : nsamples;

    const baselineTraces = getBaselineTraces(env, sampleCount);
    const skilled = new RaceSolverBuilder(sampleCount)
      .seed(courseSeed)
      .course(courseId)
      .horse(horseDesc)
      .ground(env.ground)
      .weather(env.weather)
      .season(env.season)
      .time(env.time)
      .grade(env.grade)
      .posKeepMode(PosKeepMode.Approximate)
      .skillWisdomCheck(false)
      .withActivateCountsAsRandom()
      .addSkill(idStr, Perspective.Self)
      .build();

    const gains: number[] = [];
    for (let i = 0; i < sampleCount; i++) {
      const next = skilled.next();
      if (next.done) throw new Error(`Builder ended at sample ${i}`);
      const s = next.value as RaceSolver;
      let steps = 0;
      while (s.pos < dist) {
        s.step(timestep);
        steps += 1;
      }
      const trace = baselineTraces[i];
      const basePos = steps < trace.length ? trace[steps] : trace[trace.length - 1];
      gains.push((s.pos - basePos) / 2.5);
    }

    gains.sort((a, b) => a - b);
    const mean = gains.reduce((a, b) => a + b, 0) / gains.length;
    const min = gains[0];
    const max = gains[gains.length - 1];
    if (Math.abs(mean) < 1e-6 && Math.abs(min) < 1e-6 && Math.abs(max) < 1e-6) {
      skippedZero += 1;
      continue;
    }

    const variance = gains.reduce((sum, x) => sum + (x - mean) ** 2, 0) / gains.length;
    rows.push({
      id,
      expectedEffect: round6(mean),
      minEffect: round6(min),
      p05Effect: round6(quantile(gains, 0.05)),
      medianEffect: round6(quantile(gains, 0.5)),
      p95Effect: round6(quantile(gains, 0.95)),
      maxEffect: round6(max),
      stddevEffect: round6(Math.sqrt(variance)),
      samples: sampleCount,
    });
  } catch {
    errors += 1;
  }
}

rows.sort((a, b) => Number(b.expectedEffect) - Number(a.expectedEffect) || Number(a.id) - Number(b.id));

fs.writeFileSync(
  outFile,
  JSON.stringify({
    courseId,
    style,
    horseStats: {
      speed: horseDesc.speed,
      stamina: horseDesc.stamina,
      power: horseDesc.power,
      guts: horseDesc.guts,
      wisdom: horseDesc.wisdom,
      distanceAptitude: horseDesc.distanceAptitude,
      surfaceAptitude: horseDesc.surfaceAptitude,
      strategyAptitude: horseDesc.strategyAptitude,
      mood: horseDesc.mood,
    },
    samples: nsamples,
    timestep: timestepText,
    seed: courseSeed,
    stats: {
      evaluated: targetIds.length,
      kept: rows.length,
      skippedImpossible,
      skippedZero,
      errors,
    },
    rows,
  }),
  'utf8',
);

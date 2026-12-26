// Laden, Prüfen und Anzeigen des Plans.
import planJson from '../data/plan.json';
import { DAY_KEYS, type Exercise, type ExerciseGuide, type Plan } from './types';

export const defaultPlan = planJson as unknown as Plan;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: unknown): v is string => typeof v === 'string';

/** Prüft einen Plan. Leere Liste = alles in Ordnung. */
export function validatePlan(input: unknown): string[] {
  const errors: string[] = [];
  if (!isObj(input)) return ['Der Plan ist kein JSON-Objekt.'];
  const p = input as Record<string, unknown>;

  const phases = Array.isArray(p.phases) ? (p.phases as Record<string, unknown>[]) : [];
  if (phases.length === 0) errors.push('"phases" fehlt oder ist leer.');
  const phaseIds = new Set<number>();
  phases.forEach((ph, i) => {
    if (!isNum(ph.id)) errors.push(`phases[${i}]: "id" fehlt.`);
    else phaseIds.add(ph.id);
    const rpe = ph.rpe as Record<string, unknown> | undefined;
    if (!isObj(rpe) || !isNum(rpe.min) || !isNum(rpe.max) || rpe.min > rpe.max) {
      errors.push(`phases[${i}]: "rpe" braucht min ≤ max.`);
    }
    const shots = ph.shotsPerWeek as Record<string, unknown> | undefined;
    if (!isObj(shots) || !isNum(shots.min) || !isNum(shots.max)) {
      errors.push(`phases[${i}]: "shotsPerWeek" braucht min und max.`);
    }
  });

  const ladder = p.pressureLadder as Record<string, unknown> | undefined;
  const levels = new Set<number>();
  if (!isObj(ladder) || !Array.isArray(ladder.levels)) {
    errors.push('"pressureLadder.levels" fehlt.');
  } else {
    (ladder.levels as Record<string, unknown>[]).forEach((l) => isNum(l.level) && levels.add(l.level));
    if (!isNum(ladder.minRoutineRate) || ladder.minRoutineRate < 0 || ladder.minRoutineRate > 1) {
      errors.push('"pressureLadder.minRoutineRate" muss zwischen 0 und 1 liegen (z. B. 0.7).');
    }
    const ch = ladder.challenge as Record<string, unknown> | undefined;
    if (!isObj(ch) || !isNum(ch.hits) || !isNum(ch.of) || ch.of <= 0 || ch.hits > ch.of) {
      errors.push('"pressureLadder.challenge" braucht hits ≤ of.');
    }
  }

  const weeks = Array.isArray(p.weeks) ? (p.weeks as Record<string, unknown>[]) : [];
  if (weeks.length === 0) errors.push('"weeks" fehlt oder ist leer.');
  const weekIds = new Set<string>();
  weeks.forEach((w, wi) => {
    const wName = isStr(w.id) ? w.id : `weeks[${wi}]`;
    if (!isStr(w.id)) errors.push(`weeks[${wi}]: "id" fehlt.`);
    else if (weekIds.has(w.id)) errors.push(`Woche ${w.id} ist doppelt.`);
    else weekIds.add(w.id);
    if (!isNum(w.phase) || !phaseIds.has(w.phase)) errors.push(`${wName}: Phase ${String(w.phase)} gibt es nicht.`);
    const days = w.days as Record<string, unknown> | undefined;
    if (!isObj(days)) {
      errors.push(`${wName}: "days" fehlt.`);
      return;
    }
    for (const key of DAY_KEYS) {
      const s = days[key] as Record<string, unknown> | undefined;
      const where = `${wName}.${key}`;
      if (!isObj(s)) {
        errors.push(`${where}: Tag fehlt.`);
        continue;
      }
      if (!isStr(s.title)) errors.push(`${where}: "title" fehlt.`);
      if (s.type !== 'training' && s.type !== 'recovery') errors.push(`${where}: "type" muss "training" oder "recovery" sein.`);
      if (!Array.isArray(s.blocks)) {
        errors.push(`${where}: "blocks" fehlt.`);
        continue;
      }
      const ids = new Set<string>();
      (s.blocks as Record<string, unknown>[]).forEach((b, bi) => {
        if (!Array.isArray(b.exercises)) {
          errors.push(`${where}.blocks[${bi}]: "exercises" fehlt.`);
          return;
        }
        (b.exercises as Record<string, unknown>[]).forEach((e, ei) => {
          const ew = `${where}.blocks[${bi}].exercises[${ei}]`;
          if (!isStr(e.id)) errors.push(`${ew}: "id" fehlt.`);
          else if (ids.has(e.id)) errors.push(`${where}: Übungs-ID "${e.id}" ist doppelt.`);
          else ids.add(e.id);
          if (!isStr(e.name)) errors.push(`${ew}: "name" fehlt.`);
          for (const f of ['sets', 'durationSec', 'restSec', 'shots'] as const) {
            if (e[f] !== undefined && (!isNum(e[f]) || (e[f] as number) < 0)) {
              errors.push(`${ew}: "${f}" muss eine Zahl ≥ 0 sein.`);
            }
          }
          if (e.pressureLevel !== undefined && (!isNum(e.pressureLevel) || (levels.size > 0 && !levels.has(e.pressureLevel)))) {
            errors.push(`${ew}: Druckstufe ${String(e.pressureLevel)} gibt es nicht.`);
          }
        });
      });
    }
  });

  const schedules = p.schedules as Record<string, unknown> | undefined;
  if (!isObj(schedules) || Object.keys(schedules).length === 0) {
    errors.push('"schedules" fehlt.');
  } else {
    for (const [len, list] of Object.entries(schedules)) {
      if (!Array.isArray(list) || list.length === 0) {
        errors.push(`schedules.${len}: Liste fehlt.`);
        continue;
      }
      if (list.length !== Number(len)) errors.push(`schedules.${len}: hat ${list.length} statt ${len} Wochen.`);
      list.forEach((id) => {
        if (!weekIds.has(id as string)) errors.push(`schedules.${len}: Woche "${String(id)}" gibt es nicht.`);
      });
    }
  }

  const mental = p.mental as Record<string, unknown> | undefined;
  const breathing = isObj(mental) ? (mental.breathing as Record<string, unknown>) : undefined;
  if (!isObj(breathing) || !isNum(breathing.cycles) || !isNum(breathing.inhaleSec) || !isNum(breathing.exhaleSec)) {
    errors.push('"mental.breathing" braucht cycles, inhaleSec und exhaleSec.');
  }
  if (!isObj(mental) || !Array.isArray(mental.journal)) errors.push('"mental.journal" fehlt.');
  const vt = isObj(mental) ? (mental.visualizationTest as Record<string, unknown> | undefined) : undefined;
  if (vt !== undefined) {
    const scale = vt.scale as Record<string, unknown> | undefined;
    if (!isObj(scale) || !isNum(scale.min) || !isNum(scale.max) || scale.min >= scale.max) {
      errors.push('"mental.visualizationTest.scale" braucht min < max.');
    }
    if (!isNum(vt.imagineSec) || vt.imagineSec <= 0) errors.push('"mental.visualizationTest.imagineSec" muss > 0 sein.');
    const items = Array.isArray(vt.items) ? (vt.items as Record<string, unknown>[]) : [];
    if (items.length === 0) errors.push('"mental.visualizationTest.items" fehlt oder ist leer.');
    const itemIds = new Set<string>();
    items.forEach((it, i) => {
      if (!isStr(it.id)) errors.push(`mental.visualizationTest.items[${i}]: "id" fehlt.`);
      else if (itemIds.has(it.id)) errors.push(`mental.visualizationTest: Szene "${it.id}" ist doppelt.`);
      else itemIds.add(it.id);
      for (const f of ['dimension', 'scene', 'question', 'tip'] as const) {
        if (!isStr(it[f])) errors.push(`mental.visualizationTest.items[${i}]: "${f}" fehlt.`);
      }
    });
    if (!Array.isArray(vt.levels) || vt.levels.length === 0) errors.push('"mental.visualizationTest.levels" fehlt.');
  }
  if (!isObj(p.groinRule) || !isNum((p.groinRule as Record<string, unknown>).lockHours)) {
    errors.push('"groinRule.lockHours" fehlt.');
  }
  if (!isObj(p.progressionRule)) errors.push('"progressionRule" fehlt.');
  if (p.guides !== undefined) {
    if (!isObj(p.guides)) errors.push('"guides" muss ein Objekt sein.');
    else {
      for (const [id, g] of Object.entries(p.guides as Record<string, unknown>)) {
        const guide = g as Record<string, unknown>;
        if (!isObj(guide) || !Array.isArray(guide.steps) || guide.steps.length === 0 || !guide.steps.every(isStr)) {
          errors.push(`guides.${id}: "steps" braucht mindestens einen Schritt (Text).`);
        } else if (guide.tips !== undefined && (!Array.isArray(guide.tips) || !guide.tips.every(isStr))) {
          errors.push(`guides.${id}: "tips" muss eine Liste von Texten sein.`);
        } else if (guide.setup !== undefined && !isStr(guide.setup)) {
          errors.push(`guides.${id}: "setup" muss ein Text sein.`);
        }
      }
    }
  }
  return errors;
}

/** Anleitung zu einer Übung (oder undefined). */
export function guideFor(plan: Plan, ex: Exercise): ExerciseGuide | undefined {
  return plan.guides?.[ex.guideId ?? ex.id];
}

/** Wochenlängen, die der Plan anbietet, z. B. [4, 6]. */
export function availableBreakLengths(plan: Plan): number[] {
  return Object.keys(plan.schedules)
    .map(Number)
    .filter((n) => Number.isFinite(n))
    .sort((a, b) => a - b);
}

/** Wie im Plan: "45 s", "90 s", "4 Min." */
export function formatSeconds(sec: number): string {
  if (sec >= 120 && sec % 60 === 0) return `${sec / 60} Min.`;
  if (sec >= 120) return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} Min.`;
  return `${sec} s`;
}

/** Mengenangabe einer Übung, z. B. "3 × 8 pro Bein" oder "2 × 6 Schüsse". */
export function formatDose(ex: Exercise): string {
  if (ex.dose) return ex.dose;
  let inner = '';
  if (ex.reps !== undefined) inner = String(ex.reps);
  else if (ex.durationSec !== undefined) inner = formatSeconds(ex.durationSec);
  else if (ex.shots !== undefined && ex.shots > 0) inner = `${ex.shots} Schüsse`;
  else if (ex.distance) inner = ex.distance;
  if (ex.reps !== undefined && ex.distance) inner = `${inner} × ${ex.distance}`;

  let text: string;
  if (ex.sets !== undefined && ex.sets > 1 && inner) text = `${ex.sets} × ${inner}`;
  else if (ex.sets !== undefined && ex.sets > 1) text = `${ex.sets} ${ex.setLabel ?? 'Sätze'}`;
  else if (inner) text = inner;
  else if (ex.sets !== undefined) text = `${ex.sets} ${ex.setLabel ?? 'Satz'}`;
  else text = '';
  if (ex.perSide) text = `${text} ${ex.perSide}`.trim();
  return text;
}

export function formatRest(ex: Exercise): string | null {
  if (ex.restNote && ex.restSec) return `Pause ${formatSeconds(ex.restSec)} (${ex.restNote})`;
  if (ex.restNote) return `Pause: ${ex.restNote}`;
  if (ex.restSec) return `Pause ${formatSeconds(ex.restSec)}`;
  return null;
}

/** Anzahl abhakbarer Sätze einer Übung. */
export function setCount(ex: Exercise): number {
  if (ex.shots !== undefined) return 0; // Schüsse werden einzeln erfasst
  if (ex.testKey) return 0;
  return ex.sets ?? 1;
}

/** Ziel-Schusszahl einer Übung (0 = frei). */
export function shotTarget(ex: Exercise): number {
  if (ex.shots === undefined) return 0;
  return ex.shots * (ex.sets ?? 1);
}

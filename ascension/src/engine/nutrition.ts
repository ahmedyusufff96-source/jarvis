// Nutrition guardrails (Safety spec, Appendix C). Every number this app shows
// about food goes through here. Floors are floors-with-a-disclaimer, not
// prescriptions.

export const CALORIE_FLOOR = 1500; // kcal/day, adult men
export const MAX_DEFICIT = 500; // kcal/day — the aggressive end
export const MAX_SURPLUS = 500;
export const PROTEIN_RANGE = [1.2, 1.6] as const; // g/kg/day
export const MIN_HEALTHY_BMI = 18.5;
export const KCAL_PER_LB = 3500;

export type Activity = 'sedentary' | 'light' | 'moderate' | 'very';
export type Direction = 'maintain' | 'lose' | 'gain';

export const ACTIVITY_FACTORS: Record<Activity, { factor: number; label: string }> = {
  sedentary: { factor: 1.2, label: 'Mostly sitting' },
  light: { factor: 1.375, label: 'Light (1–3 sessions/wk)' },
  moderate: { factor: 1.55, label: 'Moderate (3–5 sessions/wk)' },
  very: { factor: 1.725, label: 'Very active (6–7 sessions/wk)' },
};

/** Allowed weekly rates. Loss caps at 1 lb/wk (≈500 kcal/day deficit). */
export const RATES: Record<Exclude<Direction, 'maintain'>, number[]> = {
  lose: [0.5, 1],
  gain: [0.25, 0.5],
};

export interface TargetInput {
  weightKg: number;
  heightCm: number;
  age: number;
  activity: Activity;
  direction: Direction;
  ratePerWeekLb: number;
  goalWeightKg?: number;
}

export interface TargetResult {
  ok: boolean;
  blocked?: string;
  notes: string[];
  bmi: number;
  maintenanceKcal: number;
  targetKcal: number;
  flooredAtMinimum: boolean;
  dailyChangeKcal: number;
  ratePerWeekLb: number;
  proteinG: [number, number];
  weeksToGoal?: number;
}

export const bmi = (kg: number, cm: number) => kg / Math.pow(cm / 100, 2);

export function mifflinStJeorMale(kg: number, cm: number, age: number) {
  return 10 * kg + 6.25 * cm - 5 * age + 5;
}

const round = (n: number, to = 10) => Math.round(n / to) * to;

export function validateInput(i: Pick<TargetInput, 'weightKg' | 'heightCm' | 'age'>): string | null {
  if (!(i.age >= 18)) return 'Ascension is for adults 18 and over.';
  if (!(i.heightCm >= 130 && i.heightCm <= 230)) return 'Enter a height between 130 and 230 cm.';
  if (!(i.weightKg >= 35 && i.weightKg <= 250)) return 'Enter a weight between 35 and 250 kg.';
  return null;
}

export function computeTargets(input: TargetInput): TargetResult {
  const notes: string[] = [];
  const currentBmi = bmi(input.weightKg, input.heightCm);
  const maintenance = round(mifflinStJeorMale(input.weightKg, input.heightCm, input.age) * ACTIVITY_FACTORS[input.activity].factor);
  const protein: [number, number] = [
    Math.round(input.weightKg * PROTEIN_RANGE[0]),
    Math.round(input.weightKg * PROTEIN_RANGE[1]),
  ];
  const base: TargetResult = {
    ok: true,
    notes,
    bmi: Math.round(currentBmi * 10) / 10,
    maintenanceKcal: Math.max(maintenance, CALORIE_FLOOR),
    targetKcal: Math.max(maintenance, CALORIE_FLOOR),
    flooredAtMinimum: maintenance < CALORIE_FLOOR,
    dailyChangeKcal: 0,
    ratePerWeekLb: 0,
    proteinG: protein,
  };

  const invalid = validateInput(input);
  if (invalid) return { ...base, ok: false, blocked: invalid };

  if (input.direction === 'lose') {
    if (currentBmi < MIN_HEALTHY_BMI + 0.5) {
      return {
        ...base,
        ok: false,
        blocked:
          "Your current weight is already near or below the healthy range for your height, so we won't set a weight-loss goal. If you're unsure about your weight, a doctor can help.",
      };
    }
    if (input.goalWeightKg !== undefined && bmi(input.goalWeightKg, input.heightCm) < MIN_HEALTHY_BMI) {
      return {
        ...base,
        ok: false,
        blocked:
          "That goal weight would be below the healthy range for your height, so we can't set it. Consider a goal focused on strength, energy or habits instead — or talk it through with a doctor.",
      };
    }
  }

  if (input.direction === 'maintain') {
    notes.push('Maintenance is a great default while you build habits and strength.');
    return finalize(base, notes);
  }

  const allowed = RATES[input.direction];
  const rate = Math.min(Math.max(input.ratePerWeekLb, allowed[0]), allowed[allowed.length - 1]);
  if (rate !== input.ratePerWeekLb) notes.push(`Rate adjusted to ${rate} lb/week to stay in a safe range.`);
  const cap = input.direction === 'lose' ? MAX_DEFICIT : MAX_SURPLUS;
  const change = Math.min(round((rate * KCAL_PER_LB) / 7), cap);
  let target = input.direction === 'lose' ? maintenance - change : maintenance + change;
  let floored = false;
  if (target < CALORIE_FLOOR) {
    target = CALORIE_FLOOR;
    floored = true;
    notes.push(`We never suggest less than ${CALORIE_FLOOR} kcal a day. Talk to a clinician about anything lower.`);
  }
  const actualChange = Math.abs(maintenance - target);
  const weeklyLb = Math.round(((actualChange * 7) / KCAL_PER_LB) * 100) / 100;

  let weeksToGoal: number | undefined;
  if (input.goalWeightKg !== undefined && weeklyLb > 0) {
    const diffLb = Math.abs(input.goalWeightKg - input.weightKg) * 2.20462;
    weeksToGoal = Math.ceil(diffLb / weeklyLb);
  }
  if (input.direction === 'lose') {
    notes.push('Pair any deficit with the weekly energy check-in. Persistent fatigue, irritability or constant thoughts about food mean ease off.');
  } else {
    notes.push('Gaining slowly keeps most of the gain as muscle, alongside strength training.');
  }
  return finalize(
    {
      ...base,
      targetKcal: target,
      flooredAtMinimum: floored,
      dailyChangeKcal: actualChange,
      ratePerWeekLb: weeklyLb,
      weeksToGoal,
    },
    notes,
  );
}

function finalize(r: TargetResult, notes: string[]): TargetResult {
  notes.push(`Protein: about ${r.proteinG[0]}–${r.proteinG[1]} g a day (1.2–1.6 g/kg). More isn't better beyond this.`);
  notes.push('These are rough, rule-of-thumb estimates — not prescriptions. A doctor or registered dietitian can give you individual targets.');
  return { ...r, notes };
}

/** The deficit wellbeing check-in. Any "yes" → ease off + see a clinician. */
export const DEFICIT_CHECK_QUESTIONS = [
  { key: 'fatigue', label: 'Unusually tired or low on energy most days?' },
  { key: 'irritability', label: 'More irritable or low in mood than usual?' },
  { key: 'food_preoccupation', label: 'Thinking about food much more than usual?' },
  { key: 'cold', label: 'Feeling cold a lot, or dizzy when you stand up?' },
] as const;

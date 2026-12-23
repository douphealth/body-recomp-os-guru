// One set of safety rules for the 8-week plan and every calculator.
//
// Sources: the NHS adult BMI tool excludes under-18s, pregnancy and people who have or may
// have an eating disorder. WHO/NHS: a BMI under 18.5 is underweight; WHO: under 17 is moderate
// thinness. NHS: do not try to lose weight during pregnancy. The exact cut-offs marked
// "app choice" are deliberately cautious and are not taken from a guideline.

export type EnergyGoal = 'fat-loss' | 'lean-muscle' | 'recomp' | 'maintenance';
export type Sex = 'male' | 'female';

export const UNDERWEIGHT_BMI = 18.5;
/** Below this the app gives no numbers at all. */
export const MIN_BMI = 17;
/** App choice: a deficit is not suggested to someone close to underweight. */
export const MIN_BMI_FOR_DEFICIT = 20;
/** App choice: the app never lowers a target below this, and never below resting energy. */
export const MIN_DEFICIT_TARGET = 1500;

export const bmiOf = (weightKg: number, heightCm: number) => weightKg / (heightCm / 100) ** 2;

export const restingEnergy = (sex: Sex, weightKg: number, heightCm: number, age: number) =>
  10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161);

const within = (x: number, min: number, max: number) => Number.isFinite(x) && x >= min && x <= max;

/** A message for the visitor when we should not calculate, or null when we can. */
export function profileProblem(p: { age: number; heightCm: number; weightKg: number }): string | null {
  if (Number.isFinite(p.age) && p.age < 18)
    return 'This tool is for adults aged 18 or over. Children and teenagers are still growing and need different advice. Please speak to a parent and a doctor.';
  if (!within(p.age, 18, 100)) return 'Enter an age from 18 to 100.';
  if (!within(p.heightCm, 100, 250)) return 'Enter a height from 100 to 250 cm (39 to 98 in).';
  if (!within(p.weightKg, 30, 300)) return 'Enter a weight from 30 to 300 kg (66 to 661 lb).';
  const bmi = bmiOf(p.weightKg, p.heightCm);
  if (bmi < MIN_BMI)
    return 'This weight is very low for this height, so we do not give calorie or training numbers. If the measurements are right, please see a doctor before changing how you eat or exercise.';
  if (bmi > 90) return 'Please check the height and weight. They do not seem to belong together.';
  return null;
}

export function energyTarget(p: {
  goal: EnergyGoal;
  sex: Sex;
  weightKg: number;
  heightCm: number;
  bmr: number;
  tdee: number;
  bodyFatPercent?: number;
}): { kcal: number; notes: string[]; deficit: boolean } {
  const bmi = bmiOf(p.weightKg, p.heightCm);
  const notes: string[] = [];
  if (bmi < UNDERWEIGHT_BMI)
    notes.push('Your weight is in the underweight range for your height. Please talk to a doctor before you start. We do not suggest eating less, and strength training is limited to 3 days a week.');

  if (p.goal === 'fat-loss') {
    const lowFat = p.bodyFatPercent !== undefined && p.bodyFatPercent < (p.sex === 'female' ? 15 : 8);
    const lowNeeds = p.tdee < MIN_DEFICIT_TARGET;
    if (bmi >= MIN_BMI_FOR_DEFICIT && !lowFat && !lowNeeds) {
      return { kcal: Math.min(p.tdee, Math.max(p.bmr, MIN_DEFICIT_TARGET, Math.round(p.tdee * 0.85))), notes, deficit: true };
    }
    if (bmi >= UNDERWEIGHT_BMI) {
      const why =
        bmi < MIN_BMI_FOR_DEFICIT
          ? 'your weight is already near the lower end of the healthy range'
          : lowFat
            ? 'the body fat you entered is already low'
            : 'your estimated energy needs are already low';
      notes.push(`We have not lowered your calories, because ${why}. The target shown is to keep your weight steady. Speak to a doctor or dietitian if you want to lose weight.`);
    }
    return { kcal: p.tdee, notes, deficit: false };
  }
  return { kcal: p.goal === 'lean-muscle' ? Math.round(p.tdee * 1.05) : p.tdee, notes, deficit: false };
}

/** App choice: above BMI 30, protein is based on the weight at BMI 30, to avoid very high amounts. */
export const proteinWeight = (weightKg: number, heightCm: number) => Math.min(weightKg, 30 * (heightCm / 100) ** 2);

export type Macros = {
  calorieTarget: number;
  proteinGrams: number;
  carbGrams: number;
  fatGrams: number;
  proteinPercent: number;
  carbPercent: number;
  fatPercent: number;
};

export function splitMacros(kcal: number, weightKg: number, heightCm: number, goal: EnergyGoal, diet: string): Macros {
  const factor = diet === 'high-protein' || goal === 'fat-loss' ? 2 : 1.6;
  const proteinGrams = Math.min(Math.round(proteinWeight(weightKg, heightCm) * factor), Math.floor((kcal * 0.35) / 4));
  const proteinCals = proteinGrams * 4;
  const carbGrams =
    diet === 'keto' ? Math.max(0, Math.round((kcal * 0.05) / 4)) : Math.max(0, Math.round((kcal - proteinCals - Math.round((kcal * 0.3) / 9) * 9) / 4));
  const fatGrams = Math.max(0, Math.round((kcal - proteinCals - carbGrams * 4) / 9));
  const calorieTarget = proteinCals + carbGrams * 4 + fatGrams * 9;
  const proteinPercent = Math.round((proteinCals / calorieTarget) * 100);
  const carbPercent = Math.round(((carbGrams * 4) / calorieTarget) * 100);
  return { calorieTarget, proteinGrams, carbGrams, fatGrams, proteinPercent, carbPercent, fatPercent: 100 - proteinPercent - carbPercent };
}

/** U.S. Navy circumference method (Hodgdon and Beckett), all lengths in cm. Null when the inputs cannot be right. */
export function navyBodyFat(sex: Sex, heightCm: number, waistCm: number, neckCm: number, hipCm: number): number | null {
  const girth = sex === 'male' ? waistCm - neckCm : waistCm + hipCm - neckCm;
  if (![heightCm, waistCm, neckCm].every((n) => Number.isFinite(n) && n > 0) || !(girth > 0)) return null;
  const density =
    sex === 'male'
      ? 1.0324 - 0.19077 * Math.log10(girth) + 0.15456 * Math.log10(heightCm)
      : 1.29579 - 0.35004 * Math.log10(girth) + 0.221 * Math.log10(heightCm);
  const bf = Math.round((495 / density - 450) * 10) / 10;
  return bf >= 2 && bf <= 65 ? bf : null;
}

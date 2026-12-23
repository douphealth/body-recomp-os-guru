import { describe, expect, it } from 'vitest';
import { calculatePlan, type UserInputs } from '../lib/calculations';
import { bmiOf, energyTarget, navyBodyFat, profileProblem, restingEnergy, splitMacros } from '../lib/safety';
import { buildPlanPDF } from '../lib/pdf-generator';
import { allSEOPageSlugs, seoPages } from '../lib/seo-pages';

const base: UserInputs = { age: 35, sex: 'male', heightCm: 180, weightKg: 80, bodyFatPercent: 20, goal: 'fat-loss', workoutFrequency: 4, stepCount: 7000, dietStyle: 'standard', equipmentAccess: 'gym', runningInterest: false, experience: 'beginner', sessionMinutes: 45 };

describe('safety rules', () => {
  it('matches the published Mifflin-St Jeor equation', () => {
    expect(restingEnergy('male', 80, 180, 35)).toBe(1755);
    expect(restingEnergy('female', 60, 165, 30)).toBe(1320.25);
  });

  it('refuses minors, very low weight, empty and impossible numbers', () => {
    expect(profileProblem({ age: 14, heightCm: 165, weightKg: 42 })).toMatch(/18 or over/);
    expect(profileProblem({ age: 30, heightCm: 180, weightKg: 50 })).toMatch(/doctor/);
    expect(profileProblem({ age: NaN, heightCm: 180, weightKg: 80 })).toMatch(/age/);
    expect(profileProblem({ age: 30, heightCm: 180, weightKg: NaN })).toMatch(/weight/);
    expect(profileProblem({ age: 30, heightCm: 110, weightKg: 200 })).toMatch(/check/);
    expect(profileProblem({ age: 30, heightCm: 175, weightKg: 80 })).toBeNull();
    expect(() => calculatePlan({ ...base, weightKg: 50 })).toThrow(/doctor/);
  });

  it('never makes an unsafe deficit for any adult it accepts', () => {
    let checked = 0;
    for (const sex of ['male', 'female'] as const)
      for (let age = 18; age <= 100; age += 4)
        for (let heightCm = 140; heightCm <= 210; heightCm += 5)
          for (let weightKg = 30; weightKg <= 250; weightKg += 5) {
            if (profileProblem({ age, heightCm, weightKg })) continue;
            const bmr = Math.round(restingEnergy(sex, weightKg, heightCm, age));
            for (const factor of [1.2, 1.55, 1.9]) {
              const tdee = Math.round(bmr * factor);
              const r = energyTarget({ goal: 'fat-loss', sex, weightKg, heightCm, bmr, tdee });
              checked++;
              expect(r.kcal).toBeLessThanOrEqual(tdee);
              if (r.kcal < tdee) {
                expect(bmiOf(weightKg, heightCm)).toBeGreaterThanOrEqual(20);
                expect(r.kcal).toBeGreaterThanOrEqual(Math.max(bmr, 1500));
                expect(r.kcal).toBeGreaterThanOrEqual(Math.floor(tdee * 0.85));
              }
              const m = splitMacros(r.kcal, weightKg, heightCm, 'fat-loss', 'standard');
              expect(m.proteinGrams * 4).toBeLessThanOrEqual(r.kcal * 0.35 + 1);
              expect(m.proteinGrams * 4 + m.carbGrams * 4 + m.fatGrams * 9).toBe(m.calorieTarget);
              expect(Math.abs(m.calorieTarget - r.kcal)).toBeLessThanOrEqual(5);
            }
          }
    expect(checked).toBeGreaterThan(20000);
  }, 30000); // over 20,000 profiles: slow machines need more than the default 5 s

  it('warns an underweight adult and limits training to 3 days', () => {
    const p = calculatePlan({ ...base, weightKg: 57, workoutFrequency: 6 });
    expect(p.safetyNotes.join(' ')).toMatch(/underweight/);
    expect(p.trainingPlan.every((w) => w.days.length === 3)).toBe(true);
    const pages = (buildPlanPDF(p, { ...base, weightKg: 57 }).internal as unknown as { pages: string[][] }).pages;
    expect(pages.flat().join(' ').includes('PLEASE READ THIS FIRST')).toBe(true);
    expect(Math.abs(p.calorieTarget - p.tdee)).toBeLessThanOrEqual(5);
  });

  it('gives an ordinary adult a plan without warnings', () => {
    expect(calculatePlan(base).safetyNotes).toEqual([]);
  });

  it('refuses body measurements that cannot be right', () => {
    expect(navyBodyFat('male', 175, 30, 38, 0)).toBeNull();
    expect(navyBodyFat('male', 175, NaN, 38, 0)).toBeNull();
    const bf = navyBodyFat('male', 178, 85, 38, 0);
    expect(bf).toBeGreaterThan(14);
    expect(bf).toBeLessThan(20);
  });
});

describe('plan pages', () => {
  it('say what the planner does', () => {
    expect(allSEOPageSlugs).toHaveLength(108);
    for (const page of seoPages.values()) {
      const text = JSON.stringify(page);
      expect(text).not.toMatch(/20% calorie|10% calorie|optimal|most accurate|lean body mass|deload|undefined/i);
      expect(text).toContain('under 18');
    }
  });
});

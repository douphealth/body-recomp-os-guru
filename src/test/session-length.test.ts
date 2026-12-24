import { describe, expect, it } from 'vitest';
import { calculatePlan, type UserInputs } from '../lib/calculations';
import { trainingMinutes } from '../lib/training-engine';

const profile: UserInputs = { age:35, sex:'male', heightCm:180, weightKg:80, bodyFatPercent:20, goal:'recomp', workoutFrequency:3, stepCount:7000, dietStyle:'standard', equipmentAccess:'gym', runningInterest:false };

// The workspace tells people that sets go up in weeks 5-6 and down again in weeks 7-8
// whenever a session is at least ten minutes shorter than the limit they chose.
describe('sessions that are shorter than the chosen limit', () => {
  it('follow the set changes the plan describes', () => {
    let told = 0;
    for (const experience of ['beginner','experienced'] as const) for (const equipmentAccess of ['gym','home','minimal'] as const) for (const sessionMinutes of [20,30,45,60] as const) for (let workoutFrequency=2; workoutFrequency<=6; workoutFrequency++) {
      const weeks = calculatePlan({ ...profile, experience, equipmentAccess, sessionMinutes, workoutFrequency }).trainingPlan;
      const sets = (phase: number, day: number) => weeks[phase].days[day].exercises.reduce((sum, ex) => sum + ex.sets, 0);
      weeks[0].days.forEach((day, i) => {
        if (sessionMinutes - trainingMinutes(day.exercises) < 10) return;
        told++;
        expect(sets(2, i)).toBeGreaterThan(sets(1, i));
        expect(sets(3, i)).toBeLessThan(sets(2, i));
      });
    }
    expect(told).toBeGreaterThan(0);
  });
});

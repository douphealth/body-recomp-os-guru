import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Target, ArrowRight } from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import SEOHead from '@/components/SEOHead';
import JsonLd from '@/components/JsonLd';
import AnimatedNumber from '@/components/AnimatedNumber';
import { ADULT_CHECK_MESSAGE, AdultCheck, CM_PER_IN, ErrorNote, KG_PER_LB, NumberField, SafetyNotes, SexField, UnitToggle, useAdultCheck } from '@/components/CalculatorFields';
import { energyTarget, profileProblem, restingEnergy, splitMacros, type EnergyGoal, type Sex } from '@/lib/safety';

const activityLevels = [
  { value: '1.2', label: 'Sedentary (desk job, little exercise)' },
  { value: '1.375', label: 'Lightly active (exercise 1-3 days/week)' },
  { value: '1.55', label: 'Moderately active (3-5 days/week)' },
  { value: '1.725', label: 'Very active (6-7 days/week)' },
  { value: '1.9', label: 'Extremely active (athlete or physical job)' },
];

const COLORS = { protein: '#f87171', carbs: '#60a5fa', fat: '#eab308' };

const MacroCalculator = () => {
  const [sex, setSex] = useState<Sex>('male');
  const [age, setAge] = useState(30);
  const [height, setHeight] = useState(175);
  const [weight, setWeight] = useState(80);
  const [activity, setActivity] = useState('1.55');
  const [goal, setGoal] = useState<EnergyGoal>('maintenance');
  const [diet, setDiet] = useState('standard');
  const [meals, setMeals] = useState(4);
  const [result, setResult] = useState<{ cal: number; protG: number; carbG: number; fatG: number; protPct: number; carbPct: number; fatPct: number; tdee: number; meals: number; notes: string[] } | null>(null);
  const [useMetric, setUseMetric] = useState(true);
  const [adult, setAdult] = useAdultCheck();
  const [error, setError] = useState<string | null>(null);

  const calculate = () => {
    const problem = adult ? profileProblem({ age, heightCm: height, weightKg: weight }) : ADULT_CHECK_MESSAGE;
    setError(problem);
    if (problem) return setResult(null);
    if (!Number.isInteger(meals) || meals < 1 || meals > 8) {
      setError('Enter 1 to 8 meals a day.');
      return setResult(null);
    }
    const bmr = Math.round(restingEnergy(sex, weight, height, age));
    const tdee = Math.round(bmr * parseFloat(activity));
    const energy = energyTarget({ goal, sex, weightKg: weight, heightCm: height, bmr, tdee });
    const m = splitMacros(energy.kcal, weight, height, goal, diet);
    setResult({ cal: m.calorieTarget, protG: m.proteinGrams, carbG: m.carbGrams, fatG: m.fatGrams, protPct: m.proteinPercent, carbPct: m.carbPercent, fatPct: m.fatPercent, tdee, meals, notes: energy.notes });
  };

  const schema = { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Macro Calculator — GearUpToFit', applicationCategory: 'HealthApplication', operatingSystem: 'Web', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } };

  return (
    <div className="min-h-screen flex flex-col">
      <SEOHead title="Macro Calculator — Protein, Carbs & Fat | GearUpToFit" description="Estimate protein, carbs and fat for fat loss, maintenance or muscle gain. Free macro calculator with a per-meal breakdown." path="/free-fitness-calculators/macro-calculator" />
      <JsonLd data={schema} />
      <Header />
      <main className="flex-1 py-8 md:py-16">
        <div className="container max-w-2xl">
          <div className="text-center mb-8">
            <div className="inline-flex h-12 w-12 rounded-xl gradient-red items-center justify-center mb-4 shadow-lg shadow-primary/20">
              <Target className="h-6 w-6 text-primary-foreground" />
            </div>
            <h1 className="text-3xl md:text-4xl font-bold mb-3">MACRO CALCULATOR</h1>
            <p className="text-muted-foreground text-sm max-w-lg mx-auto">Estimate protein, carbs and fat from your size, activity, goal and diet. It uses the same rules as our 8-week plan.</p>
          </div>

          <div className="stat-card space-y-5">
            <UnitToggle metric={useMetric} onChange={setUseMetric} />
            <div className="grid grid-cols-2 gap-4">
              <NumberField label="Age" value={age} onChange={setAge} />
              <SexField value={sex} onChange={setSex} />
              <NumberField label={`Height (${useMetric ? 'cm' : 'in'})`} factor={useMetric ? 1 : CM_PER_IN} value={height} onChange={setHeight} />
              <NumberField label={`Weight (${useMetric ? 'kg' : 'lb'})`} factor={useMetric ? 1 : KG_PER_LB} value={weight} onChange={setWeight} />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Activity Level</Label>
              <Select value={activity} onValueChange={setActivity}>
                <SelectTrigger aria-label="Activity level" className="mt-1.5 h-12 bg-secondary/30 border-border/50"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {activityLevels.map((l) => <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">Goal</Label>
                <Select value={goal} onValueChange={(v) => setGoal(v as EnergyGoal)}>
                  <SelectTrigger aria-label="Goal" className="mt-1.5 h-12 bg-secondary/30 border-border/50"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fat-loss">Fat Loss</SelectItem>
                    <SelectItem value="maintenance">Maintenance</SelectItem>
                    <SelectItem value="lean-muscle">Lean Muscle</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">Diet Style</Label>
                <Select value={diet} onValueChange={setDiet}>
                  <SelectTrigger aria-label="Diet style" className="mt-1.5 h-12 bg-secondary/30 border-border/50"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="standard">Standard</SelectItem>
                    <SelectItem value="high-protein">High Protein</SelectItem>
                    <SelectItem value="keto">Keto</SelectItem>
                    <SelectItem value="vegetarian">Vegetarian</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <NumberField label="Meals per day" value={meals} onChange={setMeals} />
            </div>
            <AdultCheck checked={adult} onChange={setAdult} />
            <ErrorNote message={error} />
            <Button onClick={calculate} className="w-full h-12 gradient-red border-0 font-bold text-lg shadow-lg shadow-primary/20 hover:shadow-primary/40 hover:scale-[1.01] transition-all">Calculate Macros</Button>
          </div>

          {result && (
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mt-6 space-y-4">
              <SafetyNotes notes={result.notes} />
              <div className="stat-card text-center">
                <p className="text-xs text-muted-foreground uppercase tracking-widest mb-2">Daily Target</p>
                <AnimatedNumber value={result.cal} className="text-5xl font-bold text-primary font-['Oswald']" suffix=" kcal" />
                <p className="text-sm text-muted-foreground mt-2">Estimated maintenance: {result.tdee.toLocaleString()} kcal. Estimates for healthy adults; kidney disease and some other conditions need different protein advice.</p>
              </div>

              <div className="stat-card">
                <div className="flex items-center gap-6">
                  <div className="relative w-[130px] h-[130px] flex-shrink-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart><Pie data={[{ v: result.protPct }, { v: result.carbPct }, { v: result.fatPct }]} cx="50%" cy="50%" innerRadius={40} outerRadius={60} paddingAngle={3} dataKey="v" strokeWidth={0}>
                        <Cell fill={COLORS.protein} /><Cell fill={COLORS.carbs} /><Cell fill={COLORS.fat} />
                      </Pie></PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex-1 space-y-3">
                    {[{ l: 'Protein', g: result.protG, c: COLORS.protein }, { l: 'Carbs', g: result.carbG, c: COLORS.carbs }, { l: 'Fat', g: result.fatG, c: COLORS.fat }].map(m => (
                      <div key={m.l} className="flex justify-between text-sm"><span style={{ color: m.c }} className="font-medium">{m.l}</span><span className="font-bold">{m.g}g</span></div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="stat-card">
                <h3 className="text-sm font-bold uppercase tracking-wider mb-3 font-['Oswald']">Per Meal ({result.meals} meals/day)</h3>
                <div className="grid grid-cols-3 gap-3 text-center">
                  {[{ l: 'Protein', v: Math.round(result.protG / result.meals), c: 'text-red-400' }, { l: 'Carbs', v: Math.round(result.carbG / result.meals), c: 'text-blue-400' }, { l: 'Fat', v: Math.round(result.fatG / result.meals), c: 'text-yellow-400' }].map(m => (
                    <div key={m.l} className="p-3 rounded-lg bg-secondary/30 border border-border/30">
                      <p className="text-[10px] text-muted-foreground uppercase">{m.l}</p>
                      <p className={`text-xl font-bold font-['Oswald'] ${m.c}`}>{m.v}g</p>
                    </div>
                  ))}
                </div>
              </div>

              <Link to="/build-my-plan" className="block">
                <div className="stat-card flex items-center gap-4 cursor-pointer group border-primary/20 bg-primary/5">
                  <div className="flex-1">
                    <p className="text-sm font-bold group-hover:text-primary transition-colors">Get a full training plan to match these macros</p>
                    <p className="text-xs text-muted-foreground">Build My Plan →</p>
                  </div>
                  <ArrowRight className="h-5 w-5 text-primary" />
                </div>
              </Link>
            </motion.div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default MacroCalculator;

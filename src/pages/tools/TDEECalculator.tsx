import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Cell } from 'recharts';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calculator, ArrowRight } from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import SEOHead from '@/components/SEOHead';
import JsonLd from '@/components/JsonLd';
import AnimatedNumber from '@/components/AnimatedNumber';
import { ADULT_CHECK_MESSAGE, AdultCheck, CM_PER_IN, ErrorNote, KG_PER_LB, NumberField, SafetyNotes, SexField, UnitToggle, useAdultCheck } from '@/components/CalculatorFields';
import { energyTarget, MIN_DEFICIT_TARGET, profileProblem, restingEnergy, type Sex } from '@/lib/safety';

const activityLevels = [
  { value: '1.2', label: 'Sedentary (desk job, little exercise)' },
  { value: '1.375', label: 'Lightly Active (1-3 days/week)' },
  { value: '1.55', label: 'Moderately Active (3-5 days/week)' },
  { value: '1.725', label: 'Very Active (6-7 days/week)' },
  { value: '1.9', label: 'Extremely Active (athlete/physical job)' },
];

const TDEECalculator = () => {
  const [sex, setSex] = useState<Sex>('male');
  const [age, setAge] = useState(30);
  const [height, setHeight] = useState(175);
  const [weight, setWeight] = useState(80);
  const [activity, setActivity] = useState('1.55');
  const [result, setResult] = useState<{ bmr: number; tdee: number; loss: number | null; notes: string[]; activity: string } | null>(null);
  const [useMetric, setUseMetric] = useState(true);
  const [adult, setAdult] = useAdultCheck();
  const [error, setError] = useState<string | null>(null);

  const calculate = () => {
    const problem = adult ? profileProblem({ age, heightCm: height, weightKg: weight }) : ADULT_CHECK_MESSAGE;
    setError(problem);
    if (problem) return setResult(null);
    const bmr = Math.round(restingEnergy(sex, weight, height, age));
    const tdee = Math.round(bmr * parseFloat(activity));
    const loss = energyTarget({ goal: 'fat-loss', sex, weightKg: weight, heightCm: height, bmr, tdee });
    setResult({ bmr, tdee, loss: loss.deficit && loss.kcal < tdee ? loss.kcal : null, notes: loss.notes, activity });
  };

  const goalData = result ? [
    ...(result.loss ? [{ name: 'Fat loss', value: result.loss, fill: '#ef4444' }] : []),
    { name: 'Maintain', value: result.tdee, fill: '#6b7280' },
    { name: 'Gain 5%', value: Math.round(result.tdee * 1.05), fill: '#3b82f6' },
    { name: 'Gain 10%', value: Math.round(result.tdee * 1.1), fill: '#8b5cf6' },
  ] : [];

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'TDEE Calculator — GearUpToFit',
    applicationCategory: 'HealthApplication',
    operatingSystem: 'Web',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SEOHead title="TDEE Calculator — Total Daily Energy Expenditure | GearUpToFit" description="Calculate your Total Daily Energy Expenditure (TDEE) using the Mifflin-St Jeor equation. Free calorie calculator for fat loss, maintenance, and muscle gain." path="/free-fitness-calculators/tdee-calculator" />
      <JsonLd data={schema} />
      <Header />
      <main className="flex-1 py-8 md:py-16">
        <div className="container max-w-2xl">
          <div className="text-center mb-8">
            <div className="inline-flex h-12 w-12 rounded-xl gradient-red items-center justify-center mb-4 shadow-lg shadow-primary/20">
              <Calculator className="h-6 w-6 text-primary-foreground" />
            </div>
            <h1 className="text-3xl md:text-4xl font-bold mb-3">TDEE CALCULATOR</h1>
            <p className="text-muted-foreground text-sm max-w-lg mx-auto">Your Total Daily Energy Expenditure (TDEE) is an estimate of the calories you use in a day. It is a starting point, not a measurement.</p>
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
                  {activityLevels.map(l => <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <AdultCheck checked={adult} onChange={setAdult} />
            <ErrorNote message={error} />
            <Button onClick={calculate} className="w-full h-12 gradient-red border-0 font-bold text-lg shadow-lg shadow-primary/20 hover:shadow-primary/40 hover:scale-[1.01] transition-all">
              Calculate TDEE
            </Button>
          </div>

          {result && (
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mt-6 space-y-4">
              <div className="stat-card text-center">
                <p className="text-xs text-muted-foreground uppercase tracking-widest mb-2">Your TDEE</p>
                <AnimatedNumber value={result.tdee} className="text-5xl md:text-6xl font-bold text-primary font-['Oswald']" suffix=" kcal" />
                <div className="mt-4 pt-4 border-t border-border/50 grid grid-cols-2 gap-4 text-xs">
                  <div><span className="text-muted-foreground">BMR</span><p className="font-bold text-lg">{result.bmr}</p></div>
                  <div><span className="text-muted-foreground">Activity Multiplier</span><p className="font-bold text-lg">×{result.activity}</p></div>
                </div>
              </div>

              <SafetyNotes notes={result.notes} />
              <div className="stat-card">
                <h3 className="text-sm font-bold uppercase tracking-wider mb-4 font-['Oswald']">Calorie Targets by Goal</h3>
                <div className="h-[200px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={goalData} barSize={36} margin={{ top: 20 }}>
                      <XAxis dataKey="name" interval={0} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: 'hsl(220, 10%, 55%)' }} />
                      <YAxis hide />
                      <Bar dataKey="value" radius={[6, 6, 0, 0]} label={{ position: 'top', fontSize: 12, fill: 'hsl(0, 0%, 90%)', fontWeight: 700 }}>
                        {goalData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="stat-card">
                <p className="text-xs text-muted-foreground leading-relaxed">This uses the <strong className="text-foreground">Mifflin-St Jeor equation</strong> for resting energy and multiplies it by your activity level. A 2005 review found it the most reliable of four common equations, but it can still be clearly off for one person. The fat-loss figure is about 15% lower and never below your resting energy or {MIN_DEFICIT_TARGET.toLocaleString()} kcal.</p>
              </div>

              <Link to="/build-my-plan" className="block">
                <div className="stat-card flex items-center gap-4 cursor-pointer group border-primary/20 bg-primary/5">
                  <div className="flex-1">
                    <p className="text-sm font-bold group-hover:text-primary transition-colors">Want a full 8-week plan?</p>
                    <p className="text-xs text-muted-foreground">Get a personalized training + nutrition plan based on your TDEE</p>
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

export default TDEECalculator;

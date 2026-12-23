import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Beef, ArrowRight } from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import SEOHead from '@/components/SEOHead';
import JsonLd from '@/components/JsonLd';
import AnimatedNumber from '@/components/AnimatedNumber';
import { ADULT_CHECK_MESSAGE, AdultCheck, CM_PER_IN, ErrorNote, KG_PER_LB, NumberField, UnitToggle, useAdultCheck } from '@/components/CalculatorFields';
import { profileProblem, proteinWeight } from '@/lib/safety';

const proteinFoods = [
  { food: 'Chicken Breast', serving: '150g', protein: 46 },
  { food: 'Greek Yogurt', serving: '200g', protein: 20 },
  { food: 'Eggs (3 large)', serving: '150g', protein: 18 },
  { food: 'Salmon Fillet', serving: '150g', protein: 34 },
  { food: 'Lean Ground Beef', serving: '150g', protein: 38 },
  { food: 'Cottage Cheese', serving: '200g', protein: 24 },
  { food: 'Whey Protein Shake', serving: '1 scoop', protein: 25 },
  { food: 'Lentils (cooked)', serving: '200g', protein: 18 },
  { food: 'Tofu (firm)', serving: '150g', protein: 15 },
  { food: 'Tuna (canned)', serving: '130g', protein: 33 },
];

const ProteinCalculator = () => {
  const [weight, setWeight] = useState(80);
  const [height, setHeight] = useState(175);
  const [age, setAge] = useState(30);
  const [goal, setGoal] = useState('muscle-gain');
  const [activity, setActivity] = useState('moderate');
  const [result, setResult] = useState<{ low: number; high: number; adjusted: number | null } | null>(null);
  const [useMetric, setUseMetric] = useState(true);
  const [adult, setAdult] = useAdultCheck();
  const [error, setError] = useState<string | null>(null);

  const calculate = () => {
    const problem = adult ? profileProblem({ age, heightCm: height, weightKg: weight }) : ADULT_CHECK_MESSAGE;
    setError(problem);
    if (problem) return setResult(null);
    // Morton et al. (2018): gains in muscle levelled off at about 1.6 g/kg a day. The upper values are cautious app choices.
    const [low, high] = goal !== 'maintenance' ? [1.6, 2.0] : activity === 'low' ? [0.8, 1.2] : activity === 'high' ? [1.2, 1.6] : [1.0, 1.4];
    const base = proteinWeight(weight, height);
    setResult({ low: Math.round(base * low), high: Math.round(base * high), adjusted: base < weight - 0.5 ? base : null });
  };

  const schema = { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Protein Calculator — GearUpToFit', applicationCategory: 'HealthApplication', operatingSystem: 'Web', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } };

  return (
    <div className="min-h-screen flex flex-col">
      <SEOHead title="Protein Intake Calculator — How Much Protein Do You Need? | GearUpToFit" description="Estimate a daily protein range from your body weight, goal and activity, and see how much protein common foods contain." path="/free-fitness-calculators/protein-calculator" />
      <JsonLd data={schema} />
      <Header />
      <main className="flex-1 py-8 md:py-16">
        <div className="container max-w-2xl">
          <div className="text-center mb-8">
            <div className="inline-flex h-12 w-12 rounded-xl gradient-red items-center justify-center mb-4 shadow-lg shadow-primary/20">
              <Beef className="h-6 w-6 text-primary-foreground" />
            </div>
            <h1 className="text-3xl md:text-4xl font-bold mb-3">PROTEIN CALCULATOR</h1>
            <p className="text-muted-foreground text-sm max-w-lg mx-auto">Estimate a sensible daily protein range from your weight, goal and activity.</p>
          </div>

          <div className="stat-card space-y-5">
            <UnitToggle metric={useMetric} onChange={setUseMetric} />
            <NumberField label="Age" value={age} onChange={setAge} />
            <div className="grid grid-cols-2 gap-4">
              <NumberField label={`Height (${useMetric ? 'cm' : 'in'})`} factor={useMetric ? 1 : CM_PER_IN} value={height} onChange={setHeight} />
              <NumberField label={`Weight (${useMetric ? 'kg' : 'lb'})`} factor={useMetric ? 1 : KG_PER_LB} value={weight} onChange={setWeight} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">Goal</Label>
                <Select value={goal} onValueChange={setGoal}><SelectTrigger aria-label="Goal" className="mt-1.5 h-12 bg-secondary/30 border-border/50"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="fat-loss">Fat Loss</SelectItem><SelectItem value="muscle-gain">Muscle Gain</SelectItem><SelectItem value="maintenance">Maintenance</SelectItem></SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">Activity</Label>
                <Select value={activity} onValueChange={setActivity} disabled={goal !== 'maintenance'}><SelectTrigger aria-label="Activity" className="mt-1.5 h-12 bg-secondary/30 border-border/50"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="low">Low</SelectItem><SelectItem value="moderate">Moderate</SelectItem><SelectItem value="high">High</SelectItem></SelectContent>
                </Select>
              </div>
            </div>
            <AdultCheck checked={adult} onChange={setAdult} />
            <ErrorNote message={error} />
            <Button onClick={calculate} className="w-full h-12 gradient-red border-0 font-bold text-lg shadow-lg shadow-primary/20 hover:shadow-primary/40 hover:scale-[1.01] transition-all">Calculate Protein</Button>
          </div>

          {result && (
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mt-6 space-y-4">
              <div className="stat-card text-center">
                <p className="text-xs text-muted-foreground uppercase tracking-widest mb-2">Estimated range</p>
                <div className="flex items-baseline justify-center gap-2">
                  <AnimatedNumber value={result.low} className="text-4xl font-bold text-primary font-['Oswald']" />
                  <span className="text-muted-foreground">—</span>
                  <AnimatedNumber value={result.high} className="text-4xl font-bold text-primary font-['Oswald']" />
                  <span className="text-lg text-muted-foreground font-['Oswald']">g/day</span>
                </div>
              </div>

              <div className="stat-card space-y-2 text-sm text-muted-foreground leading-relaxed">
                <p>You do not have to reach the top of the range. A review of 49 studies found that extra protein above about 1.6 g per kg a day did not add more muscle on average (<a className="underline text-foreground" href="https://pubmed.ncbi.nlm.nih.gov/28698222/" target="_blank" rel="noopener noreferrer">Morton et al., 2018</a>).</p>
                {result.adjusted !== null && <p>We used {useMetric ? Math.round(result.adjusted) + ' kg' : Math.round(result.adjusted / KG_PER_LB) + ' lb'} instead of your full weight, because protein needs do not rise in step with body fat.</p>}
                <p>If you have kidney disease or another condition that affects your diet, ask your doctor first.</p>
              </div>

              <div className="stat-card">
                <h3 className="text-sm font-bold uppercase tracking-wider mb-4 font-['Oswald']">High-Protein Foods</h3>
                <Table>
                  <TableHeader><TableRow className="border-border/30"><TableHead className="text-xs">Food</TableHead><TableHead className="text-xs">Serving</TableHead><TableHead className="text-xs text-right">Protein</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {proteinFoods.map(f => (
                      <TableRow key={f.food} className="border-border/20"><TableCell className="text-sm">{f.food}</TableCell><TableCell className="text-sm text-muted-foreground">{f.serving}</TableCell><TableCell className="text-sm text-right font-bold text-primary">{f.protein}g</TableCell></TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <Link to="/build-my-plan" className="block">
                <div className="stat-card flex items-center gap-4 cursor-pointer group border-primary/20 bg-primary/5">
                  <div className="flex-1"><p className="text-sm font-bold group-hover:text-primary transition-colors">Build a full nutrition and training plan</p><p className="text-xs text-muted-foreground">Build My Plan →</p></div>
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

export default ProteinCalculator;

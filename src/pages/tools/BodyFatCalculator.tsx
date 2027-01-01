import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Cell } from 'recharts';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Scale, ArrowRight } from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import SEOHead from '@/components/SEOHead';
import JsonLd from '@/components/JsonLd';
import AnimatedNumber from '@/components/AnimatedNumber';
import { ADULT_CHECK_MESSAGE, AdultCheck, CM_PER_IN, ErrorNote, KG_PER_LB, NumberField, SexField, UnitToggle, useAdultCheck } from '@/components/CalculatorFields';
import { navyBodyFat, profileProblem, type Sex } from '@/lib/safety';

// Ranges commonly used by fitness trainers. Each group starts at `from`, so there are no gaps.
const categories = [
  { label: 'Essential fat', male: 0, female: 0, color: '#f87171' },
  { label: 'Athletic', male: 6, female: 14, color: '#fb923c' },
  { label: 'Fitness', male: 14, female: 21, color: '#4ade80' },
  { label: 'Average', male: 18, female: 25, color: '#60a5fa' },
  { label: 'Above average', male: 25, female: 32, color: '#cbd5e1' },
];

const BodyFatCalculator = () => {
  const [sex, setSex] = useState<Sex>('male');
  const [height, setHeight] = useState(175);
  const [weight, setWeight] = useState(80);
  const [waist, setWaist] = useState(85);
  const [neck, setNeck] = useState(38);
  const [hip, setHip] = useState(95);
  const [useMetric, setUseMetric] = useState(true);
  const [result, setResult] = useState<{ bf: number; fatMass: number; leanMass: number; category: (typeof categories)[number]; sex: Sex } | null>(null);
  const [age, setAge] = useState(30);
  const [adult, setAdult] = useAdultCheck();
  const [error, setError] = useState<string | null>(null);

  const calculate = () => {
    const problem = adult ? profileProblem({ age, heightCm: height, weightKg: weight }) : ADULT_CHECK_MESSAGE;
    setError(problem);
    if (problem) return setResult(null);
    const bf = navyBodyFat(sex, height, waist, neck, hip);
    if (bf === null) {
      setError('These measurements do not give a believable result. Check that the waist is larger than the neck and that all numbers use the same unit.');
      return setResult(null);
    }
    const fatMass = (weight * bf) / 100;
    const category = [...categories].reverse().find((c) => bf >= c[sex]) ?? categories[0];
    setResult({ bf, fatMass, leanMass: weight - fatMass, category, sex });
  };

  const schema = { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Body Fat Calculator — GearUpToFit', applicationCategory: 'HealthApplication', operatingSystem: 'Web', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } };

  return (
    <div className="min-h-screen flex flex-col">
      <SEOHead title="Body Fat Calculator — U.S. Navy Method | GearUpToFit" description="Estimate your body fat percentage using the U.S. Navy method. Get your lean mass, fat mass, and body composition category." path="/free-fitness-calculators/body-fat-calculator" />
      <JsonLd data={schema} />
      <Header />
      <main className="flex-1 py-8 md:py-16">
        <div className="container max-w-2xl">
          <div className="text-center mb-8">
            <div className="inline-flex h-12 w-12 rounded-xl gradient-red items-center justify-center mb-4 shadow-lg shadow-primary/20">
              <Scale className="h-6 w-6 text-primary-foreground" />
            </div>
            <h1 className="text-3xl md:text-4xl font-bold mb-3">BODY FAT CALCULATOR</h1>
            <p className="text-muted-foreground text-sm max-w-lg mx-auto">Estimate your body fat percentage with the U.S. Navy method: a tape measure and a formula.</p>
          </div>

          <div className="stat-card space-y-5">
            <UnitToggle metric={useMetric} onChange={setUseMetric} />
            <div className="grid grid-cols-2 gap-4">
              <NumberField label="Age" value={age} onChange={setAge} />
              <SexField value={sex} onChange={setSex} />
              <NumberField label={`Height (${useMetric ? 'cm' : 'in'})`} factor={useMetric ? 1 : CM_PER_IN} value={height} onChange={setHeight} />
              <NumberField label={`Weight (${useMetric ? 'kg' : 'lb'})`} factor={useMetric ? 1 : KG_PER_LB} value={weight} onChange={setWeight} />
            </div>
            <div className={`grid ${sex === 'female' ? 'grid-cols-3' : 'grid-cols-2'} gap-4`}>
              {([['Waist', waist, setWaist], ['Neck', neck, setNeck], ...(sex === 'female' ? [['Hip', hip, setHip]] : [])] as [string, number, (n: number) => void][]).map(([name, value, set]) => (
                <NumberField key={name} label={`${name} (${useMetric ? 'cm' : 'in'})`} factor={useMetric ? 1 : CM_PER_IN} value={value} onChange={set} />
              ))}
            </div>
            <p className="text-sm text-muted-foreground">{sex === 'male' ? 'Measure the waist at the navel and the neck just below the Adam\'s apple.' : 'Measure the waist at its narrowest point, the hips at their widest, and the neck just below the larynx.'}</p>

            <AdultCheck checked={adult} onChange={setAdult} />
            <ErrorNote message={error} />
            <Button onClick={calculate} className="w-full h-12 gradient-red border-0 font-bold text-lg shadow-lg shadow-primary/20 hover:shadow-primary/40 hover:scale-[1.01] transition-all">Estimate Body Fat</Button>
          </div>

          {result && (
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mt-6 space-y-4">
              <div className="stat-card text-center">
                <p className="text-xs text-muted-foreground uppercase tracking-widest mb-2">Estimated Body Fat</p>
                <AnimatedNumber value={result.bf} className="text-5xl md:text-6xl font-bold text-primary font-['Oswald']" suffix="%" />
                <Badge className="mt-2" style={{ backgroundColor: result.category.color + '20', color: result.category.color, borderColor: result.category.color + '40' }}>
                  {result.category.label}
                </Badge>
              </div>

              <div className="stat-card">
                <h3 className="text-sm font-bold uppercase tracking-wider mb-3 font-['Oswald']">Where this falls</h3>
                <ul className="space-y-1.5 text-sm">
                  {categories.map((c, i) => {
                    const from = c[result.sex as Sex];
                    const next = categories[i + 1]?.[result.sex as Sex];
                    const active = c.label === result.category.label;
                    return (
                      <li key={c.label} className={`flex justify-between rounded-lg px-3 py-2 ${active ? 'bg-secondary font-semibold' : 'text-muted-foreground'}`}>
                        <span style={active ? { color: c.color } : undefined}>{c.label}</span>
                        <span>{i === 0 ? `under ${next}%` : next ? `${from}% to under ${next}%` : `${from}% and over`}</span>
                      </li>
                    );
                  })}
                </ul>
                <p className="text-sm text-muted-foreground mt-3">A tape measure gives a rough estimate; it can be several points off. These groups describe fitness, not health.</p>
              </div>

              <div className="stat-card">
                <h3 className="text-sm font-bold uppercase tracking-wider mb-3 font-['Oswald']">Body Composition</h3>
                <div className="h-[120px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={[{ name: 'Lean Mass', value: Math.round((result.leanMass / (useMetric ? 1 : KG_PER_LB)) * 10) / 10, fill: '#22c55e' }, { name: 'Fat Mass', value: Math.round((result.fatMass / (useMetric ? 1 : KG_PER_LB)) * 10) / 10, fill: '#ef4444' }]} barSize={40} layout="vertical" margin={{ right: 64 }}>
                      <XAxis type="number" hide />
                      <YAxis type="category" dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: 'hsl(220, 10%, 55%)' }} width={80} />
                      <Bar dataKey="value" radius={[0, 6, 6, 0]} label={{ position: 'right', fontSize: 12, fill: 'hsl(0, 0%, 90%)', fontWeight: 700, formatter: (v: number) => `${v} ${useMetric ? 'kg' : 'lb'}` }}>
                        {[0, 1].map(i => <Cell key={i} fill={i === 0 ? '#22c55e' : '#ef4444'} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <Link to="/build-my-plan" className="block">
                <div className="stat-card flex items-center gap-4 cursor-pointer group border-primary/20 bg-primary/5">
                  <div className="flex-1"><p className="text-sm font-bold group-hover:text-primary transition-colors">Get a free 8-week plan</p><p className="text-xs text-muted-foreground">Build My Plan →</p></div>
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

export default BodyFatCalculator;

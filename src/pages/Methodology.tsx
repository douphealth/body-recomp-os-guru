import Header from '@/components/Header';
import Footer from '@/components/Footer';
import SEOHead from '@/components/SEOHead';
import JsonLd from '@/components/JsonLd';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, FlaskConical, Calculator, ShieldCheck } from 'lucide-react';

const Methodology = () => {
  const articleSchema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: 'Our Methodology — How GearUpToFit Fitness Plan Calculates Your Program',
    description: 'Learn exactly how we calculate your calorie targets, macro split, and training plan step by step, with the formulas and their limits.',
    author: { '@type': 'Organization', name: 'GearUpToFit', url: 'https://gearuptofit.com' },
    publisher: { '@type': 'Organization', name: 'GearUpToFit', url: 'https://gearuptofit.com' },
    mainEntityOfPage: 'https://fitness-plan.gearuptofit.com/methodology',
  };

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      { '@type': 'Question', name: 'What equation does GearUpToFit Fitness Plan use for TDEE?', acceptedAnswer: { '@type': 'Answer', text: 'We use the Mifflin-St Jeor equation (1990) to estimate resting energy in adults and multiply it by an activity factor. Activity and individual needs remain uncertain.' } },
      { '@type': 'Question', name: 'How is the protein target calculated?', acceptedAnswer: { '@type': 'Answer', text: '1.6 g per kg of body weight a day, or 2.0 g for fat loss and the high-protein option, with an upper limit of 35% of calories. Above BMI 30 we use the weight at BMI 30.' } },
      { '@type': 'Question', name: 'Is the Mifflin-St Jeor equation accurate?', acceptedAnswer: { '@type': 'Answer', text: 'It is an estimate. A 2005 systematic review by Frankenfield et al. found it the most reliable of four common equations, but it also found clear errors for some individuals.' } },
    ],
  };

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://fitness-plan.gearuptofit.com/' },
      { '@type': 'ListItem', position: 2, name: 'Methodology', item: 'https://fitness-plan.gearuptofit.com/methodology' },
    ],
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SEOHead
        title="Methodology — How We Calculate Your Plan | GearUpToFit"
        description="How the free 8-week plan calculates calories, protein and training, what the limits are, and which studies we used."
        path="/methodology"
      />
      <JsonLd data={articleSchema} />
      <JsonLd data={faqSchema} />
      <JsonLd data={breadcrumbSchema} />
      <Header />

      <main className="flex-1 py-8 md:py-16">
        <div className="container max-w-3xl">
          {/* Breadcrumb */}
          <nav className="text-xs text-muted-foreground mb-6 flex items-center gap-1">
            <Link to="/" className="hover:text-primary transition-colors">Home</Link>
            <span>/</span>
            <span className="text-foreground">Methodology</span>
          </nav>

          <h1 className="text-3xl md:text-4xl font-bold mb-3">OUR <span className="text-primary">METHODOLOGY</span></h1>
          <p className="text-lg text-muted-foreground mb-10">How GearUpToFit Fitness Plan calculates your program — the formulas, the limits and the studies.</p>

          {/* TDEE Section */}
          <section className="mb-12">
            <div className="flex items-center gap-3 mb-4">
              <div className="h-10 w-10 rounded-xl gradient-red flex items-center justify-center">
                <Calculator className="h-5 w-5 text-primary-foreground" />
              </div>
              <h2 className="text-xl font-bold">TDEE <span className="text-primary">CALCULATION</span></h2>
            </div>

            <Card className="bg-primary/5 border-primary/30 mb-6">
              <CardContent className="p-5">
                <p className="text-xs font-bold text-primary uppercase tracking-wider mb-2">Quick Answer</p>
                <p className="text-sm text-foreground/90 leading-relaxed">
                  We use the <strong>Mifflin-St Jeor equation (1990)</strong> to calculate your Basal Metabolic Rate (BMR), then multiply by an activity factor based on your workout frequency and daily step count. Activity multipliers are approximate planning heuristics; individual energy needs vary.
                </p>
              </CardContent>
            </Card>

            <div className="space-y-4 text-sm text-foreground/80 leading-relaxed">
              <p>The Mifflin-St Jeor equation calculates BMR as:</p>
              <Card className="bg-card border-border">
                <CardContent className="p-5 font-mono text-xs">
                  <p><strong>Males:</strong> BMR = (10 × weight in kg) + (6.25 × height in cm) − (5 × age) + 5</p>
                  <p className="mt-2"><strong>Females:</strong> BMR = (10 × weight in kg) + (6.25 × height in cm) − (5 × age) − 161</p>
                </CardContent>
              </Card>

              <p>We then apply an <strong>activity multiplier</strong> that accounts for both exercise frequency and Non-Exercise Activity Thermogenesis (NEAT) via daily step count:</p>

              <Card className="bg-card border-border">
                <CardContent className="p-5">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-border">
                        <th className="text-left py-2 font-semibold text-foreground">Daily Steps</th>
                        <th className="text-left py-2 font-semibold text-foreground">Base Factor</th>
                        <th className="text-left py-2 font-semibold text-foreground">+Exercise Adj.</th>
                      </tr>
                    </thead>
                    <tbody className="text-muted-foreground">
                      {[['Under 5,000', '1.20'], ['5,000–6,999', '1.22'], ['7,000–9,999', '1.25'], ['10,000–11,999', '1.30'], ['12,000 or more', '1.35']].map(([steps, factor]) => (
                        <tr key={steps} className="border-b border-border/50"><td className="py-2">{steps}</td><td>{factor}</td><td>+0.10 to +0.40</td></tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="text-xs text-muted-foreground mt-3">Added for strength days a week: 2 days +0.10, 3 days +0.18, 4 days +0.25, 5 days +0.33, 6 days +0.40. These factors are our own planning estimates.</p>
                </CardContent>
              </Card>

              <p><strong>Goal-specific calorie adjustment:</strong></p>
              <ul className="list-disc list-inside space-y-1 ml-2 text-muted-foreground">
                <li><strong>Fat Loss:</strong> About 15% below estimated maintenance, never below your resting energy or 1,500 kcal</li>
                <li><strong>Lean Muscle:</strong> Approximately 5% above estimated maintenance</li>
                <li><strong>Recomposition:</strong> Estimated maintenance; reassess recovery and progress</li>
              </ul>

              <p><strong>Safety limits:</strong></p>
              <ul className="list-disc list-inside space-y-1 ml-2 text-muted-foreground">
                <li>The plan and the calorie, protein and body-fat tools are not for anyone under 18, pregnant or breastfeeding, or who has or has had an eating disorder.</li>
                <li>BMI below 17: we give no numbers and suggest seeing a doctor.</li>
                <li>BMI from 17 to below 18.5 (underweight): no calorie reduction and at most 3 strength days a week.</li>
                <li>BMI below 20, very low body fat, or estimated needs under 1,500 kcal: no calorie reduction.</li>
              </ul>
              <p className="text-muted-foreground">BMI below 18.5 is the usual definition of underweight. The other limits are our own cautious choices.</p>
            </div>
          </section>

          {/* Protein Section */}
          <section className="mb-12">
            <div className="flex items-center gap-3 mb-4">
              <div className="h-10 w-10 rounded-xl gradient-red flex items-center justify-center">
                <FlaskConical className="h-5 w-5 text-primary-foreground" />
              </div>
              <h2 className="text-xl font-bold">PROTEIN & <span className="text-primary">MACRO SPLIT</span></h2>
            </div>

            <div className="space-y-4 text-sm text-foreground/80 leading-relaxed">
              <p>Protein targets are estimated from <strong>total body weight</strong> and capped at 35% of the starting energy budget. Above BMI 30 we use the weight at BMI 30. Lean mass is shown only as an approximate figure.</p>
              <p><strong>LBM = Total Weight × (1 − Body Fat %)</strong></p>

              <Card className="bg-card border-border">
                <CardContent className="p-5">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-border">
                        <th className="text-left py-2 font-semibold text-foreground">Goal</th>
                        <th className="text-left py-2 font-semibold text-foreground">Protein (g/kg body weight)</th>
                        <th className="text-left py-2 font-semibold text-foreground">Rationale</th>
                      </tr>
                    </thead>
                    <tbody className="text-muted-foreground">
                      <tr className="border-b border-border/50"><td className="py-2">Fat Loss</td><td>2.0</td><td>Help keep muscle while eating less</td></tr>
                      <tr className="border-b border-border/50"><td className="py-2">Lean Muscle</td><td>1.6</td><td>Support muscle protein synthesis</td></tr>
                      <tr><td className="py-2">Recomposition</td><td>1.6 (2.0 with the high-protein option)</td><td>Support muscle at maintenance calories</td></tr>
                    </tbody>
                  </table>
                </CardContent>
              </Card>

              <p>Remaining calories are distributed between carbohydrates and fats based on diet style selection:</p>
              <ul className="list-disc list-inside space-y-1 ml-2 text-muted-foreground">
                <li><strong>Standard:</strong> ~30% fat, remaining carbs</li>
                <li><strong>Keto:</strong> About 5% carbs, protein as above, the rest fat</li>
                <li><strong>High Protein:</strong> Approximately 30% fat; protein target 2.0 g/kg within energy budget</li>
                <li><strong>Vegetarian:</strong> Same macro ratios, vegetarian meals and protein sources</li>
              </ul>
            </div>
          </section>

          {/* Training Section */}
          <section className="mb-12">
            <div className="flex items-center gap-3 mb-4">
              <div className="h-10 w-10 rounded-xl gradient-red flex items-center justify-center">
                <BookOpen className="h-5 w-5 text-primary-foreground" />
              </div>
              <h2 className="text-xl font-bold">TRAINING <span className="text-primary">PHASES</span></h2>
            </div>

            <div className="space-y-4 text-sm text-foreground/80 leading-relaxed">
              <p>The 8 weeks have four phases. This schedule is our own design, not a proven best schedule:</p>

              <Card className="bg-card border-border">
                <CardContent className="p-5">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-border">
                        <th className="text-left py-2 font-semibold text-foreground">Weeks</th>
                        <th className="text-left py-2 font-semibold text-foreground">Phase</th>
                        <th className="text-left py-2 font-semibold text-foreground">Focus</th>
                      </tr>
                    </thead>
                    <tbody className="text-muted-foreground">
                      <tr className="border-b border-border/50"><td className="py-2">1–2</td><td>Foundation</td><td>Learn movements, establish baseline</td></tr>
                      <tr className="border-b border-border/50"><td className="py-2">3–4</td><td>Build</td><td>Add reps or a small load only when ready</td></tr>
                      <tr className="border-b border-border/50"><td className="py-2">5–6</td><td>Progress</td><td>Add a set where time and recovery allow; no training to failure</td></tr>
                      <tr><td className="py-2">7–8</td><td>Consolidate</td><td>Fewer sets and less effort; review your results</td></tr>
                    </tbody>
                  </table>
                </CardContent>
              </Card>

              <p>Training split auto-selects based on workout frequency:</p>
              <ul className="list-disc list-inside space-y-1 ml-2 text-muted-foreground">
                <li><strong>2–3 days:</strong> Full-body split</li>
                <li><strong>4 days:</strong> Upper/lower split</li>
                <li><strong>5 days:</strong> Upper, lower, push, pull, lower</li>
                <li><strong>6 days:</strong> Push, pull and lower body, twice</li>
              </ul>
            </div>
          </section>

          {/* References */}
          <section className="mb-12">
            <div className="flex items-center gap-3 mb-4">
              <div className="h-10 w-10 rounded-xl gradient-red flex items-center justify-center">
                <ShieldCheck className="h-5 w-5 text-primary-foreground" />
              </div>
              <h2 className="text-xl font-bold">ACADEMIC <span className="text-primary">REFERENCES</span></h2>
            </div>

            <div className="space-y-3">
              {[
                { ref: 'Mifflin MD, St Jeor ST, Hill LA, et al.', title: 'A new predictive equation for resting energy expenditure in healthy individuals.', journal: 'Am J Clin Nutr. 1990;51(2):241-247.', note: 'The foundational equation we use for BMR calculation.' },
                { ref: 'Frankenfield D, Roth-Yousey L, Compher C.', title: 'Comparison of predictive equations for resting metabolic rate in healthy nonobese and obese adults.', journal: 'J Am Diet Assoc. 2005;105(5):775-789.', note: 'Found Mifflin-St Jeor the most reliable of four equations, with clear errors for some individuals.' },
                { ref: 'Morton RW, Murphy KT, McKellar SR, et al.', title: 'A systematic review, meta-analysis and meta-regression of the effect of protein supplementation on resistance training-induced gains in muscle mass and strength.', journal: 'Br J Sports Med. 2018;52(6):376-384.', note: 'Found no added muscle on average above about 1.6 g/kg a day.' },
                { ref: 'Helms ER, Aragon AA, Fitschen PJ.', title: 'Evidence-based recommendations for natural bodybuilding contest preparation.', journal: 'J Int Soc Sports Nutr. 2014;11:20.', note: 'Supports higher protein during caloric deficit for muscle preservation.' },
                { ref: 'Williams TD, Tolusso DV, Fedewa MV, Esco MR.', title: 'Comparison of periodized and non-periodized resistance training on maximal strength.', journal: 'Sports Med. 2017;47(10):2083-2100.', note: 'Found larger strength gains when training was varied in a planned way.' },
              ].map((r) => (
                <Card key={r.ref} className="bg-card border-border">
                  <CardContent className="p-4">
                    <p className="text-xs text-foreground/90"><strong>{r.ref}</strong> {r.title}</p>
                    <p className="text-xs text-muted-foreground italic mt-1">{r.journal}</p>
                    <p className="text-xs text-red-300 mt-2">↳ {r.note}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>

          {/* CTA */}
          <Card className="bg-primary/5 border-primary/30">
            <CardContent className="p-6 text-center">
              <h2 className="text-xl font-bold mb-2">SEE IT <span className="text-primary">IN ACTION</span></h2>
              <p className="text-sm text-muted-foreground mb-4">Get a free plan built from these formulas and your answers.</p>
              <Link to="/build-my-plan">
                <Button className="gradient-red border-0 font-bold gap-2">
                  Build My Plan <ArrowRight className="h-5 w-5" />
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default Methodology;

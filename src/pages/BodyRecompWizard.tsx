import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Slider } from '@/components/ui/slider';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { ArrowLeft, ArrowRight, Dumbbell, User, Target, Settings2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import SEOHead from '@/components/SEOHead';
import { trackCTAClick } from '@/lib/tracking';
import { validateInputs, type UserInputs } from '@/lib/calculations';
import { loadProfile, storeProfile } from '@/lib/plan-storage';
import { profileProblem } from '@/lib/safety';
import BringBack from '@/components/results/BringBack';
import { CM_PER_IN, ErrorNote, KG_PER_LB, NumberField, UnitToggle } from '@/components/CalculatorFields';

const defaultInputs: UserInputs = {
  age: 30, sex: 'male', heightCm: 175, weightKg: 80, bodyFatPercent: 20,
  goal: 'recomp', workoutFrequency: 3, stepCount: 7000,
  dietStyle: 'standard', equipmentAccess: 'gym', runningInterest: false, experience:'beginner', sessionMinutes:45,
};

const stepMeta = [
  { icon: User, title: 'YOUR BODY STATS', desc: 'Tell us about your body composition', color: 'from-lime-500/15 to-emerald-500/5' },
  { icon: Target, title: 'GOALS & ACTIVITY', desc: 'What are you working toward?', color: 'from-lime-500/15 to-emerald-500/5' },
  { icon: Settings2, title: 'PREFERENCES', desc: 'Customize your plan to your lifestyle', color: 'from-lime-500/15 to-emerald-500/5' },
];

// Answers so far, for this browser tab only, so a refresh does not lose them.
const DRAFT = 'recomp-draft';
const UNITS = 'recomp-units';
function loadDraft(): UserInputs | null {
  try {
    const draft = JSON.parse(sessionStorage.getItem(DRAFT) || 'null');
    validateInputs(draft);
    return draft;
  } catch {
    return null;
  }
}

const BodyRecompWizard = () => {
  const location = useLocation();
  // The step lives in the browser history, so the browser's Back button goes one step back.
  // Without saved answers (storage cleared or blocked) always start at the measurements.
  const [ready, setReady] = useState(() => !!(loadDraft() ?? loadProfile()));
  const step = ready ? Math.min(3, Math.max(1, Number(location.state?.step) || 1)) : 1;
  const [inputs, setInputs] = useState<UserInputs>(() => loadDraft() ?? loadProfile() ?? defaultInputs);
  const [metric, setMetric] = useState(() => { try { return sessionStorage.getItem(UNITS) !== 'us'; } catch { return true; } });
  const [applies, setApplies] = useState<'none' | 'some' | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [direction, setDirection] = useState(1);
  const navigate = useNavigate();
  const totalSteps = 3;

  // A new step starts at its title. Without this a phone stays at the bottom, where the button was, and the first questions are above the screen.
  const title = useRef<HTMLHeadingElement>(null);
  const shownStep = useRef(step);
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    title.current?.focus({ preventScroll: true });
    title.current?.scrollIntoView?.({ block: 'start' });
  }, [step]);
  const changeUnits = (value: boolean) => {
    setMetric(value);
    try { sessionStorage.setItem(UNITS, value ? 'metric' : 'us'); } catch { /* storage is optional */ }
  };

  const update = (field: keyof UserInputs, value: unknown) => {
    setInputs((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => { const c = { ...prev }; delete c[field]; delete c.profile; return c; });
  };

  const validateStep = (s: number): boolean => {
    const errs: Record<string, string> = {};
    if (s === 1) {
      const problem = profileProblem(inputs);
      if (problem) errs.profile = problem;
      if (!(inputs.bodyFatPercent >= 3 && inputs.bodyFatPercent <= 60)) errs.bodyFatPercent = 'Body fat: 3–60%';
    }
    if (s === 2) {
      if (inputs.workoutFrequency < 2 || inputs.workoutFrequency > 6) errs.workoutFrequency = 'Frequency: 2–6';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const next = () => {
    if (!validateStep(step)) return;
    try { sessionStorage.setItem(DRAFT, JSON.stringify(inputs)); } catch { /* storage is optional */ }
    setReady(true);
    setDirection(1);
    navigate('/build-my-plan', { state: { step: step + 1 } });
  };
  const prev = () => { setDirection(-1); navigate(-1); };

  const handleGenerate = () => {
    if (!validateStep(step) || applies !== 'none') return;
    try { validateInputs(inputs); } catch (e) { setErrors({generate: e instanceof Error ? e.message : 'Please check your answers.'}); return; }
    try { sessionStorage.removeItem(DRAFT); } catch { /* storage is optional */ }
    trackCTAClick('generate_plan', 'wizard');
    storeProfile(inputs);
    navigate('/build-my-plan/results',{state:{inputs}});
  };

  const meta = stepMeta[step - 1];

  const slideVariants = {
    enter: (d: number) => ({ x: d > 0 ? 60 : -60, opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: (d: number) => ({ x: d > 0 ? -60 : 60, opacity: 0 }),
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SEOHead
        title="Build Your Fitness Plan | GearUpToFit"
        description="Answer a few questions about your body, goals, and preferences to get a personalized 8-week fitness plan."
        path="/build-my-plan"
      />
      <Header />

      <main className="flex-1 py-8 md:py-16">
        <div className="container max-w-3xl"><div className="mb-7"><p className="text-xs font-bold uppercase tracking-widest text-primary mb-3">GEARUPTOFIT / PERSONALIZE YOUR PROGRAM</p><h1 className="text-3xl md:text-5xl font-bold tracking-tight mb-3">Make fitness fit your life.</h1><p className="text-muted-foreground text-base leading-relaxed">Three simple steps to create a realistic eight-week workout, nutrition and recovery program. Your information stays in your browser.</p></div>
          {/* Step indicators */}
          <div className="mb-8">
            <div className="flex items-center justify-between mb-4">
              {stepMeta.map((s, i) => (
                <div key={i} className="flex items-center gap-2">
                  <div className={`h-9 w-9 rounded-xl flex items-center justify-center text-xs font-bold transition-all duration-300 ${
                    i + 1 <= step ? 'gradient-red text-primary-foreground shadow-lg shadow-primary/20' : 'bg-secondary text-muted-foreground'
                  }`}>
                    {i + 1}
                  </div>
                  <span className={`hidden sm:block text-xs font-medium transition-colors ${i + 1 === step ? 'text-foreground' : 'text-muted-foreground'}`}>
                    {s.title.split(' ')[0]}
                  </span>
                  {i < 2 && <div className={`hidden sm:block w-12 md:w-20 h-px mx-2 ${i + 1 < step ? 'bg-primary/50' : 'bg-border'}`} />}
                </div>
              ))}
            </div>
            <Progress value={(step / totalSteps) * 100} className="h-1.5" />
          </div>

          {/* Card */}
          <div className="stat-card !p-0 overflow-hidden">
            {/* Step header */}
            {meta && (
              <div className={`bg-gradient-to-r ${meta.color} p-6 border-b border-border/50`}>
                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 rounded-xl gradient-red flex items-center justify-center shadow-lg shadow-primary/20">
                    <meta.icon className="h-5 w-5 text-primary-foreground" />
                  </div>
                  <div>
                    <h2 ref={title} tabIndex={-1} className="text-xl font-bold scroll-mt-28 outline-none">{meta.title}</h2>
                    <p className="text-sm text-muted-foreground">{meta.desc}</p>
                  </div>
                </div>
              </div>
            )}

            <div className="p-6 md:p-8 min-h-[380px]">
              <AnimatePresence mode="wait" custom={direction}>
                <motion.div
                  key={step}
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.25, ease: [0.25, 0.46, 0.45, 0.94] }}
                >
                  {/* Step 1 */}
                  {step === 1 && (
                    <div className="space-y-5">
                      <UnitToggle metric={metric} onChange={changeUnits} />
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <NumberField id="age" label="Age" value={inputs.age} onChange={(v) => update('age', v)} />
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground uppercase tracking-wider">Sex</Label>
                          <RadioGroup aria-label="Sex used in the formula" value={inputs.sex} onValueChange={(v) => update('sex', v)} className="flex gap-2 mt-1.5">
                            {['male', 'female'].map(s => (
                              <label key={s} className={`flex-1 flex items-center justify-center gap-2 h-12 rounded-lg border cursor-pointer transition-all duration-200 text-sm font-medium focus-within:ring-2 focus-within:ring-primary ${
                                inputs.sex === s ? 'border-primary bg-primary/10 text-primary' : 'border-border/50 bg-secondary/30 hover:border-primary/30'
                              }`}>
                                <RadioGroupItem value={s} className="sr-only" />
                                {s === 'male' ? '♂ Male' : '♀ Female'}
                              </label>
                            ))}
                          </RadioGroup>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <NumberField id="height" label={`Height (${metric ? 'cm' : 'in'})`} factor={metric ? 1 : CM_PER_IN} value={inputs.heightCm} onChange={(v) => update('heightCm', v)} />
                        </div>
                        <div>
                          <NumberField id="weight" label={`Weight (${metric ? 'kg' : 'lb'})`} factor={metric ? 1 : KG_PER_LB} value={inputs.weightKg} onChange={(v) => update('weightKg', v)} />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <Label className="text-xs text-muted-foreground uppercase tracking-wider">Body Fat Estimate</Label>
                          <div className="text-right">
                            <span className="text-2xl font-bold text-primary font-semibold">{inputs.bodyFatPercent}%</span>

                          </div>
                        </div>
                        <Slider value={[inputs.bodyFatPercent]} onValueChange={([v]) => update('bodyFatPercent', v)} min={3} max={60} step={1} aria-label="Body fat estimate, percent" className="mt-3" />
                        <p className="text-sm text-muted-foreground mt-3">A rough guess is fine. It does not change your energy or protein formula. If it is very low, the plan will not suggest eating less.</p>
                        {errors.bodyFatPercent && <p className="text-sm text-red-300 mt-1">{errors.bodyFatPercent}</p>}
                      </div>
                      <ErrorNote message={errors.profile ?? null} />
                    </div>
                  )}

                  {/* Step 2 */}
                  {step === 2 && (
                    <div className="space-y-5">
                      <div>
                        <Label className="text-xs text-muted-foreground uppercase tracking-wider mb-3 block">Primary Goal</Label>
                        <RadioGroup value={inputs.goal} onValueChange={(v) => update('goal', v)} className="space-y-2">
                          {[
                            { value: 'fat-loss', label: '🔥 Fat Loss', desc: 'Lose body fat while preserving muscle', detail: '~15% deficit if appropriate' },
                            { value: 'lean-muscle', label: '💪 Lean Muscle', desc: 'Build muscle with minimal fat gain', detail: '~5% surplus' },
                            { value: 'recomp', label: '⚡ Recomposition', desc: 'Work toward strength and body composition changes', detail: 'Maintenance' },
                          ].map((g) => (
                            <label key={g.value} className={`flex items-center gap-4 p-4 rounded-xl border cursor-pointer transition-all duration-200 focus-within:ring-2 focus-within:ring-primary ${
                              inputs.goal === g.value ? 'border-primary bg-primary/5 shadow-lg shadow-primary/5' : 'border-border/50 bg-secondary/20 hover:border-primary/30'
                            }`}>
                              <RadioGroupItem value={g.value} className="sr-only" />
                              <div className={`h-10 w-10 rounded-xl flex items-center justify-center text-lg ${
                                inputs.goal === g.value ? 'bg-primary/20' : 'bg-secondary'
                              }`}>
                                {g.label.split(' ')[0]}
                              </div>
                              <div className="flex-1">
                                <p className="text-sm font-semibold">{g.label.split(' ').slice(1).join(' ')}</p>
                                <p className="text-xs text-muted-foreground">{g.desc}</p>
                              </div>
                              <span className={`text-xs font-medium px-2 py-1 rounded-md ${
                                inputs.goal === g.value ? 'bg-primary/20 text-primary' : 'bg-secondary text-muted-foreground'
                              }`}>{g.detail}</span>
                            </label>
                          ))}
                        </RadioGroup>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <Label className="text-xs text-muted-foreground uppercase tracking-wider">Workout Frequency</Label>
                          <span className="text-2xl font-bold text-primary font-semibold">{inputs.workoutFrequency}<span className="text-sm text-muted-foreground font-normal ml-1">days/wk</span></span>
                        </div>
                        <Slider value={[inputs.workoutFrequency]} onValueChange={([v]) => update('workoutFrequency', v)} min={2} max={6} step={1} aria-label="Strength workouts per week" className="mt-3" />
                        <div className="flex justify-between text-xs text-muted-foreground mt-2">
                          <span>2 days</span>
                          <span>{inputs.workoutFrequency <= 3 ? 'Full Body' : inputs.workoutFrequency <= 4 ? 'Upper/Lower' : 'Push/pull/lower'} Split</span>
                          <span>6 days</span>
                        </div>
                      </div>

                      <div>
                        <Label className="text-xs text-muted-foreground uppercase tracking-wider">Daily Step Count</Label>
                        <Select value={String(inputs.stepCount)} onValueChange={(v) => update('stepCount', Number(v))}>
                          <SelectTrigger aria-label="Daily steps" className="mt-1.5 h-12 bg-secondary/30 border-border/50">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="3000">Under 5,000 (Sedentary)</SelectItem>
                            <SelectItem value="5000">~5,000 (Light Activity)</SelectItem>
                            <SelectItem value="7000">~7,000 (Moderate)</SelectItem>
                            <SelectItem value="10000">~10,000 (Active)</SelectItem>
                            <SelectItem value="12000">12,000+ (Very Active)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  )}

                  {/* Step 3 */}
                  {step === 3 && (
                    <div className="space-y-5">
                      <div className="grid sm:grid-cols-2 gap-4">
                        <label className="text-sm font-medium">Training experience
                          <select className="block w-full rounded-lg border bg-secondary p-3 mt-2" value={inputs.experience??'beginner'} onChange={e=>update('experience',e.target.value)}>
                            <option value="beginner">Beginner / returning</option><option value="experienced">Consistent strength training</option>
                          </select>
                        </label>
                        <label className="text-sm font-medium">Time per strength session
                          <select className="block w-full rounded-lg border bg-secondary p-3 mt-2" value={inputs.sessionMinutes??45} onChange={e=>update('sessionMinutes',Number(e.target.value))}>
                            {[20,30,45,60].map(n=><option value={n} key={n}>{n} minutes</option>)}
                          </select>
                          <span className="block mt-2 text-xs font-normal text-muted-foreground">An upper limit. The first weeks are often shorter, on purpose.</span>
                        </label>
                      </div>
                      <div>
                        <Label className="text-xs text-muted-foreground uppercase tracking-wider mb-2 block">Diet Style</Label>
                        <Select value={inputs.dietStyle} onValueChange={(v) => update('dietStyle', v)}>
                          <SelectTrigger aria-label="Diet style" className="h-12 bg-secondary/30 border-border/50">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="standard">Standard (Balanced)</SelectItem>
                            <SelectItem value="high-protein">High Protein</SelectItem>
                            <SelectItem value="keto">Keto (Low Carb)</SelectItem>
                            <SelectItem value="vegetarian">Vegetarian</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div>
                        <Label className="text-xs text-muted-foreground uppercase tracking-wider mb-3 block">Equipment Access</Label>
                        <RadioGroup value={inputs.equipmentAccess} onValueChange={(v) => update('equipmentAccess', v)} className="space-y-2">
                          {[
                            { value: 'gym', label: '🏋️ Full Gym', desc: 'Barbells, dumbbells, machines, cables' },
                            { value: 'home', label: '🏠 Home Gym', desc: 'Basic equipment — dumbbells, bands, bench' },
                            { value: 'minimal', label: '🤸 Minimal', desc: 'Bodyweight exercises only' },
                          ].map((e) => (
                            <label key={e.value} className={`flex items-center gap-4 p-4 rounded-xl border cursor-pointer transition-all duration-200 focus-within:ring-2 focus-within:ring-primary ${
                              inputs.equipmentAccess === e.value ? 'border-primary bg-primary/5 shadow-lg shadow-primary/5' : 'border-border/50 bg-secondary/20 hover:border-primary/30'
                            }`}>
                              <RadioGroupItem value={e.value} className="sr-only" />
                              <div className={`h-10 w-10 rounded-xl flex items-center justify-center text-lg ${
                                inputs.equipmentAccess === e.value ? 'bg-primary/20' : 'bg-secondary'
                              }`}>
                                {e.label.split(' ')[0]}
                              </div>
                              <div>
                                <p className="text-sm font-semibold">{e.label.split(' ').slice(1).join(' ')}</p>
                                <p className="text-xs text-muted-foreground">{e.desc}</p>
                              </div>
                            </label>
                          ))}
                        </RadioGroup>
                      </div>

                      <div className="flex items-center justify-between p-5 rounded-xl border border-border/50 bg-secondary/20 hover:border-primary/30 transition-colors">
                        <div>
                          <Label className="text-sm font-semibold flex items-center gap-2">🏃 Running Interest</Label>
                          <p className="text-xs text-muted-foreground mt-1">Include a conservative run-walk option</p>
                        </div>
                        <Switch aria-label="Running interest" checked={inputs.runningInterest} onCheckedChange={(v) => update('runningInterest', v)} />
                      </div>
                      <div className="rounded-xl border border-border bg-secondary/30 p-4 space-y-3 text-sm leading-relaxed">
                        <p className="font-semibold">Before we make your plan: does any of this apply to you?</p>
                        <ul className="list-disc pl-5 space-y-1">
                          <li>You are under 18</li>
                          <li>You are pregnant or breastfeeding</li>
                          <li>You have, or have had, an eating disorder</li>
                          <li>A doctor has told you to limit exercise or follow a special diet, or you have a condition such as diabetes, heart or kidney disease</li>
                          <li>You have new chest pain, fainting or unusual breathlessness</li>
                        </ul>
                        <div className="space-y-2" role="radiogroup" aria-label="Does any of this apply to you?">
                          {([['none', 'None of these apply to me'], ['some', 'One or more applies to me']] as const).map(([v, text]) => (
                            <label key={v} className="flex gap-3 items-center min-h-[44px] cursor-pointer">
                              <input type="radio" name="applies" className="h-6 w-6 shrink-0 accent-primary" checked={applies === v} onChange={() => setApplies(v)} />
                              <span>{text}</span>
                            </label>
                          ))}
                        </div>
                        {applies === 'some' && (
                          <div role="alert" className="rounded-xl border border-amber-400/50 bg-amber-400/10 p-4 space-y-2">
                            <p>Then this planner is not the right tool for you: its numbers could be wrong or harmful. A doctor, midwife or dietitian can give you advice that fits. For chest pain, fainting or severe breathlessness, get urgent medical help.</p>
                            <p>Worried about food or your weight? You can talk to <a className="underline" href="https://www.beateatingdisorders.org.uk/" target="_blank" rel="noopener noreferrer">Beat (UK)</a> or <a className="underline" href="https://www.nationaleatingdisorders.org/" target="_blank" rel="noopener noreferrer">NEDA (US)</a>.</p>
                          </div>
                        )}
                        <p className="text-muted-foreground">Your answer here is not saved or sent anywhere. The plan is general guidance for healthy adults, not medical advice.</p>
                        {errors.generate&&<p role="alert" className="text-destructive">{errors.generate}</p>}
                      </div>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Navigation */}
            <div className="flex justify-between gap-3 p-4 sm:p-6 border-t border-border/50 bg-card/50">
              {step > 1 ? (
                <Button variant="outline" onClick={prev} className="gap-2 border-border/50 hover:bg-secondary/50">
                  <ArrowLeft className="h-4 w-4" /> Back
                </Button>
              ) : <div />}
              {step < totalSteps ? (
                <Button onClick={next} className="gradient-red border-0 gap-2 font-semibold shadow-lg shadow-primary/20 hover:shadow-primary/40 transition-all hover:scale-[1.02]">
                  Next <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button disabled={applies !== 'none'} aria-describedby={applies === null ? 'answer-first' : undefined} onClick={handleGenerate} className="gradient-red border-0 gap-2 font-bold px-5 sm:px-8 shadow-lg shadow-primary/20 hover:shadow-primary/40 transition-all hover:scale-[1.02]" >
                  <Dumbbell className="h-4 w-4" /> Generate My Plan
                </Button>
              )}
            </div>
            {step === totalSteps && applies === null && (
              <p id="answer-first" className="px-4 sm:px-6 pb-4 bg-card/50 text-sm text-right text-muted-foreground">Answer the question above first.</p>
            )}
          </div>
          {step === 1 && <BringBack />}
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default BodyRecompWizard;

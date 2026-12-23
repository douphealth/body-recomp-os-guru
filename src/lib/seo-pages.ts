// Programmatic SEO page generator — creates 50+ unique plan pages from variable combos

export interface SEOPageConfig {
  slug: string;
  title: string;
  metaTitle: string;
  metaDesc: string;
  heroSubtitle: string;
  quickAnswer: string;
  highlights: string[];
  faqs: { q: string; a: string }[];
  relatedLinks: { url: string; title: string; desc: string }[];
  relatedPlans: { slug: string; title: string }[];
}

type Goal = 'fat-loss' | 'lean-muscle' | 'recomp';
type Experience = 'beginner' | 'intermediate' | 'advanced';
type Equipment = 'gym' | 'home' | 'bodyweight';
type Diet = 'standard' | 'keto' | 'high-protein' | 'vegetarian';

const goalLabels: Record<Goal, string> = { 'fat-loss': 'Fat Loss', 'lean-muscle': 'Lean Muscle', recomp: 'Body Recomposition' };
const expLabels: Record<Experience, string> = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };
const equipLabels: Record<Equipment, string> = { gym: 'Gym', home: 'Home', bodyweight: 'Bodyweight' };
const dietLabels: Record<Diet, string> = { standard: 'Standard', keto: 'Keto', 'high-protein': 'High Protein', vegetarian: 'Vegetarian' };

// These texts describe what the planner really does (see calculations.ts, safety.ts and training-engine.ts).
const goalEnergy: Record<Goal, string> = {
  'fat-loss': 'about 15% below your estimated maintenance calories, and no reduction at all if your weight or energy needs are already low',
  'lean-muscle': 'about 5% above your estimated maintenance calories',
  recomp: 'your estimated maintenance calories',
};
const goalFreq: Record<Goal, string> = { 'fat-loss': '3 or 4 days a week', 'lean-muscle': '3 to 5 days a week', recomp: '3 or 4 days a week' };
const expSets: Record<Experience, string> = {
  beginner: '2 to 3 sets for the main exercises, with a lighter last phase',
  intermediate: '3 to 4 sets for the main exercises, with a lighter last phase',
  advanced: '3 to 4 sets for the main exercises, with a lighter last phase',
};
const equipDesc: Record<Equipment, string> = { gym: 'dumbbells, cables and machines', home: 'dumbbells and a stable bench', bodyweight: 'no equipment' };
const proteinPerKg = (goal: Goal, diet: Diet) => (goal === 'fat-loss' || diet === 'high-protein' ? '2.0 g' : '1.6 g');
const WHO_FOR =
  'It is for healthy adults. It is not for anyone under 18, pregnant or breastfeeding, or who has or has had an eating disorder. With a medical condition, ask a doctor first.';

function buildQuickAnswer(goal: Goal, exp: Experience, equip: Equipment, diet: Diet): string {
  return `This free 8-week plan is for ${goalLabels[goal].toLowerCase()} with ${equipDesc[equip]}. The planner starts from ${goalEnergy[goal]}. It uses ${proteinPerKg(goal, diet)} of protein per kg of body weight a day, with an upper limit of 35% of calories. A common choice is to train ${goalFreq[goal]}, with ${expSets[exp]}. Your own numbers depend on your age, sex, height, weight and activity. ${WHO_FOR}`;
}

function buildHighlights(goal: Goal, exp: Experience, equip: Equipment, diet: Diet): string[] {
  const items: string[] = [];
  items.push(`Starting calories: ${goalEnergy[goal]}`);
  items.push(`Protein: ${proteinPerKg(goal, diet)} per kg of body weight a day, up to 35% of calories`);
  items.push(`Strength workouts with ${equipDesc[equip]}, and an alternative for every exercise`);
  items.push(`${expSets[exp][0].toUpperCase()}${expSets[exp].slice(1)}; choose 2 to 6 days a week`);
  items.push('Four phases of two weeks: foundation, build, progress, consolidate');
  if (diet === 'keto') items.push('Low-carb split: about 5% of calories from carbs, protein as above, the rest from fat');
  if (diet === 'vegetarian') items.push('Vegetarian example meals and protein sources');
  items.push('A 7-day example menu, a grocery list, a workout log and a PDF to download');
  return items;
}

function buildFAQs(goal: Goal, exp: Experience, equip: Equipment, diet: Diet): { q: string; a: string }[] {
  const label = goalLabels[goal].toLowerCase();
  const faqs: { q: string; a: string }[] = [];
  faqs.push({
    q: `How many calories should I eat for ${label}?`,
    a: `There is no single number that fits everyone. The planner starts from ${goalEnergy[goal]}. It estimates maintenance from your age, sex, height, weight, steps and training days. The estimate can be clearly off for one person, so check hunger, energy and progress after 2 to 3 weeks.`,
  });
  faqs.push({
    q: `How much protein do I need for ${label}?`,
    a: `The planner uses ${proteinPerKg(goal, diet)} per kg of body weight a day, with an upper limit of 35% of calories. A 2018 review of 49 studies found that more than about 1.6 g per kg a day did not add more muscle on average. If you have kidney disease, ask your doctor first.`,
  });
  if (equip === 'bodyweight') {
    faqs.push({
      q: 'Can I build muscle with bodyweight exercises only?',
      a: 'Yes, especially if you are new to training. Make the exercises harder over time with more repetitions, slower movement or harder versions. Pulling exercises for the back are difficult to load without equipment.',
    });
  }
  if (diet === 'keto') {
    faqs.push({
      q: `Is keto good for ${label}?`,
      a: 'It is optional. Some people find it easier to follow and others find training harder on few carbs. Speak to your doctor first if you take diabetes or blood-pressure medicine, or have kidney, liver or heart disease. The planner cannot guarantee ketosis.',
    });
  }
  if (diet === 'vegetarian') {
    faqs.push({
      q: 'Can I get enough protein on a vegetarian diet?',
      a: 'Yes. Beans, lentils, tofu, tempeh, yogurt, cheese and eggs are good sources. Eating different sources over the day covers the amino acids you need; you do not have to combine them in one meal.',
    });
  }
  faqs.push({
    q: 'How is my calorie target calculated?',
    a: 'We use the Mifflin-St Jeor equation (1990) to estimate resting energy, then multiply it by a factor for your training days and daily steps. Then we adjust it for your goal.',
  });
  faqs.push({
    q: 'How fast will I see results?',
    a: 'It differs a lot between people, and we do not promise a result or a date. Compare how many repetitions you can do, how you feel and, if it helps you, your measurements at the start and after 8 weeks.',
  });
  faqs.push({
    q: 'Who should not use this plan?',
    a: 'Do not use it if you are under 18, pregnant or breastfeeding, or have or have had an eating disorder. If you have a medical condition, an injury or a special diet, get individual advice first.',
  });
  return faqs;
}

function buildRelatedLinks(goal: Goal, _exp: Experience, _equip: Equipment): { url: string; title: string; desc: string }[] {
  const links = [
    { url: 'https://gearuptofit.com/', title: 'GearUpToFit — Training & Weight Loss', desc: 'Explore our full library of workout routines and weight-loss strategies.' },
    { url: 'https://gearuptofit.com/about-us/', title: 'About GearUpToFit', desc: 'Who we are and how we work.' },
  ];
  if (goal === 'fat-loss') {
    links.push({ url: 'https://gearuptofit.com/running/how-to-choose-the-right-running-shoes/', title: 'How to Choose Running Shoes', desc: 'Add running to your fat loss plan with the right footwear.' });
  }
  links.push({ url: 'https://gearuptofit.com/review/running-shoes/', title: 'Best Running Shoes — Reviews', desc: 'Reviews and comparisons of running shoes.' });
  return links;
}

function generatePage(goal: Goal, exp: Experience, equip: Equipment, diet: Diet): SEOPageConfig {
  const slug = `${goal}-${exp}-${equip}-${diet}`;
  const title = `${goalLabels[goal]} — ${expLabels[exp]} ${equipLabels[equip]} ${dietLabels[diet]} Plan`;
  const metaTitle = `${goalLabels[goal]} ${expLabels[exp]} ${equipLabels[equip]} ${dietLabels[diet]} Plan — Free 8-Week Program | GearUpToFit`;
  const metaDesc = `${expLabels[exp]} ${goalLabels[goal].toLowerCase()} plan with ${equipLabels[equip].toLowerCase()} workouts and ${dietLabels[diet].toLowerCase()} diet. Free 8-week program with calorie targets, macro split, and training schedule.`;

  const relatedPlans: { slug: string; title: string }[] = [];
  const otherEquip: Equipment[] = (['gym', 'home', 'bodyweight'] as Equipment[]).filter(e => e !== equip);
  otherEquip.forEach(e => relatedPlans.push({ slug: `${goal}-${exp}-${e}-${diet}`, title: `${goalLabels[goal]} — ${expLabels[exp]} ${equipLabels[e]} ${dietLabels[diet]}` }));
  const otherDiets: Diet[] = (['standard', 'keto', 'high-protein', 'vegetarian'] as Diet[]).filter(d => d !== diet);
  otherDiets.slice(0, 2).forEach(d => relatedPlans.push({ slug: `${goal}-${exp}-${equip}-${d}`, title: `${goalLabels[goal]} — ${expLabels[exp]} ${equipLabels[equip]} ${dietLabels[d]}` }));

  return {
    slug,
    title,
    metaTitle: metaTitle.slice(0, 60),
    metaDesc: metaDesc.slice(0, 160),
    heroSubtitle: `${expLabels[exp]}-level ${goalLabels[goal].toLowerCase()} with ${equipLabels[equip].toLowerCase()} workouts and ${dietLabels[diet].toLowerCase()} nutrition`,
    quickAnswer: buildQuickAnswer(goal, exp, equip, diet),
    highlights: buildHighlights(goal, exp, equip, diet),
    faqs: buildFAQs(goal, exp, equip, diet),
    relatedLinks: buildRelatedLinks(goal, exp, equip),
    relatedPlans,
  };
}

const goals: Goal[] = ['fat-loss', 'lean-muscle', 'recomp'];
const experiences: Experience[] = ['beginner', 'intermediate', 'advanced'];
const equipments: Equipment[] = ['gym', 'home', 'bodyweight'];
const diets: Diet[] = ['standard', 'keto', 'high-protein', 'vegetarian'];

export const seoPages: Map<string, SEOPageConfig> = new Map();

goals.forEach(g => {
  experiences.forEach(e => {
    equipments.forEach(eq => {
      diets.forEach(d => {
        const page = generatePage(g, e, eq, d);
        seoPages.set(page.slug, page);
      });
    });
  });
});

export const allSEOPageSlugs = Array.from(seoPages.keys());

export const legacyPageMap: Record<string, string> = {
  'fat-loss-beginner-home-workouts': 'fat-loss-beginner-home-standard',
  'runner-cut-plan': 'fat-loss-intermediate-gym-standard',
  'lean-muscle-high-protein': 'lean-muscle-intermediate-gym-high-protein',
};

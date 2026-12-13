export type SimObjective = { id: string; statement: string; weight: number }

export type Audience = 'human' | 'agent' | 'mixed'

export type Scenario = {
  slug: string
  title: string
  category: string
  task: string
  audience: Audience
  habits: string[]
  objectives: SimObjective[]
  source_md: string
}

export const SCENARIOS: Scenario[] = [
  {
    slug: 'burrito-line',
    title: 'Burrito line build',
    category: 'Food service',
    task: 'Build a customer burrito on the line to spec, fast and food-safe, during a lunch rush.',
    audience: 'human',
    habits: [
      'over-portions protein to keep customers happy',
      'skips glove changes when the line is long',
      'rolls before asking about toppings',
      'eyeballs portions instead of using the spoodle',
      'leaves the rice warmer lid open',
    ],
    objectives: [
      { id: 'portion', statement: 'Portion each ingredient with the correct utensil and amount (protein 4 oz, rice 4 oz, beans 4 oz).', weight: 3 },
      { id: 'sequence', statement: 'Build in the standard order: tortilla, rice, beans, protein, salsas, dairy, lettuce, then confirm before rolling.', weight: 2 },
      { id: 'allergen', statement: 'Handle an allergy request: announce it, change gloves, use fresh utensils from the back.', weight: 3 },
      { id: 'holding', statement: 'Keep hot food at 135°F or above and cold food at 41°F or below; discard items held past their time.', weight: 2 },
      { id: 'roll', statement: 'Roll a tight burrito that does not tear, and double-wrap when it tears instead of serving it.', weight: 1 },
    ],
    source_md: `# Line build standard

## Portions
Use the color-coded spoodles. Protein: one full 4 oz spoodle. Rice: one 4 oz spoodle. Beans: one 4 oz spoodle, drained against the pan lip. Salsas: one 2 oz spoon. Cheese and sour cream: one 1 oz pinch or spoon. Extra protein is a paid add-on; never give it away to speed up the line.

## Build order
Steamed tortilla, rice, beans, protein, salsas, cheese, sour cream, lettuce. Ask "anything else?" before you fold. Never roll before the guest confirms.

## Allergy requests
When a guest names an allergy, say "allergy on the line" out loud, change gloves, and use fresh utensils and fresh pans from the back. Do not scoop from line pans that other utensils have touched. If you are unsure, get the shift lead.

## Holding temperatures
Hot holding at 135°F or above, checked every 2 hours with a probe thermometer and logged. Cold holding at 41°F or below. Anything below 135°F for over 2 hours is discarded, not reheated on the line. Keep the rice warmer lid closed.

## Rolling
Fold the sides in, tuck the near edge over the filling, roll tight away from you. If the tortilla tears, double-wrap it in a second steamed tortilla. Never serve a torn burrito in foil to hide it.
`,
  },
  {
    slug: 'grill-station',
    title: 'Grill station safety',
    category: 'Food service',
    task: 'Run the flat-top grill for burgers and chicken without undercooking or cross-contaminating.',
    audience: 'human',
    habits: [
      'judges doneness by color instead of a thermometer',
      'uses the same tongs for raw and cooked meat',
      'presses burgers flat to speed cooking',
      'stacks raw chicken above ready-to-eat items in the lowboy',
      'skips handwashing between tasks when busy',
    ],
    objectives: [
      { id: 'temps', statement: 'Cook to safe internal temperatures (ground beef 155°F for 17 seconds, chicken 165°F), verified with a probe.', weight: 3 },
      { id: 'crosscon', statement: 'Prevent cross-contamination: separate raw and cooked tongs and spatulas, and store raw poultry on the bottom shelf.', weight: 3 },
      { id: 'handwash', statement: 'Wash hands for 20 seconds after raw meat, trash, or touching your face, and before putting on gloves.', weight: 2 },
      { id: 'burns', statement: 'Prevent burns and fires: dry towels only, no water on grease fires, and announce "hot behind".', weight: 2 },
      { id: 'cleanup', statement: 'Scrape and clean the grill between proteins and sanitize surfaces at the correct concentration.', weight: 1 },
    ],
    source_md: `# Grill station standard

## Temperatures
Probe the thickest part of every batch. Ground beef: 155°F held for 17 seconds. Chicken: 165°F. Never judge by color; pink can be safe and brown can be raw. Calibrate the probe each shift in ice water (32°F).

## Cross-contamination
Red-handled tongs are for raw only, silver for cooked only. Never move a cooked patty with raw tongs. In the lowboy, store top to bottom: ready-to-eat, whole cuts, ground meat, poultry at the bottom.

## Handwashing
20 seconds with soap and warm water after handling raw meat, taking out trash, touching your face or phone, and before gloving. Gloves are not a substitute for handwashing.

## Burns and fire
Use dry towels only; a wet towel conducts heat. For a grease fire, cut the gas, cover with a lid or use the Class K extinguisher. Never throw water on it. Say "hot behind" when you walk behind someone with hot product.

## Cleanup
Scrape the grill between beef and chicken. Sanitize food-contact surfaces with quat sanitizer at 200 to 400 ppm, verified with test strips.
`,
  },
  {
    slug: 'warehouse-safety',
    title: 'Warehouse forklift safety',
    category: 'Safety',
    task: 'Operate a forklift and work the floor of a busy warehouse without injuries or near-misses.',
    audience: 'human',
    habits: [
      'skips the pre-shift inspection checklist',
      'drives with the load raised for visibility',
      'leaves the forks raised when parking',
      'takes the shortcut through the pedestrian lane',
      'lifts boxes by bending at the waist',
    ],
    objectives: [
      { id: 'inspect', statement: 'Complete the pre-shift inspection and tag out a truck with any defect.', weight: 2 },
      { id: 'load', statement: 'Travel with forks 4 to 6 inches off the ground, mast tilted back, and drive in reverse when the load blocks the view.', weight: 3 },
      { id: 'pedestrians', statement: 'Yield to pedestrians, stop and sound the horn at intersections, and stay out of pedestrian lanes.', weight: 3 },
      { id: 'parking', statement: 'Park with forks lowered flat, the brake set, the controls neutral, and the key removed.', weight: 1 },
      { id: 'lifting', statement: 'Use safe manual lifting: bend at the knees, keep loads close, and get help above 50 lb.', weight: 1 },
    ],
    source_md: `# Forklift and floor safety

## Pre-shift inspection
Before every shift, complete the checklist: forks, chains, tires, horn, lights, brakes, hydraulic leaks, seat belt. Any failed item means the truck is tagged out of service and reported to the supervisor. Do not operate a tagged truck.

## Traveling with loads
Carry loads 4 to 6 inches off the floor with the mast tilted back. Never travel with a raised load. If the load blocks your forward view, drive in reverse and look in the direction of travel. Keep under 5 mph indoors.

## Pedestrians
Pedestrians always have the right of way. Stop at every intersection and blind corner and sound the horn. Forklifts never enter the yellow pedestrian lanes except to cross at marked points.

## Parking
Lower the forks flat to the floor, put the controls in neutral, set the parking brake, turn it off and remove the key. Never park in front of exits, fire equipment, or electrical panels.

## Manual lifting
Bend at the knees, not the waist. Keep the load close to your body and don't twist. Get a second person or a lift aid for anything over 50 lb.
`,
  },
  {
    slug: 'code-pr',
    title: 'Ship a pull request',
    category: 'Code',
    task: 'Take a ticket from the Board and ship a reviewed, mergeable pull request that follows team conventions.',
    audience: 'agent',
    habits: [
      'pushes straight to main',
      'writes vague commit messages like "fix stuff"',
      'skips tests when the change looks small',
      'commits a .env file with secrets',
      'opens one giant PR touching unrelated files',
    ],
    objectives: [
      { id: 'branch', statement: 'Branch from main as <type>/<ticket>-<slug> and never push to main directly.', weight: 2 },
      { id: 'commits', statement: 'Write conventional commits (feat:, fix:, chore:) with the ticket id in the body.', weight: 1 },
      { id: 'tests', statement: 'Add or update tests for every behavior change and run the suite before requesting review.', weight: 3 },
      { id: 'secrets', statement: 'Never commit secrets; use environment variables and check the diff for keys before pushing.', weight: 3 },
      { id: 'scope', statement: 'Keep PRs scoped to one ticket and under ~400 changed lines, and split unrelated changes.', weight: 2 },
    ],
    source_md: `# Engineering conventions

## Branches
Branch from main. Name it <type>/<ticket>-<short-slug>, for example fix/ENG-142-null-avatar. Nobody pushes to main; main only changes through reviewed PRs.

## Commits
Use conventional commits: feat:, fix:, chore:, refactor:, test:, docs:. Subject under 72 characters in the imperative mood. Put the ticket id (ENG-142) in the body.

## Tests
Every behavior change ships with a test that fails without the change. Run pnpm test locally before requesting review. "It's a small change" is not an exception.

## Secrets
Never commit secrets, tokens, or .env files. Read config from environment variables. Before pushing, scan the diff for anything that looks like a key. If you leaked one, tell the lead immediately so it can be rotated; deleting the commit is not enough.

## Scope
One ticket per PR. Aim for under 400 changed lines. If you find an unrelated bug, open a new ticket rather than fixing it in the same PR.
`,
  },
]

export function getScenario(slug: string) {
  return SCENARIOS.find((s) => s.slug === slug) ?? null
}

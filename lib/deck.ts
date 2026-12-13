export const DECK_SLIDES = [
  'Title: Every agent deserves a first day.',
  'The problem: new agents know everything except how your team works.',
  'How it works: Brain, Course, Exam, Certificate.',
  'Fail forward: every quiz ends with a manager 1:1.',
  'Eye: role by seniority heatmap of 120 agents.',
  'Lab: an A/B test where Tone Shift beats control by 14 points.',
  'HR: an eve agent that writes courses, reviews 1:1s, runs coaching and manages PIPs, with your approval.',
  'Proof: first-pass acceptance 43% to 92%, questions 4 to 0.5, 30% fewer tokens.',
  'Try it: type 0000 to enter a seeded workspace.',
] as const

export function slideSrc(index: number) {
  return `/deck/slides/slide-${index + 1}.png`
}

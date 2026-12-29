import type { PushbackCategory, SpeakFrameworkId } from '../types';

export interface SpeakFrameworkSpec {
  id: SpeakFrameworkId;
  label: string;
  shortTag: string;
  beats: [string, string, string];
  prompts: string[];
}

export const SPEAK_FRAMEWORKS: SpeakFrameworkSpec[] = [
  {
    id: 'hook-point-proof',
    label: 'Hook → Point → Proof',
    shortTag: 'Executive Update',
    beats: [
      '1. Hook — State what changed or why this matters right now.',
      '2. Point — Give your clear recommendation or decision in one line.',
      '3. Proof — Back it with one concrete metric, example, or trade-off.',
    ],
    prompts: [
      'Recommend cutting one low-impact project so the team hits the Q3 launch cleanly.',
      'Give a 60-second status briefing on a delayed migration without sounding defensive.',
      'Pitch a process change to a skeptical VP who cares only about cycle time.',
    ],
  },
  {
    id: 'star',
    label: 'STAR (Interview)',
    shortTag: 'High-Stakes Interview',
    beats: [
      '1. Context (S/T) — Set the stakes in ≤2 sentences (zero backstory bloat).',
      '2. Action (A) — Say specifically what YOU decided and drove.',
      '3. Result (R) — Close with measurable impact and what changed permanently.',
    ],
    prompts: [
      'Tell me about a time you pushed back on a senior stakeholder and were right.',
      'Describe a high-visibility failure you owned and how you turned it around.',
      'Give an example of leading through ambiguity when requirements kept shifting.',
    ],
  },
  {
    id: 'prep',
    label: 'PREP (Impromptu)',
    shortTag: 'On-the-Spot Q&A',
    beats: [
      '1. Point — Answer the question directly in your very first sentence.',
      '2. Reason & Example — Explain the core driver + one brief real-world proof.',
      '3. Point — Land the plane by restating the takeaway cleanly and stopping.',
    ],
    prompts: [
      'Should our team adopt this new tool right now or wait another quarter?',
      'What is the biggest bottleneck slowing down execution across teams?',
      'Why are you the right person to lead this initiative over an external hire?',
    ],
  },
];

export interface PushbackScenario {
  id: string;
  category: PushbackCategory;
  categoryLabel: string;
  title: string;
  context: string;
  pressureLine: string;
}

export const PUSHBACK_CATEGORIES: { id: PushbackCategory; label: string }[] = [
  { id: 'boss', label: 'Boss / Exec' },
  { id: 'negotiation', label: 'Negotiation' },
  { id: 'interview', label: 'Interview' },
  { id: 'client', label: 'Client Conflict' },
  { id: 'boundaries', label: 'Boundaries' },
];

export const PUSHBACK_SCENARIOS: PushbackScenario[] = [
  {
    id: 'boss-slip',
    category: 'boss',
    categoryLabel: 'Boss / Executive',
    title: 'Deliverable Slipped in Leadership Review',
    context: 'Weekly leadership review. Your VP interrupts two slides in:',
    pressureLine:
      '“Why did this slip again? Other teams hit their date — I don’t want excuses, I want to know what happened.”',
  },
  {
    id: 'boss-credit',
    category: 'boss',
    categoryLabel: 'Boss / Executive',
    title: 'Peer Took Credit for Your Work',
    context: 'Cross-functional sync with your director present:',
    pressureLine:
      'Your peer presents the rollout architecture you designed as “my proposal” and your director asks, “Great thinking — any thoughts from the rest of the room?”',
  },
  {
    id: 'neg-comp',
    category: 'negotiation',
    categoryLabel: 'Negotiation',
    title: 'Salary / Fee Ask Called “Too High”',
    context: 'Final offer call with hiring manager or procurement lead:',
    pressureLine:
      '“We like you, honestly, but your number is 20% above the band we had in mind. Can you come down to meet us?”',
  },
  {
    id: 'neg-scope',
    category: 'negotiation',
    categoryLabel: 'Negotiation',
    title: 'Unpaid Scope Creep Request',
    context: 'Mid-project check-in right before sign-off:',
    pressureLine:
      '“Since your team is already in the codebase, can you quickly bundle the analytics dashboard into this milestone at the same price?”',
  },
  {
    id: 'int-experience',
    category: 'interview',
    categoryLabel: 'Interview',
    title: 'Out-Tenured by Other Finalists',
    context: 'Final-round panel interview:',
    pressureLine:
      '“Look at this gap on your resume — why should we bet on you over candidates with five straight years in this exact vertical?”',
  },
  {
    id: 'int-weakness',
    category: 'interview',
    categoryLabel: 'Interview',
    title: 'Skeptical Hiring Manager Pushback',
    context: 'Hiring manager leans back mid-answer:',
    pressureLine:
      '“That sounds like a team win. What did YOU actually own when things went sideways?”',
  },
  {
    id: 'client-deadline',
    category: 'client',
    categoryLabel: 'Client Conflict',
    title: 'Unrealistic Friday Deadline Demand',
    context: 'Escalation call with an impatient client stakeholder:',
    pressureLine:
      '“I already promised our board this goes live Friday morning. I don’t care what you have to drop — just make it happen.”',
  },
  {
    id: 'client-blame',
    category: 'client',
    categoryLabel: 'Client Conflict',
    title: 'Public Blame on Shared Call',
    context: '10-person status call with both teams:',
    pressureLine:
      '“Honestly, we feel like we’re doing your team’s QA for you. Why are we paying premium rates for this?”',
  },
  {
    id: 'bound-backhanded',
    category: 'boundaries',
    categoryLabel: 'Boundaries',
    title: 'Backhanded Comment in Group Setting',
    context: 'Team dinner or office hallway in front of colleagues:',
    pressureLine:
      '“Must be nice logging off at 6 PM sharp while the rest of us actually carry the quarter.”',
  },
  {
    id: 'bound-pry',
    category: 'boundaries',
    categoryLabel: 'Boundaries',
    title: 'Pushy Personal / Compensation Question',
    context: 'Social gathering or nosy acquaintance:',
    pressureLine:
      '“Come on, between us — how much are they actually paying you in the new role?”',
  },
];

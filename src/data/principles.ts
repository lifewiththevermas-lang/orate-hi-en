import type { PrincipleCard } from '../types';

export const PRINCIPLE_CARDS: PrincipleCard[] = [
  {
    id: 'pr-facts-first',
    title: 'Lead With Facts, Never Blame',
    category: 'Difficult Conversations',
    situation:
      'A teammate missed two deadlines this week. Say aloud how you would open calmly without triggering defensiveness.',
    notThat: 'You always send things late and now the whole project is stuck.',
    sayThis:
      'I noticed the last two updates arrived a day after our agreed slot. I want to protect Friday’s launch — how are things looking from your side?',
    hindiBridge:
      'आरोप लगाने के बजाय शांत तथ्य रखें ("I noticed…") और उनका पक्ष पूछें ("how are things looking?").',
    bodyLanguageCue: 'Relax shoulders, keep palms open, and keep your voice level.',
    chanakyaRule: 'Facts lower the shield; blame raises it.',
  },
  {
    id: 'pr-pause-power',
    title: 'Say Less Than Necessary — Hold the 2-Second Pause',
    category: 'Executive Composure',
    situation:
      'Someone challenges your idea sharply in a meeting and you need 2 seconds to think.',
    notThat: 'Um, well, actually we tried really hard and maybe we can change everything…',
    sayThis:
      '[2-second calm breath] That is a fair question. Two factors shaped this choice: reliability first, and speed second.',
    hindiBridge:
      '"Um/Uh" बोलने के बजाय 2 सेकंड की शांत साँस लें — ठहराव आत्मविश्वास दिखाता है।',
    bodyLanguageCue: 'Close your mouth gently during the breath and hold steady eye contact.',
    chanakyaRule: 'Control the tempo, control the room.',
  },
  {
    id: 'pr-warm-boundary',
    title: 'Warm Firmness: Say No Without Over-Apologizing',
    category: 'Assertive Boundaries',
    situation:
      'A colleague asks you at 6 PM to finish their slides tonight when you are already at capacity.',
    notThat: 'I am so sorry! I feel terrible, I wish I could, it is just that I have so much…',
    sayThis:
      'I appreciate you asking me. I am at full capacity today and cannot take this on, though I can share my template so you can finish quickly.',
    hindiBridge:
      'बार-बार "Sorry" कहने से सीमा कमज़ोर लगती है — सम्मान के साथ एक बार स्पष्ट "No" कहें।',
    bodyLanguageCue: 'Keep your chin level and stop speaking once the sentence ends.',
    chanakyaRule: 'Over-explaining invites negotiation. State your limit once and pause.',
  },
  {
    id: 'pr-calibrated-how',
    title: 'Label the Pressure, Then Ask "How"',
    category: 'Negotiation & Interviews',
    situation:
      'A manager says: "Our budget is tight this quarter, so we cannot adjust salary right now."',
    notThat: 'That is unfair — I work harder than everyone else here.',
    sayThis:
      'It sounds like budgets are tight this quarter. How can we align on a clear 90-day milestone so we can revisit this together?',
    hindiBridge:
      'पहले उनकी स्थिति स्वीकार करें ("It sounds like…"), फिर शांत "How" सवाल पूछें।',
    bodyLanguageCue: 'Keep your tone curious and drop your vocal pitch at the end.',
    chanakyaRule: 'A calm "How" turns resistance into collaboration.',
  },
];

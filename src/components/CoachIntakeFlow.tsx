import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import type {
  AgeRange,
  BiggestStruggle,
  LearnerProfile,
  Positioning,
  PrimaryGoal,
  UserRole,
} from '../types';
import { evaluateCoachIntake } from '../services/storageService';

interface CoachIntakeFlowProps {
  initialProfile: LearnerProfile | null;
  onComplete: (profile: LearnerProfile, openTeacherConsole?: boolean) => void;
  onCancel?: () => void;
}

const ROLE_OPTIONS: { value: UserRole; label: string; hi: string }[] = [
  { value: 'self', label: 'Self / Personal', hi: 'निजी अभ्यास' },
  { value: 'student', label: 'Student', hi: 'विद्यार्थी' },
  { value: 'teacher', label: 'Teacher', hi: 'शिक्षक / कक्षा प्रमुख' },
];

const AGE_OPTIONS: { value: AgeRange; label: string; hi: string }[] = [
  { value: '10-14', label: '10 – 14 years', hi: 'स्कूल शुरुआत' },
  { value: '15-22', label: '15 – 22 years', hi: 'कॉलेज / युवा' },
  { value: '23-35', label: '23 – 35 years', hi: 'करियर निर्माण' },
  { value: '36-50', label: '36 – 50 years', hi: 'अनुभवी / पेशेवर' },
  { value: '50+', label: '50+ years', hi: 'वरिष्ठ शिक्षार्थी' },
];

const POSITION_OPTIONS: { value: Positioning; label: string; hi: string }[] = [
  { value: 'student', label: 'Student', hi: 'विद्यार्थी (स्कूल / कॉलेज / परीक्षा)' },
  { value: 'working-adult', label: 'Working Adult', hi: 'नौकरी या व्यवसाय में कार्यरत' },
  { value: 'homemaker-everyday', label: 'Homemaker / Everyday', hi: 'रोज़मर्रा व परिवार के संवाद के लिए' },
  { value: 'returning-learner', label: 'Returning Learner', hi: 'लंबे समय बाद फिर शुरुआत कर रहे हैं' },
];

const GOAL_OPTIONS: { value: PrimaryGoal; label: string; hi: string }[] = [
  { value: 'speaking', label: 'Speaking fluently', hi: 'बिना अटके और सहजता से बोलना' },
  { value: 'writing-spelling', label: 'Writing & Spelling', hi: 'सही स्पेलिंग और साफ़ ईमेल / लेखन' },
  { value: 'listening', label: 'Listening & Understanding', hi: 'तेज़ अंग्रेज़ी को आसानी से समझना' },
  { value: 'confidence', label: 'Confidence & Presence', hi: 'मीटिंग, इंटरव्यू और लोगों के बीच आत्मविश्वास' },
];

const STRUGGLE_OPTIONS: { value: BiggestStruggle; label: string; hi: string }[] = [
  { value: 'spelling-errors', label: 'Spelling & grammar errors', hi: 'स्पेलिंग और व्याकरण की छोटी गलतियाँ' },
  { value: 'freezing-up', label: 'Freezing up mid-sentence', hi: 'बोलते समय दिमाग़ रुक जाना या अनुवाद करना' },
  { value: 'fast-speech', label: 'Understanding fast English', hi: 'सामने वाले की तेज़ अंग्रेज़ी छूट जाना' },
  { value: 'body-language', label: 'Body language & shyness', hi: 'झिझक, नज़र मिलाना और शांत उपस्थिति' },
];

const COMFORT_OPTIONS: { value: 1 | 2 | 3 | 4 | 5; label: string; hi: string }[] = [
  { value: 1, label: '1 — Just starting out', hi: 'बिल्कुल शुरुआत कर रहा हूँ' },
  { value: 2, label: '2 — Understand basics, hesitate to speak', hi: 'समझ आता है, बोलने में झिझक होती है' },
  { value: 3, label: '3 — Manage everyday English, want clarity', hi: 'काम चल जाता है, अब स्पष्टता चाहिए' },
  { value: 4, label: '4 — Comfortable, want fewer errors', hi: 'सहज हूँ, गलतियाँ और कम करनी हैं' },
  { value: 5, label: '5 — Strong, want executive polish', hi: 'अच्छी पकड़ है, नेतृत्व स्तर की धार चाहिए' },
];

export const CoachIntakeFlow: React.FC<CoachIntakeFlowProps> = ({
  initialProfile,
  onComplete,
  onCancel,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [role, setRole] = useState<UserRole>(initialProfile?.role ?? 'self');
  const [ageRange, setAgeRange] = useState<AgeRange>(
    initialProfile?.ageRange ?? '23-35'
  );
  const [positioning, setPositioning] = useState<Positioning>(
    initialProfile?.positioning ?? 'working-adult'
  );
  const [primaryGoal, setPrimaryGoal] = useState<PrimaryGoal>(
    initialProfile?.primaryGoal ?? 'speaking'
  );
  const [biggestStruggle, setBiggestStruggle] = useState<BiggestStruggle>(
    initialProfile?.biggestStruggle ?? 'freezing-up'
  );
  const [comfortRating, setComfortRating] = useState<1 | 2 | 3 | 4 | 5>(
    initialProfile?.comfortRating ?? 3
  );

  const handleFinish = (openTeacherConsole = false) => {
    const profile = evaluateCoachIntake({
      role,
      ageRange,
      positioning: role === 'student' ? 'student' : positioning,
      primaryGoal,
      biggestStruggle,
      comfortRating,
    });
    onComplete(profile, openTeacherConsole);
  };

  return (
    <div className="space-y-4">
      <section className="space-y-3 rounded-2xl border border-teal-500/30 bg-[#111827] p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-teal-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-teal-300">
            <Sparkles className="h-3.5 w-3.5" />
            Coach Evaluation • Step {step} of 5
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="text-xs font-medium text-slate-400 hover:text-slate-200"
            >
              Cancel
            </button>
          )}
        </div>

        {/* 5-step progress bar */}
        <div className="grid grid-cols-5 gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className={`h-1.5 rounded-full transition-all ${
                n <= step ? 'bg-teal-400' : 'bg-slate-800'
              }`}
            />
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-3 pt-1">
            <div className="space-y-2">
              <div>
                <h1 className="text-base font-bold text-white">
                  Who is using Orate today?
                </h1>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                  अपनी भूमिका चुनें — शिक्षक मोड में ऑफ़लाइन क्लास, क्विज़ और होम पैक उपलब्ध हैं।
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {ROLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setRole(opt.value);
                      if (opt.value === 'student') setPositioning('student');
                    }}
                    className={`flex min-h-[54px] flex-col items-center justify-center rounded-xl border px-2 py-2 text-center transition active:scale-[0.98] ${
                      role === opt.value
                        ? 'border-teal-400 bg-teal-500/15 text-teal-100'
                        : 'border-white/10 bg-slate-950/60 text-slate-200 hover:border-white/20'
                    }`}
                  >
                    <span className="text-xs font-bold leading-tight">
                      {opt.label}
                    </span>
                    <span className="mt-0.5 text-[10px] leading-snug text-slate-400">
                      {opt.hi}
                    </span>
                  </button>
                ))}
              </div>
              {role === 'teacher' && (
                <button
                  type="button"
                  onClick={() => handleFinish(true)}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-indigo-400/50 bg-indigo-500/20 px-3 text-xs font-bold text-indigo-100 active:scale-[0.98]"
                >
                  Open Local Teacher Console Now
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="space-y-2 border-t border-white/10 pt-2.5">
              <div>
                <h2 className="text-sm font-bold text-white">
                  Which age range fits you best?
                </h2>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                  आपकी उम्र के अनुसार अभ्यास की गति और उदाहरण तय होंगे।
                </p>
              </div>
              <div className="space-y-1.5">
                {AGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setAgeRange(opt.value)}
                    className={`flex min-h-[48px] w-full items-center justify-between rounded-xl border px-3.5 py-2 text-left transition active:scale-[0.98] ${
                      ageRange === opt.value
                        ? 'border-teal-400 bg-teal-500/15 text-teal-100'
                        : 'border-white/10 bg-slate-950/60 text-slate-200 hover:border-white/20'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold">{opt.label}</div>
                      <div className="text-[11px] leading-relaxed text-slate-400">
                        {opt.hi}
                      </div>
                    </div>
                    {ageRange === opt.value && (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-400" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-2.5 pt-1">
            <div>
              <h1 className="text-base font-bold text-white">
                What best describes your daily world?
              </h1>
              <p className="mt-0.5 text-xs text-slate-400">
                अभी आप किस भूमिका में हैं? इससे हमें सही परिस्थितियाँ चुनने में मदद मिलेगी।
              </p>
            </div>
            <div className="space-y-2">
              {POSITION_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setPositioning(opt.value)}
                  className={`flex min-h-[52px] w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition active:scale-[0.98] ${
                    positioning === opt.value
                      ? 'border-teal-400 bg-teal-500/15 text-teal-100'
                      : 'border-white/10 bg-slate-950/60 text-slate-200'
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold">{opt.label}</div>
                    <div className="text-[11px] text-slate-400">{opt.hi}</div>
                  </div>
                  {positioning === opt.value && (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-400" />
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-2.5 pt-1">
            <div>
              <h1 className="text-base font-bold text-white">
                What is your primary goal right now?
              </h1>
              <p className="mt-0.5 text-xs text-slate-400">
                सबसे पहले आप किस कौशल में स्पष्ट सुधार देखना चाहते हैं?
              </p>
            </div>
            <div className="space-y-2">
              {GOAL_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setPrimaryGoal(opt.value)}
                  className={`flex min-h-[52px] w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition active:scale-[0.98] ${
                    primaryGoal === opt.value
                      ? 'border-teal-400 bg-teal-500/15 text-teal-100'
                      : 'border-white/10 bg-slate-950/60 text-slate-200'
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold">{opt.label}</div>
                    <div className="text-[11px] text-slate-400">{opt.hi}</div>
                  </div>
                  {primaryGoal === opt.value && (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-400" />
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-2.5 pt-1">
            <div>
              <h1 className="text-base font-bold text-white">
                What feels like your biggest struggle?
              </h1>
              <p className="mt-0.5 text-xs text-slate-400">
                बिना झिझक चुनें — आपका पहला कोच सेशन ठीक इसी पर केंद्रित होगा।
              </p>
            </div>
            <div className="space-y-2">
              {STRUGGLE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setBiggestStruggle(opt.value)}
                  className={`flex min-h-[52px] w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition active:scale-[0.98] ${
                    biggestStruggle === opt.value
                      ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                      : 'border-white/10 bg-slate-950/60 text-slate-200'
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold">{opt.label}</div>
                    <div className="text-[11px] text-slate-400">{opt.hi}</div>
                  </div>
                  {biggestStruggle === opt.value && (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-amber-400" />
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-2.5 pt-1">
            <div>
              <h1 className="text-base font-bold text-white">
                How comfortable do you feel in English today?
              </h1>
              <p className="mt-0.5 text-xs text-slate-400">
                आज आप अंग्रेज़ी में कितना सहज महसूस करते हैं? (1 से 5)
              </p>
            </div>
            <div className="space-y-2">
              {COMFORT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setComfortRating(opt.value)}
                  className={`flex min-h-[50px] w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition active:scale-[0.98] ${
                    comfortRating === opt.value
                      ? 'border-teal-400 bg-teal-500/15 text-teal-100'
                      : 'border-white/10 bg-slate-950/60 text-slate-200'
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold">{opt.label}</div>
                    <div className="text-[11px] text-slate-400">{opt.hi}</div>
                  </div>
                  {comfortRating === opt.value && (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-400" />
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Navigation Footer */}
        <div className="flex items-center gap-2 pt-2">
          {step > 1 && (
            <button
              type="button"
              onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4 | 5)}
              className="inline-flex min-h-[48px] items-center justify-center gap-1 rounded-xl border border-white/10 bg-slate-950/60 px-4 text-sm font-semibold text-slate-300 active:scale-[0.98]"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
          )}
          {step < 5 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3 | 4 | 5)}
              className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-teal-500 px-4 text-sm font-bold text-slate-950 active:scale-[0.98]"
            >
              Continue
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleFinish(false)}
              className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-teal-500 px-4 text-sm font-bold text-slate-950 active:scale-[0.98]"
            >
              Build My Coach Plan
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </section>
    </div>
  );
};

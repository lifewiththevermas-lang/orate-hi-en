import type { GrammarFixIssue, LocalGrammarResult } from '../types';

interface HarperLinterLike {
  lint: (
    text: string,
    options?: { language?: 'plaintext' | 'markdown' }
  ) => Promise<
    {
      span: () => { start: number; end: number };
      lint_kind: () => string;
      message: () => string;
      suggestions: () => { get_replacement_text: () => string }[];
    }[]
  >;
}

let harperPromise: Promise<HarperLinterLike | null> | null = null;

async function getHarperLinter(): Promise<HarperLinterLike | null> {
  if (!harperPromise) {
    harperPromise = (async () => {
      try {
        const [{ LocalLinter, Dialect }, { slimBinaryInlined }] =
          await Promise.all([
            import('harper.js'),
            import('harper.js/slimBinaryInlined'),
          ]);
        const linter = new LocalLinter({
          binary: slimBinaryInlined,
          dialect: Dialect.Indian,
        });
        await linter.setup();
        await linter.importWords([
          'Orate',
          'Chanakya',
          'Priya',
          'Rohan',
          'Suman',
          'Sandeep',
          'Aarav',
          'Ananya',
          'Vikram',
          'Neha',
          'Rahul',
          'Pooja',
        ]);
        return linter as unknown as HarperLinterLike;
      } catch {
        return null;
      }
    })();
  }
  return harperPromise;
}

function mapHarperKindToHindi(kind: string): string {
  const k = kind.toLowerCase();
  if (k.includes('spell') || k.includes('typo')) {
    return 'हिंदी संकेत: स्पेलिंग पैटर्न ध्यान से देखें और शब्द को छोटे हिस्सों में बाँटकर याद रखें।';
  }
  if (k.includes('grammar') || k.includes('agreement')) {
    return 'हिंदी संकेत: वाक्य में क्रिया (verb) और कर्ता/काल (tense) का सही मिलान करें।';
  }
  if (k.includes('capital')) {
    return 'हिंदी संकेत: वाक्य या नाम का पहला अक्षर बड़ा (Capital) लिखें।';
  }
  return 'हिंदी संकेत: वाक्य को अधिक स्पष्ट और स्वाभाविक बनाने के लिए यह सुधार अपनाएँ।';
}

const HINDI_BRIDGE_RULES: {
  regex: RegExp;
  replace: (m: string) => string;
  tag: string;
  bridgeEn: string;
  bridgeHi: string;
}[] = [
  {
    regex: /\bdid not went\b/gi,
    replace: () => 'did not go',
    tag: 'Tense',
    bridgeEn: 'After "did not", always use the base verb ("go", not "went").',
    bridgeHi: '"did not" के बाद हमेशा क्रिया का पहला रूप ("go") आता है।',
  },
  {
    regex: /\b(he|she|it)\s+go\b/gi,
    replace: (m) => `${m.split(/\s+/)[0]} goes`,
    tag: 'Subject-Verb Agreement',
    bridgeEn: 'With singular "he / she / it", add "-s / -es".',
    bridgeHi: '"he / she / it" के साथ क्रिया में "-s / -es" जोड़ें।',
  },
  {
    regex: /\bI am having\s+(a|an|one|two|no)\b/gi,
    replace: (m) => m.replace(/I am having/i, 'I have'),
    tag: 'Tense',
    bridgeEn: 'For possession, use simple "I have" instead of "I am having".',
    bridgeHi: 'स्वामित्व बताने के लिए "I have" लिखें, "I am having" नहीं।',
  },
  {
    regex: /\brevert back\b/gi,
    replace: () => 'reply',
    tag: 'Clarity',
    bridgeEn: '"Revert" already means "back" — use crisp "reply".',
    bridgeHi: '"revert back" दोहराव है — सीधा "reply" लिखें।',
  },
  {
    regex: /\ba\s+(important|apple|email|update|office|hour|idea|issue)\b/gi,
    replace: (m) => m.replace(/^a\b/i, 'an'),
    tag: 'Article a/an',
    bridgeEn: 'Use "an" before vowel sounds.',
    bridgeHi: 'स्वर ध्वनि से पहले "an" लगाएँ।',
  },
  {
    regex: /\b(becuase|becouse|becoz)\b/gi,
    replace: () => 'because',
    tag: 'Spelling Pattern',
    bridgeEn: 'Chunk "because" as be + cause.',
    bridgeHi: '"because" को be + cause के रूप में याद रखें।',
  },
  {
    regex: /\b(recieve|recive)\b/gi,
    replace: () => 'receive',
    tag: 'Spelling Pattern',
    bridgeEn: 'After "c", write "ei": re-cei-ve.',
    bridgeHi: '"c" के बाद हमेशा "ei" आता है: re-cei-ve।',
  },
];

export async function analyzeWritingOffline(
  text: string
): Promise<LocalGrammarResult> {
  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;

  if (!trimmed) {
    return {
      engine: 'local-fallback',
      wordCount: 0,
      totalIssues: 0,
      errorsPer100Words: 0,
      priorityFixes: [],
    };
  }

  const found: GrammarFixIssue[] = [];
  let engine: 'harper' | 'local-fallback' = 'local-fallback';

  const linter = await getHarperLinter();
  if (linter) {
    try {
      engine = 'harper';
      const lints = await linter.lint(trimmed, { language: 'plaintext' });
      lints.forEach((lint, idx) => {
        const span = lint.span();
        const original = trimmed.slice(span.start, span.end);
        const suggestion =
          lint.suggestions()[0]?.get_replacement_text()?.trim() || original;
        if (!original || suggestion === original) return;
        const msg = lint.message() || 'Refine wording or spelling.';
        const kind = lint.lint_kind() || 'Clarity';
        found.push({
          id: `hp-${idx}-${span.start}`,
          original,
          suggestion,
          tag: kind,
          bridgeEn: msg,
          bridgeHi: mapHarperKindToHindi(kind),
          start: span.start,
          end: span.end,
        });
      });
    } catch {
      engine = 'local-fallback';
    }
  }

  for (const rule of HINDI_BRIDGE_RULES) {
    rule.regex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = rule.regex.exec(trimmed)) !== null) {
      const start = m.index;
      const end = start + m[0].length;
      const overlaps = found.some(
        (f) => Math.max(f.start, start) < Math.min(f.end, end)
      );
      if (!overlaps) {
        found.push({
          id: `br-${start}-${end}`,
          original: m[0],
          suggestion: rule.replace(m[0]),
          tag: rule.tag,
          bridgeEn: rule.bridgeEn,
          bridgeHi: rule.bridgeHi,
          start,
          end,
        });
      }
    }
  }

  found.sort((a, b) => a.start - b.start);
  const errorsPer100Words =
    wordCount > 0 ? Number(((found.length / wordCount) * 100).toFixed(1)) : 0;

  return {
    engine,
    wordCount,
    totalIssues: found.length,
    errorsPer100Words,
    priorityFixes: found.slice(0, 2),
  };
}

export function compareCccInput(
  target: string,
  attempt: string
): { exactMatch: boolean } {
  const clean = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
  return {
    exactMatch: clean(target) === clean(attempt) && clean(target).length > 0,
  };
}

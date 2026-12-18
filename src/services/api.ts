import AsyncStorage from '@react-native-async-storage/async-storage';
import { MODEL, WORKER_URL } from '../constants/theme';
import { SETTINGS_KEY } from '../components/SettingsModal';
import { ThoughtCategory } from '../types';
import { parseGermanDateTime } from '../utils/dateParser';

export interface ParsedPlanItem {
  title: string;
  detail?: string;
}

export interface ParsedEvent {
  title: string;
  dateISO: string;
  location?: string;
  reminderMinutesBefore?: number;
}

export interface AIResponse {
  text: string;
  tip: string;
  title?: string;
  category?: ThoughtCategory;
  planItems: ParsedPlanItem[];
  events: ParsedEvent[];
}

const TONE_PROMPTS: Record<string, string> = {
  motivierend: 'Du bist ein motivierender, praxisnaher Produktivitäts- und Gedankenassistent.',
  sachlich: 'Du bist ein sachlicher, strukturierter Assistent für Pläne und Reflexion.',
  kurz: 'Du bist prägnant. Antworte kurz, konkret und sofort umsetzbar.',
  philosophisch: 'Du bist tiefgründig, lieferst aber trotzdem konkrete, umsetzbare Schritte.',
};

function extractJson(raw: string): any | null {
  const cleaned = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

function normalizeCategory(value: unknown): ThoughtCategory {
  const allowed: ThoughtCategory[] = [
    'plan',
    'event',
    'list',
    'reflection',
    'food',
    'fitness',
    'other',
  ];
  if (typeof value === 'string' && allowed.includes(value as ThoughtCategory)) {
    return value as ThoughtCategory;
  }
  return 'other';
}

function normalizeEventDate(rawDate: unknown): string | null {
  if (typeof rawDate !== 'string' || !rawDate.trim()) return null;
  const trimmed = rawDate.trim();

  const direct = new Date(trimmed);
  if (!Number.isNaN(direct.getTime()) && /\d{4}/.test(trimmed)) {
    // Falls kein TZ und Jahr vorhanden, direkt übernehmen
    return direct.toISOString();
  }

  const parsed = parseGermanDateTime(trimmed);
  if (parsed) return parsed.toISOString();

  if (!Number.isNaN(direct.getTime())) return direct.toISOString();
  return null;
}

export async function askAI(text: string): Promise<AIResponse> {
  let tone = 'motivierend';
  try {
    const rawSettings = await AsyncStorage.getItem(SETTINGS_KEY);
    if (rawSettings) {
      const parsed = JSON.parse(rawSettings);
      if (parsed?.tone && TONE_PROMPTS[parsed.tone]) tone = parsed.tone;
    }
  } catch {}

  const now = new Date();
  const systemPrompt = `
${TONE_PROMPTS[tone]}
Aktuelles Datum & Uhrzeit (ISO): ${now.toISOString()}
Lokalzeit lesbar: ${now.toString()}

Analysiere den Nutzergedanken. Antworte AUSSCHLIESSLICH als gültiges JSON-Objekt ohne Markdown:
{
  "title": "Kurzer prägnanter Titel (max. 6 Wörter)",
  "category": "plan" | "event" | "list" | "reflection" | "food" | "fitness" | "other",
  "perspektive": "Kurze, hilfreiche Einordnung (2-3 Sätze)",
  "tipp": "Ein konkreter, umsetzbarer Tipp",
  "planItems": [
    { "title": "Konkreter Schritt / Listenpunkt / Mahlzeit / Übung", "detail": "Details (z. B. kcal, Dauer, Menge)" }
  ],
  "events": [
    { "title": "Terminname", "dateISO": "YYYY-MM-DDTHH:mm:ss", "location": "optional", "reminderMinutesBefore": 30 }
  ]
}

Regeln:
- Wenn der Nutzer nach einer Liste, einem Plan, Meal-Prep, Workout, Einkauf oder Rezept fragt: fülle "planItems" mit 3 bis 8 konkreten, abhakbaren Punkten.
- Wenn ein Termin, Tag oder eine Uhrzeit genannt wird: trage ihn in "events" mit korrektem Datum relativ zu ${now.toISOString()} ein.
- Wenn kein Termin genannt wird: "events": [].
- Keine Markdown-Sternchen (**).
`.trim();

  const response = await fetch(WORKER_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MODEL,
      temperature: 0.4,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: text },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`API-Fehler: ${response.status} ${response.statusText}`);
  }

  const data = await response.json().catch(() => ({}));
  const rawContent: string =
    data?.choices?.[0]?.message?.content ??
    data?.content ??
    data?.text ??
    data?.response ??
    '';

  const parsed = extractJson(rawContent);

  if (parsed) {
    const planItems: ParsedPlanItem[] = Array.isArray(parsed.planItems)
      ? parsed.planItems
          .filter((i: any) => i && typeof i.title === 'string' && i.title.trim())
          .map((i: any) => ({
            title: i.title.trim(),
            detail: typeof i.detail === 'string' && i.detail.trim() ? i.detail.trim() : undefined,
          }))
      : [];

    const events: ParsedEvent[] = Array.isArray(parsed.events)
      ? parsed.events
          .filter((e: any) => e && typeof e.title === 'string')
          .map((e: any) => {
            const dateISO = normalizeEventDate(e.dateISO ?? e.date);
            if (!dateISO) return null;
            return {
              title: e.title.trim(),
              dateISO,
              location:
                typeof e.location === 'string' && e.location.trim()
                  ? e.location.trim()
                  : undefined,
              reminderMinutesBefore:
                typeof e.reminderMinutesBefore === 'number'
                  ? e.reminderMinutesBefore
                  : 30,
            };
          })
          .filter(Boolean) as ParsedEvent[]
      : [];

    return {
      title: typeof parsed.title === 'string' ? parsed.title.trim() : undefined,
      category: normalizeCategory(parsed.category),
      text: String(parsed.perspektive ?? parsed.text ?? '').trim() || '(Keine Perspektive)',
      tip: String(parsed.tipp ?? parsed.tip ?? '').trim(),
      planItems,
      events,
    };
  }

  const cleaned = rawContent.replace(/\*\*/g, '').replace(/\*/g, '').trim();
  const tipMatch = cleaned.match(/Tipp\s*:\s*([\s\S]+)/i);
  return {
    text: tipMatch ? cleaned.slice(0, tipMatch.index).trim() : cleaned,
    tip: tipMatch ? tipMatch[1].trim() : '',
    planItems: [],
    events: [],
  };
}
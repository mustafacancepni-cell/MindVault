import { MODEL, WORKER_URL } from '../constants/theme';

export interface AIResponse {
  text: string;
  tip: string;
}

type AnyRecord = Record<string, unknown>;

function pickString(...values: unknown[]): string | undefined {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value;
  }
  return undefined;
}

/**
 * Sendet einen Gedanken an den Cloudflare Worker und gibt KI-Text + Tipp zurück.
 * Der Worker hält den API-Key (Modell llama-3.3-70b-versatile).
 */
export async function askAI(text: string): Promise<AIResponse> {
  const response = await fetch(WORKER_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        {
          role: 'system',
          content:
            'Du bist ein einfühlsamer Gedankenassistent. Antworte mit zwei Abschnitten: Erst einen kurzen Perspektivtext zum Gedanken (Überschrift: "Perspektive:"), dann eine kurze, praxisnahe Anregung (Überschrift: "Tipp:"). Halte dich kurz und unterstützend.',
        },
        { role: 'user', content: text },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`API-Fehler: ${response.status} ${response.statusText}`);
  }

  const data = (await response.json().catch(() => ({}))) as AnyRecord;
  const choices = data.choices as AnyRecord[] | undefined;
  const first = choices?.[0] as AnyRecord | undefined;
  const message = first?.message as AnyRecord | undefined;

  const content = pickString(
    message?.content,
    data.content,
    data.text,
    data.response,
    data.result,
    data.message
  ) ?? '';

  // Tipp aus der Antwort extrahieren, falls vorhanden
  let tip = '';
  const tipMatch = String(content).match(/Tipp[::]?\s*([\s\S]+)/i);
  if (tipMatch) tip = tipMatch[1].trim();

  const aiText = content.trim() || '(Keine Antwort vom Model)';
  return { text: aiText, tip };
}

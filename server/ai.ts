import { GoogleGenAI } from '@google/genai';
import type { LanguageCode } from '../shared/types.ts';
import { computeOfficeStatus, getDb } from './store.ts';

function getValidApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY' || key.length < 10) {
    return null;
  }
  return key;
}

export function getAiConfigStatus(): { configured: boolean; model: string } {
  return {
    configured: Boolean(getValidApiKey()),
    model: 'gemini-4-hydrogen',
  };
}

function getClient(): GoogleGenAI | null {
  const apiKey = getValidApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildRegistrarSystemPrompt(language: LanguageCode): string {
  const db = getDb();
  const officeStatus = computeOfficeStatus(db);
  const employeesSummary = db.employees
    .filter((e) => e.publicVisible)
    .map((e) => `- ${e.name} (${e.position}, ${e.department}, ${e.windowNumber}): ${e.status} | Hours: ${e.hours}`)
    .join('\n');
  const scheduleSummary = db.schedule
    .map((s) => `- ${s.title}: ${s.days} ${s.timeRange} [${s.status}] — ${s.notes}`)
    .join('\n');
  const docsSummary = db.documentGuides
    .map((d) => `- ${d.name} (${d.department}, ${d.processingTime}, ${d.fee}): Requires ${d.requirements.join('; ')}`)
    .join('\n');
  const announcementsSummary = db.announcements
    .slice(0, 5)
    .map((a) => `- [${a.tag}] ${a.title}: ${a.content}`)
    .join('\n');

  const langDirective =
    language === 'fil'
      ? 'Respond primarily in natural, friendly Filipino (Tagalog-English conversational style suitable for university students), unless the user explicitly writes in English.'
      : 'Respond in clear, friendly, concise English (or Filipino if the user asks in Filipino).';

  return `You are Queuely, the friendly, energetic, and accurate University Registrar Assistant Mascot.
${langDirective}
Keep responses concise (2-5 sentences unless listing document steps) so they sound great when read aloud via Text-to-Speech. Avoid markdown clutter like asterisks or code blocks.

LIVE REGISTRAR DATA:
Current Office Status: ${officeStatus.status} (${officeStatus.reason}; ${officeStatus.nextTransition})

Office Schedule:
${scheduleSummary}

Registrar Staff Directory:
${employeesSummary}

Document Request Guides:
${docsSummary}

Latest Announcements:
${announcementsSummary}

If a student asks for personal account changes or official sealed records, guide them clearly to the Document Guide or the appropriate registrar window.`;
}

function buildDemoModeReply(message: string, language: LanguageCode): string {
  const db = getDb();
  const office = computeOfficeStatus(db);
  const text = message.toLowerCase();
  const isFil =
    language === 'fil' ||
    /\b(ano|saan|paano|kailan|sino|bukas|opisina|dokument|magkano)\b/i.test(text);

  if (text.includes('hour') || text.includes('open') || text.includes('schedule') || text.includes('today') || text.includes('bukas') || text.includes('oras')) {
    if (isFil) {
      return `Ang status ng Registrar Office ngayon ay ${office.status} (${office.reason}). Bukas ito Lunes hanggang Biyernes, 8:00 AM - 12:00 PM at 1:00 PM - 5:00 PM, na may lunch break mula 12:00 PM - 1:00 PM.`;
    }
    return `Right now the Registrar Office status is ${office.status} (${office.reason}). Regular hours are Monday to Friday, 8:00 AM to 12:00 PM and 1:00 PM to 5:00 PM, with a midday lunch break from 12:00 PM to 1:00 PM.`;
  }

  if (text.includes('transcript') || text.includes('tor') || text.includes('document') || text.includes('certificate') || text.includes('good moral') || text.includes('cog') || text.includes('coe')) {
    if (isFil) {
      return 'Para sa Transcript of Records (TOR) o Certificates, mag-submit ng request sa Document Guide tab at maghanda ng valid Student ID, accomplished clearance form, at official receipt. Ang Records Division ay nasa Window 1 at Window 4.';
    }
    return 'To request a Transcript of Records (TOR), COE, COG, or Good Moral Certificate, open the Document Guide tab in Queuely to submit an online request. Bring your valid Student ID, clearance form, and official receipt to Window 1 or Window 2 when claiming.';
  }

  if (text.includes('enroll') || text.includes('subject') || text.includes('add') || text.includes('drop')) {
    if (isFil) {
      return 'Para sa enrollment concerns o adding/dropping ng subjects, dalhin ang iyong Student ID, Registration Form, at signed adviser endorsement sa Window 2 o Window 5.';
    }
    return 'For enrollment concerns, bring your University Student ID, accomplished Registration Form, previous grade slip, and adviser endorsement slip to Enrollment Officers at Window 2 or Window 5.';
  }

  if (text.includes('who') || text.includes('employee') || text.includes('staff') || text.includes('available') || text.includes('sino')) {
    const avail = db.employees.filter((e) => e.publicVisible && e.status === 'Available');
    const names = avail.map((e) => `${e.name} (${e.windowNumber})`).join(', ');
    if (isFil) {
      return avail.length > 0
        ? `Sa ngayon, available sina: ${names}.`
        : 'Sa kasalukuyan ay busy o naka-break ang mga registrar staff.';
    }
    return avail.length > 0
      ? `Currently available registrar staff include ${names}. You can view full window assignments in the Employee Directory.`
      : 'All listed registrar officers are currently busy or on break. Please check back shortly or leave a document request.';
  }

  if (text.includes('where') || text.includes('submit') || text.includes('saan') || text.includes('window')) {
    return isFil
      ? 'Maaari mong ipasa ang iyong mga dokumento sa Ground Floor, Administration Building: Window 1 at 4 para sa Records, Window 2 at 5 para sa Enrollment, at Window 3 para sa Evaluation.'
      : 'You can submit physical documents on the Ground Floor of the Administration Building: Window 1 & 4 for Records, Window 2 & 5 for Enrollment, and Window 3 for Academic Evaluation.';
  }

  if (isFil) {
    return `Kumusta! Ako si Queuely (Demo Mode). Maaari mong itanong ang tungkol sa oras ng Registrar (${office.status} ngayon), available na staff, enrollment requirements, o pagkuha ng Transcript of Records.`;
  }
  return `Hi there! I am Queuely running in Demo Mode. The Registrar Office is currently ${office.status}. Ask me about office hours, available staff, enrollment requirements, or how to request a Transcript of Records!`;
}

export async function generateAssistantReply(params: {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  language: LanguageCode;
}): Promise<{ reply: string; demoMode: boolean; model: string; errorNote?: string }> {
  const ai = getClient();
  if (!ai) {
    return {
      reply: buildDemoModeReply(params.message, params.language),
      demoMode: true,
      model: 'demo-assistant',
      errorNote: 'No GEMINI_API_KEY configured on server; running in Demo Mode.',
    };
  }

  try {
    const systemInstruction = buildRegistrarSystemPrompt(params.language);
    const chatHistory = params.history.slice(-8).map((item) => ({
      role: item.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: item.text }],
    }));

    const chat = ai.chats.create({
      model: 'gemini-4-hydrogen',
      history: chatHistory,
      config: {
        systemInstruction,
      },
    });

    const response = await chat.sendMessage({ message: params.message });
    const text = response.text?.trim();
    if (!text) {
      throw new Error('Empty response from Gemini model');
    }

    return {
      reply: text,
      demoMode: false,
      model: 'gemini-4-hydrogen',
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'AI service temporarily unavailable';
    return {
      reply: buildDemoModeReply(params.message, params.language),
      demoMode: true,
      model: 'demo-fallback',
      errorNote: `Live Gemini call fell back to Demo Mode (${errMsg}).`,
    };
  }
}

export async function synthesizeSpeechAudio(params: {
  text: string;
  language: LanguageCode;
}): Promise<{ audioBase64?: string; mimeType?: string; demoMode: boolean }> {
  const ai = getClient();
  if (!ai) {
    return { demoMode: true };
  }

  try {
    const style =
      params.language === 'fil'
        ? 'Warm, cheerful, clear university registrar buddy speaking naturally in Filipino/English'
        : 'Warm, cheerful, articulate university registrar assistant';

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: params.text.slice(0, 800),
              speechMetadata: { style },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      return { demoMode: true };
    }

    return {
      audioBase64: base64Audio,
      mimeType: 'audio/wav',
      demoMode: false,
    };
  } catch {
    return { demoMode: true };
  }
}

export async function transcribeAudioClip(params: {
  base64Audio: string;
  mimeType: string;
  language: LanguageCode;
}): Promise<{ text: string; demoMode: boolean; error?: string }> {
  const ai = getClient();
  if (!ai) {
    return {
      text: '',
      demoMode: true,
      error: 'Voice transcription API requires GEMINI_API_KEY; use your browser microphone or text input in Demo Mode.',
    };
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: params.mimeType || 'audio/webm',
              data: params.base64Audio,
            },
          },
          {
            text:
              params.language === 'fil'
                ? 'Transcribe this student question accurately (English or Filipino).'
                : 'Transcribe this student question accurately.',
          },
        ],
      },
    });
    return {
      text: (response.text || '').trim(),
      demoMode: false,
    };
  } catch (err) {
    return {
      text: '',
      demoMode: true,
      error: err instanceof Error ? err.message : 'Transcription failed',
    };
  }
}

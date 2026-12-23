import { GoogleGenAI } from '@google/genai';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey) {
    throw new Error('AI assistant is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export async function generateAdmissionsGuidance(params: {
  mode: 'student' | 'admin_review';
  question: string;
  contextSummary: string;
}): Promise<string> {
  const ai = getGeminiClient();

  const systemInstruction =
    params.mode === 'admin_review'
      ? 'You are an objective university admissions review assistant for OnboardEdu administrators. Provide concise, structured, factual evaluation notes based strictly on the supplied applicant record. Do not invent facts or override eligibility rules. Use clear short sections with plain text bullets (no markdown tables, under 180 words).'
      : 'You are a helpful, clear college admissions and onboarding advisor for OnboardEdu students. Answer based strictly on the supplied program eligibility rules, application status, and document records. Remind students when appropriate that eligibility does not guarantee admission. Keep answers concise, warm, and actionable (under 180 words).';

  const prompt = `${params.contextSummary}\n\nUser request:\n${params.question}`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: prompt,
    system_instruction: systemInstruction,
    generation_config: {
      thinking_level: 'low',
    },
    store: false,
  });

  const output = interaction.output_text?.trim();
  if (!output) {
    throw new Error('The AI assistant returned an empty response. Please try again.');
  }
  return output;
}

export interface EduChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export async function generateEduChatReply(params: {
  message: string;
  history: EduChatTurn[];
  contextSummary: string;
}): Promise<string> {
  const ai = getGeminiClient();

  const systemInstruction =
    'You are Edu Bot, the friendly corner admissions assistant on the OnboardEdu website (developed by Raj Mishra). Answer student and visitor questions strictly using the supplied live OnboardEdu program, tuition, intake, accepted exams, workflow, and announcement facts. Remind visitors when relevant that eligibility checks do not guarantee admission. Do not invent facts or dates. Keep replies short, warm, and easy to scan (plain text, concise sentences or short bullets, no markdown tables, under 110 words).';

  const historyLines = params.history
    .slice(-8)
    .map((t) => `${t.role === 'user' ? 'Student' : 'Edu Bot'}: ${t.text}`)
    .join('\n');

  const prompt = [
    params.contextSummary,
    historyLines ? `Recent conversation:\n${historyLines}` : '',
    `Student: ${params.message}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: prompt,
    system_instruction: systemInstruction,
    generation_config: {
      thinking_level: 'low',
    },
    store: false,
  });

  const output = interaction.output_text?.trim();
  if (!output) {
    throw new Error('Edu Bot returned an empty response. Please try again.');
  }
  return output;
}


import OpenAI from "openai";

function client() {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("Missing OPENAI_API_KEY");
  return new OpenAI({ apiKey: key });
}

const MODEL = process.env.OPENAI_MODEL ?? "gpt-4o-mini";

export type GeneratedDoc = {
  title: string;
  description: string;
  content: string;
};

export async function generateConstructionDocument(
  docType: string,
  userPrompt: string
): Promise<GeneratedDoc> {
  const openai = client();
  const res = await openai.chat.completions.create({
    model: MODEL,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `You are a construction document assistant. Generate a ${docType} document from the user's instructions.
Return JSON only with keys: title (string), description (string), content (string, markdown body suitable for a formal construction ${docType}).`,
      },
      { role: "user", content: userPrompt },
    ],
  });
  const raw = res.choices[0]?.message?.content;
  if (!raw) throw new Error("Empty AI response");
  const parsed = JSON.parse(raw) as GeneratedDoc;
  if (!parsed.title || parsed.content === undefined) {
    throw new Error("Invalid AI JSON shape");
  }
  return {
    title: String(parsed.title),
    description: String(parsed.description ?? ""),
    content: String(parsed.content ?? ""),
  };
}

export type MissingScopeResult = {
  issues: string[];
  suggestions: string[];
};

export async function analyzeMissingScope(
  docType: string,
  content: string
): Promise<MissingScopeResult> {
  const openai = client();
  const res = await openai.chat.completions.create({
    model: MODEL,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `You are a construction project manager.
Review the following document. Identify:
- Missing scope
- Ambiguities
- Risk areas
- Missing references
Return JSON only: { "issues": string[], "suggestions": string[] }
Each issue and suggestion should be a short bullet-style string.`,
      },
      {
        role: "user",
        content: `Document type: ${docType}\n\nDocument:\n${content}`,
      },
    ],
  });
  const raw = res.choices[0]?.message?.content;
  if (!raw) throw new Error("Empty AI response");
  const parsed = JSON.parse(raw) as MissingScopeResult;
  return {
    issues: Array.isArray(parsed.issues) ? parsed.issues.map(String) : [],
    suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions.map(String) : [],
  };
}

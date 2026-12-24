import fs from 'fs';
import path from 'path';
import { searchAndEvaluateSchemes, buildMarkdownSummary } from '../lib/schemesStore.js';

function getGeminiConfig() {
  let geminiApiKey = process.env.GEMINI_API_KEY || '';
  let llmModel = process.env.LLM_MODEL || '';

  if (!geminiApiKey || !llmModel) {
    try {
      const envPath = path.join(process.cwd(), '.env');
      if (fs.existsSync(envPath)) {
        const envContent = fs.readFileSync(envPath, 'utf8');
        if (!geminiApiKey) {
          const m = envContent.match(/GEMINI_API_KEY\s*=\s*["']?([^"'\r\n]+)/);
          if (m && m[1]) geminiApiKey = m[1].trim();
        }
        if (!llmModel) {
          const m = envContent.match(/LLM_MODEL\s*=\s*["']?([^"'\r\n]+)/);
          if (m && m[1]) llmModel = m[1].trim();
        }
      }
    } catch {}
  }

  if (!llmModel || llmModel.includes('gemini-3.6')) {
    llmModel = 'gemini-2.5-flash';
  }
  return { geminiApiKey, llmModel };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ detail: 'Method not allowed', error: 'Method not allowed' });
  }

  const { query } = req.body || {};
  if (!query || !String(query).trim()) {
    return res.status(400).json({ detail: 'query is required', error: 'query is required' });
  }

  try {
    const result = searchAndEvaluateSchemes(String(query));
    const { geminiApiKey, llmModel } = getGeminiConfig();

    let aiText = '';
    if (geminiApiKey) {
      try {
        const context = result.eligible
          .slice(0, 5)
          .map(
            (s, i) =>
              `[${i + 1}] ${s.scheme_name} (${s.schemeCategory}, ${s.level})\nBenefits: ${s.benefits}\nEligibility: ${s.eligibility}\nPortal: ${s.official_website}`
          )
          .join('\n\n');

        const systemPrompt = `You are Yojana Sarthi, a dedicated AI assistant for government welfare schemes in Maharashtra.
Only answer questions related to government welfare schemes, eligibility rules, benefits, application steps, and required documents.
Respond in clean, helpful markdown matching the citizen's language (English, Hindi, or Marathi).`;

        const geminiResp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(llmModel)}:generateContent?key=${encodeURIComponent(geminiApiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: `Relevant Schemes:\n${context}\n\nUser Question: ${query}` }] }],
              systemInstruction: { parts: [{ text: systemPrompt }] },
            }),
          }
        );

        if (geminiResp.ok) {
          const data = await geminiResp.json();
          aiText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        }
      } catch (geminiErr) {
        console.warn('Gemini call failed, using indexed fallback response:', geminiErr.message);
      }
    }

    const fallbackNote = aiText
      ? null
      : 'Matched directly against the verified Maharashtra & Central schemes index (826 schemes).';

    return res.status(200).json({
      ...result,
      response: aiText || buildMarkdownSummary(result.eligible, fallbackNote),
    });
  } catch (error) {
    console.error('Chat Error:', error);
    return res.status(500).json({ detail: error.message || 'Chat lookup failed', error: error.message });
  }
}

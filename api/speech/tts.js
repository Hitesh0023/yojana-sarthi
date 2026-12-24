const LANG_MAP = {
  english: 'en',
  hindi: 'hi',
  marathi: 'mr',
  en: 'en',
  hi: 'hi',
  mr: 'mr',
};

function sanitizeForTts(raw) {
  const plain = String(raw || '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`>#]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (plain.length <= 190) return plain;
  const cut = plain.slice(0, 190);
  const lastSpace = cut.lastIndexOf(' ');
  return lastSpace > 100 ? cut.slice(0, lastSpace) : cut;
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const rawText = req.method === 'POST' ? req.body?.text : req.query?.text;
  const rawLang = req.method === 'POST' ? req.body?.lang : req.query?.lang;

  if (!rawText) {
    return res.status(400).json({ detail: 'text parameter is required', error: 'text parameter is required' });
  }

  const language = LANG_MAP[String(rawLang || 'en').toLowerCase()] || 'en';
  const cleanSpeechText = sanitizeForTts(rawText);
  const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${encodeURIComponent(language)}&client=tw-ob&q=${encodeURIComponent(cleanSpeechText)}`;

  try {
    const response = await fetch(ttsUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      },
    });

    if (!response.ok) {
      throw new Error(`Google TTS returned status: ${response.status}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', buffer.length);
    return res.status(200).send(buffer);
  } catch (error) {
    console.error('TTS Serverless Error:', error);
    return res.status(500).json({ detail: 'Failed to generate text-to-speech audio.', error: 'Failed to generate text-to-speech audio.' });
  }
}

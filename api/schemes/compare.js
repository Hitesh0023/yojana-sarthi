import { getSchemesList } from '../../lib/schemesStore.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { scheme_ids } = req.body || {};
  if (!scheme_ids || !Array.isArray(scheme_ids)) {
    return res.status(400).json({ detail: 'scheme_ids array is required', error: 'scheme_ids array is required' });
  }

  try {
    const idSet = new Set(scheme_ids);
    const matched = getSchemesList().filter((s) => idSet.has(s.id));
    if (matched.length === 0) {
      return res.status(404).json({ detail: 'No matching schemes found', error: 'No matching schemes found' });
    }
    return res.status(200).json(matched);
  } catch (error) {
    console.error('Error comparing schemes:', error);
    return res.status(500).json({ detail: 'Failed to compare schemes', error: 'Failed to compare schemes' });
  }
}

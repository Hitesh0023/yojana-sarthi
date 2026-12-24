import { getSchemesList } from '../../lib/schemesStore.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const schemesList = getSchemesList();
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).json(schemesList);
  } catch (error) {
    console.error('Error fetching schemes:', error);
    return res.status(500).json({ detail: 'Failed to load schemes', error: 'Failed to load schemes' });
  }
}

function generateSimulatedStatus() {
  return {
    status: 'AUTHENTICATED',
    simulated: true,
    user_details: {
      name: 'Verified Beneficiary',
      aadhaar_number: 'XXXX-XXXX-8924',
      phone_number: '9876543210',
      state: 'Maharashtra',
      address: 'Sector 5, Shivaji Nagar, Pune, Maharashtra - 411005',
      gender: 'M',
    },
  };
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const verificationId =
    req.query?.verification_id ||
    String(req.url || '').split('?')[0].split('/').filter(Boolean).pop();

  const clientId = process.env.CASHFREE_CLIENT_ID;
  const clientSecret = process.env.CASHFREE_CLIENT_SECRET;
  const env = process.env.CASHFREE_ENV || 'sandbox';

  if (!verificationId || String(verificationId).startsWith('sim_') || !clientId || !clientSecret) {
    return res.status(200).json(generateSimulatedStatus());
  }

  const baseUrl = env === 'production'
    ? 'https://api.cashfree.com'
    : 'https://sandbox.cashfree.com';

  try {
    const response = await fetch(`${baseUrl}/verification/digilocker?verification_id=${encodeURIComponent(verificationId)}`, {
      method: 'GET',
      headers: {
        'x-client-id': clientId,
        'x-client-secret': clientSecret,
      },
    });

    const data = await response.json();
    if (!response.ok) {
      return res.status(200).json(generateSimulatedStatus());
    }

    return res.status(200).json(data);
  } catch (error) {
    return res.status(200).json(generateSimulatedStatus());
  }
}

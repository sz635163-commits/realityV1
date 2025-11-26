const RESEND_API_KEY = process.env.RESEND_API_KEY || '';
const EMAIL_FROM = process.env.EMAIL_FROM || 'Reality Čechy <no-reply@realitycechy.cz>';

export async function sendPinEmail(contact, code) {
  if (!contact?.email) {
    throw new Error('Chybí e-mail příjemce');
  }
  if (!RESEND_API_KEY) {
    console.warn('RESEND_API_KEY není nastaven, e-mail se neodesílá');
    return { ok: false, reason: 'missing_api_key' };
  }

  const payload = {
    from: EMAIL_FROM,
    to: contact.email,
    subject: 'Váš ověřovací kód – Reality Čechy',
    html: `
      <p>Dobrý den ${contact.name ? `<strong>${contact.name}</strong>` : ''},</p>
      <p>váš ověřovací kód pro odhad nemovitosti je:</p>
      <p style="font-size:20px;font-weight:700;letter-spacing:4px;">${code}</p>
      <p>Kód je platný 10 minut. Pokud jste o odhad nežádali, e-mail ignorujte.</p>
      <p>Realitní tým Reality Čechy</p>
    `,
  };

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('Resend API error:', response.status, errorText);
    return { ok: false, reason: 'api_error', status: response.status };
  }

  const data = await response.json().catch(() => ({}));
  console.log('PIN e-mail odeslán:', data.id || 'bez ID');
  return { ok: true, id: data.id };
}

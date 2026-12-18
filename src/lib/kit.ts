// Kit (ConvertKit) v4 API: add a subscriber and tag them.
import { E } from './server';

const KIT = 'https://api.kit.com/v4';
const h = () => ({ 'X-Kit-Api-Key': E.KIT_API_KEY, 'content-type': 'application/json', accept: 'application/json' });

export async function kitSubscribe(email: string, tagId: string, fields: Record<string, string> = {}) {
  if (!E.KIT_API_KEY) return false;
  const r = await fetch(`${KIT}/subscribers`, { method: 'POST', headers: h(), body: JSON.stringify({ email_address: email, state: 'active', fields }) });
  if (!r.ok) { console.error('kit subscribe', r.status, await r.text()); return false; }
  if (tagId) {
    const t = await fetch(`${KIT}/tags/${tagId}/subscribers`, { method: 'POST', headers: h(), body: JSON.stringify({ email_address: email }) });
    if (!t.ok) console.error('kit tag', t.status, await t.text());
  }
  return true;
}

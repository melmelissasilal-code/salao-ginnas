const PIN_STORAGE_KEY = 'ginnas_owner_pin_hash_v1';
const DEFAULT_PIN = (import.meta.env.VITE_OWNER_PIN as string | undefined)?.trim() || '1425';

function fallbackHash(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `fb-${(h2 >>> 0).toString(16)}-${(h1 >>> 0).toString(16)}`;
}

async function hashPin(pin: string): Promise<string> {
  const salted = `ginnas-caixa-pin::${pin.trim()}`;
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
    const data = new TextEncoder().encode(salted);
    const buffer = await crypto.subtle.digest('SHA-256', data);
    const bytes = Array.from(new Uint8Array(buffer));
    return bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  return fallbackHash(salted);
}

export async function verifyOwnerPin(pin: string): Promise<boolean> {
  const clean = pin.trim();
  if (!clean) return false;

  const storedHash = localStorage.getItem(PIN_STORAGE_KEY);
  const candidateHash = await hashPin(clean);

  if (storedHash) {
    return candidateHash === storedHash;
  }

  const defaultHash = await hashPin(DEFAULT_PIN);
  return candidateHash === defaultHash;
}

export async function updateOwnerPin(newPin: string): Promise<void> {
  const clean = newPin.trim();
  if (!/^\d{4,8}$/.test(clean)) {
    throw new Error('O novo PIN deve ter entre 4 e 8 números.');
  }
  const hashed = await hashPin(clean);
  localStorage.setItem(PIN_STORAGE_KEY, hashed);
}

export function getDefaultPinHint(): string {
  return DEFAULT_PIN;
}

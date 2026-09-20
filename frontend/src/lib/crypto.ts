let cachedKey: CryptoKey | null = null;

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const b64 = pem
    .replace(/-----BEGIN [^-]+-----/, "")
    .replace(/-----END [^-]+-----/, "")
    .replace(/\s+/g, "");
  const raw = atob(b64);
  const buf = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) buf[i] = raw.charCodeAt(i);
  return buf.buffer;
}

export async function getPublicKey(force = false): Promise<CryptoKey> {
  if (cachedKey && !force) return cachedKey;

  const res = await fetch("/api/crypto/public-key");
  if (!res.ok) throw new Error(`Failed to fetch public key (${res.status})`);
  const pem = await res.text();

  cachedKey = await crypto.subtle.importKey(
    "spki",
    pemToArrayBuffer(pem),
    { name: "RSA-OAEP", hash: "SHA-256" },
    false,
    ["encrypt"]
  );
  return cachedKey;
}

export async function encryptEnvelope(payload: unknown): Promise<string> {
  const key = await getPublicKey();
  const data = new TextEncoder().encode(JSON.stringify(payload));

  // RSA-OAEP w/ 2048-bit key + SHA-256 → 190-byte hard limit.
  if (data.byteLength > 190) {
    throw new Error(
      `payload too large for RSA-OAEP (${data.byteLength} > 190 bytes); ` +
        `switch to AES hybrid for bigger messages`
    );
  }

  const ct = await crypto.subtle.encrypt({ name: "RSA-OAEP" }, key, data);
  // base64-encode the ciphertext
  const bytes = new Uint8Array(ct);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

export function invalidatePublicKey() {
  cachedKey = null;
}
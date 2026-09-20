import base64
import json
from typing import Any

from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa

_private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
_public_key = _private_key.public_key()

PUBLIC_KEY_PEM: str = _public_key.public_bytes(
    encoding=serialization.Encoding.PEM,
    format=serialization.PublicFormat.SubjectPublicKeyInfo,
).decode()

_OAEP = padding.OAEP(
    mgf=padding.MGF1(algorithm=hashes.SHA256()),
    algorithm=hashes.SHA256(),
    label=None,
)

def decrypt_envelope(b64_ciphertext: str) -> dict[str, Any]:
    """Decrypt a base64-encoded RSA-OAEP blob into a parsed JSON object."""
    try:
        ciphertext = base64.b64decode(b64_ciphertext, validate=True)
    except Exception as e:
        raise ValueError("malformed base64") from e

    try:
        plaintext = _private_key.decrypt(ciphertext, _OAEP)
    except Exception as e:
        raise ValueError("decryption failed") from e

    try:
        return json.loads(plaintext.decode())
    except Exception as e:
        raise ValueError("decrypted payload is not JSON") from e
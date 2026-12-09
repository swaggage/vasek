"""Makes the app's signing key from a secret phrase. The same phrase always gives the same key, so phone updates install
over the top of the old app. Usage: VASEK_PHRASE=... VASEK_KS_PASS=... python3 keystore.py out.p12"""
import datetime, hashlib, os, sys
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives.serialization import pkcs12
from cryptography.x509.oid import NameOID

phrase = os.environ.get('VASEK_PHRASE', '').strip().encode()
if len(phrase) < 12: sys.exit('VASEK_PHRASE must be at least 12 characters')
seed = hashlib.scrypt(phrase, salt=b'vasek-android-signing-v1', n=2 ** 15, r=8, p=1, maxmem=128 * 1024 * 1024, dklen=32)

class Stream:  # a repeatable stream of random-looking bytes from the seed
    def __init__(self, s): self.s, self.i = s, 0
    def take(self, n):
        out = b''
        while len(out) < n:
            out += hashlib.sha512(self.s + self.i.to_bytes(8, 'big')).digest(); self.i += 1
        return out[:n]
R = Stream(seed)
SMALL = [p for p in range(3, 2000) if all(p % q for q in range(2, int(p ** .5) + 1))]
def probable_prime(n):
    if any(n % p == 0 for p in SMALL): return False
    d, r = n - 1, 0
    while d % 2 == 0: d //= 2; r += 1
    for _ in range(40):
        a = 2 + int.from_bytes(R.take(128), 'big') % (n - 4)
        x = pow(a, d, n)
        if x in (1, n - 1): continue
        for _ in range(r - 1):
            x = pow(x, 2, n)
            if x == n - 1: break
        else: return False
    return True
def prime(bits, e):
    while True:
        c = int.from_bytes(R.take(bits // 8), 'big') | (3 << (bits - 2)) | 1
        if (c - 1) % e and probable_prime(c): return c
e = 65537
p = prime(1536, e); q = prime(1536, e)  # 3072-bit RSA
if p < q: p, q = q, p
d = pow(e, -1, (p - 1) * (q - 1))
key = rsa.RSAPrivateNumbers(p, q, d, rsa.rsa_crt_dmp1(d, p), rsa.rsa_crt_dmq1(d, q), rsa.rsa_crt_iqmp(p, q), rsa.RSAPublicNumbers(e, p * q)).private_key()
name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, 'Vasek'), x509.NameAttribute(NameOID.ORGANIZATION_NAME, 'Vasek'), x509.NameAttribute(NameOID.COUNTRY_NAME, 'GB')])
cert = (x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key())
        .serial_number(int.from_bytes(R.take(16), 'big') >> 1)
        .not_valid_before(datetime.datetime(2025, 1, 1, tzinfo=datetime.timezone.utc))
        .not_valid_after(datetime.datetime(2075, 1, 1, tzinfo=datetime.timezone.utc))
        .add_extension(x509.BasicConstraints(ca=False, path_length=None), critical=True)
        .sign(key, hashes.SHA256()))
pw = os.environ.get('VASEK_KS_PASS', 'vasek-keystore').encode()
out = pkcs12.serialize_key_and_certificates(b'vasek', key, cert, None, serialization.BestAvailableEncryption(pw))
open(sys.argv[1] if len(sys.argv) > 1 else 'vasek.p12', 'wb').write(out)
print('Signing key ready. Fingerprint (SHA-256):', cert.fingerprint(hashes.SHA256()).hex(':').upper())

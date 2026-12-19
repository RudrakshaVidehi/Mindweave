"""Windows keeps its existing DPAPI blobs. Hosted installs use a persistent Fernet key."""
import os

if os.name == "nt":
    import win32crypt

    def seal(data):
        return win32crypt.CryptProtectData(data, None, None, None, None, 0)

    def unseal(data):
        return win32crypt.CryptUnprotectData(data, None, None, None, 0)[1]
else:
    from cryptography.fernet import Fernet

    key = os.getenv("ORBIT_VAULT_KEY")
    if not key:
        raise RuntimeError("Set ORBIT_VAULT_KEY to a persistent Fernet key before starting the studio.")
    cipher = Fernet(key.encode())
    seal = cipher.encrypt
    unseal = cipher.decrypt

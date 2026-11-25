"""How Oinkcast hashes passwords (SECURITY.md section 2)."""

from django.contrib.auth.hashers import Argon2PasswordHasher


class OinkcastArgon2PasswordHasher(Argon2PasswordHasher):
    """
    Argon2id with the settings OWASP recommends (19 MiB of memory, 2 passes, 1 thread).

    Django's own defaults don't fit the free server (0.1 CPU, 512 MB of memory): one PBKDF2 hash
    keeps it busy for many seconds, long enough to fail its health checks, and one hash with
    Django's Argon2 settings takes 100 MB.
    """

    time_cost = 2
    memory_cost = 19_456  # KiB, so 19 MiB
    parallelism = 1

"""Reject secret/config paths from the public tree and fail closed on unsafe tar entries."""
import re
import subprocess
import sys
import tarfile
from pathlib import PurePosixPath

artifact = sys.argv[1] == "artifact"
forbidden = re.compile(
    r"(?i)^(?:\.env(?:\..*)?|\.dev\.vars(?:\..*)?|\.clasp\.json|appsscript\.json|"
    r"wrangler\.(?:toml|jsonc?)|id_(?:rsa|ed25519|ecdsa|dsa)|\.npmrc|\.pypirc|\.netrc|"
    r"(?:credentials?|service[-_]?account|client[_-]?secret)(?:[-_.].*)?\.json|"
    r".*\.(?:gs|pem|pfx|p12|key))$"
)
private_dirs = {".git", ".wrangler", ".aws", ".ssh"}
artifact_dirs = private_dirs | {".github", "node_modules"}
if artifact:
    with tarfile.open(sys.argv[2], "r:") as archive:
        members = archive.getmembers()
        if any(not (m.isfile() or m.isdir()) for m in members):
            sys.exit("Unsafe member type in Pages tar.")
        paths = [m.name for m in members]
else:
    data = subprocess.check_output(["git", "ls-files", "-z"])
    paths = data.decode(errors="surrogateescape").split("\0")

blocked = 0
for item in paths:
    p = PurePosixPath(item)
    if not p.parts:
        continue
    is_template = not artifact and p.name.lower() in {".env.example", ".dev.vars.example"}
    if (
        p.is_absolute() or ".." in p.parts
        or any(part.lower() in (artifact_dirs if artifact else private_dirs) for part in p.parts)
        or (not is_template and forbidden.fullmatch(p.name))
    ):
        blocked += 1
if blocked:
    sys.exit(f"Public path guard rejected {blocked} path(s); investigate locally.")
print(f"Public path guard passed ({len(paths)} entries).")

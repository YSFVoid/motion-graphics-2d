"""Zip the skill folder into dist/<name>-v<version>.zip and verify the archive byte for byte."""
import hashlib, sys, zipfile
from pathlib import Path

root = Path(__file__).resolve().parent.parent
skill = root / 'skills' / 'motion-graphics-2d'
version = sys.argv[1]
out = root / 'dist' / f'{skill.name}-v{version}.zip'
if out.exists():
    sys.exit(f'{out} exists; choose a new version')
out.parent.mkdir(exist_ok=True)
files = sorted(p for p in skill.rglob('*') if p.is_file())
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for p in files:
        info = zipfile.ZipInfo(f'{skill.name}/{p.relative_to(skill).as_posix()}', date_time=(2026, 12, 15, 0, 0, 0))
        info.compress_type, info.external_attr = zipfile.ZIP_DEFLATED, 0o644 << 16
        z.writestr(info, p.read_bytes())
with zipfile.ZipFile(out) as z:
    assert z.testzip() is None
    names = z.namelist()
    assert len(names) == len(files)
    for p in files:
        assert hashlib.sha256(z.read(f'{skill.name}/{p.relative_to(skill).as_posix()}')).digest() == hashlib.sha256(p.read_bytes()).digest()
print(out, f'{out.stat().st_size / 1e6:.2f} MB', len(names), 'files', hashlib.sha256(out.read_bytes()).hexdigest())

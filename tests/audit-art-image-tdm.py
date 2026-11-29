"""The TDM location file follows attributable images, not website scope."""

import copy
from pathlib import Path
import runpy
from tempfile import TemporaryDirectory


root = Path(__file__).resolve().parents[1]
module = runpy.run_path(str(root / "scripts/build-art-image-tdm.py"))
qualified = module["rights_qualified_paths"](root)
rules_for, validate_rules = module["rules_for"], module["validate_rules"]
responsive_paths = module["responsive_paths"]

assert len(qualified) >= 675
assert {
    "/assets/img/hero-signature-1920.webp",
    "/assets/img/best-of/best-of-01.webp",
    "/assets/img/exhibitions/ebredes/ebredes-01.webp",
}.issubset(qualified)
assert not qualified.intersection({
    "/", "/robots.txt", "/sitemap.xml", "/exhibitions/euforia.html",
    "/assets/img/euforia-hero.webp",
    "/assets/img/peter-magyar-portrait-2026-by-norbert-banhalmi.webp",
    "/assets/img/official-wikimedia-portrait-960.webp",
    "/assets/img/banhalmi-logo.svg",
    "/assets/img/books/book-ebredes/book-ebredes-01.webp",
    "/assets/img/portrait-circle.png",
    "/assets/img/hero.webp",
})

with TemporaryDirectory() as tmp:
    fixture = Path(tmp)
    sample = fixture / "assets/img/best-of/responsive/best-of-01-640.webp"
    sample.parent.mkdir(parents=True)
    sample.touch()
    (sample.parent / "best-of-99-640.webp").touch()
    (sample.parent / "best-of-01-999.webp").touch()
    accepted = {"/" + sample.relative_to(fixture).as_posix()}
    assert responsive_paths(fixture, qualified) == accepted
    valid = rules_for(qualified | accepted)
    assert set(validate_rules(valid, qualified)) == qualified | accepted

for bad in (
    {"location": "/*", "tdm-reservation": 1},
    {"location": "/assets/img/best-of/responsive/best-of-99-640.webp$", "tdm-reservation": 1},
    {"location": "/assets/img/euforia-hero.webp$", "tdm-reservation": 1},
    {"location": "/assets/img/best-of/best-of-01.webp$", "tdm-reservation": True},
):
    try:
        validate_rules(copy.deepcopy(valid) + [bad], qualified)
    except ValueError:
        pass
    else:
        raise AssertionError(f"Invalid or unattributed TDM reservation accepted: {bad}")

print(f"ART TDM audit passed: {len(qualified)} source photographs; rights exclusions and exact-match semantics retained.")

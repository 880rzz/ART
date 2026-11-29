#!/usr/bin/env python3
"""Publish TDMRep rules for individually credited proprietary ART photographs."""

import argparse
from collections import defaultdict
from html.parser import HTMLParser
import json
from pathlib import Path
import re
from urllib.parse import quote, unquote, urlsplit


ORIGIN = "www.banhalmi.art"
PROPRIETARY = f"https://{ORIGIN}/#copyright"
PHOTO = re.compile(
    r"/assets/img/(?:exhibitions/[^/]+/[^/]+|best-of/[^/]+|hero-signature-1920)\.webp\Z"
)
VARIANT = re.compile(r"(best-of-(?:0[1-9]|1[0-5]))-(384|480|640|720|960)\.webp\Z")
GALLERY = Path("assets/img/best-of")
ENDPOINT = Path(".well-known/tdmrep.json")


class JsonLd(HTMLParser):
    def __init__(self):
        super().__init__()
        self.capture = False
        self.blocks = []

    def handle_starttag(self, tag, attrs):
        if tag == "script" and dict(attrs).get("type") == "application/ld+json":
            self.capture = True

    def handle_endtag(self, tag):
        if tag == "script":
            self.capture = False

    def handle_data(self, data):
        if self.capture:
            self.blocks.append(json.loads(data))


def image_objects(value):
    if isinstance(value, dict):
        types = value.get("@type", [])
        if types == "ImageObject" or isinstance(types, list) and "ImageObject" in types:
            yield value
        for item in value.values():
            yield from image_objects(item)
    elif isinstance(value, list):
        for item in value:
            yield from image_objects(item)


def rights_qualified_paths(root):
    policy = json.loads((root / "data/image-rights-owner-policy.json").read_text())
    owner = policy["copyrightHolder"]["personId"]
    evidence = defaultdict(list)
    for page in root.rglob("*.html"):
        if any(part in {".git", "docs", "tests", "tools", "node_modules", "_site"} for part in page.relative_to(root).parts):
            continue
        parser = JsonLd()
        try:
            parser.feed(page.read_text(encoding="utf-8"))
        except ValueError as error:
            raise ValueError(f"Invalid JSON-LD in {page.relative_to(root)}: {error}") from error
        for record in image_objects(parser.blocks):
            url = record.get("contentUrl") or record.get("url") or ""
            if not isinstance(url, str):
                continue
            parts = urlsplit(url)
            if parts.scheme != "https" or parts.netloc != ORIGIN:
                continue
            path = unquote(parts.path, errors="strict")
            if not PHOTO.fullmatch(path):
                continue
            creator = record.get("creator")
            if isinstance(creator, dict):
                creator = creator.get("@id")
            evidence[path].append((
                creator == owner,
                record.get("license") == PROPRIETARY,
                bool(record.get("creditText")),
                bool(record.get("copyrightNotice")),
            ))
    # Require per-image agreement across locales and renderings. Do not use file
    # names or a site-wide owner claim as evidence (brand, EUFÓRIA and book cover
    # files are distinct rights corpora and therefore outside this scope).
    return {
        path for path, records in evidence.items()
        if all(all(record) for record in records)
        and (root / path.lstrip("/")).is_file()
    }


def responsive_paths(root, masters):
    """Map the production generator's actual image outputs to their source."""
    result = set()
    for output in (root / GALLERY / "responsive").glob("*.webp"):
        match = VARIANT.fullmatch(output.name)
        if not match or not output.is_file():
            continue
        source = f"/{GALLERY.as_posix()}/{match[1]}.webp"
        if source in masters:
            result.add("/" + output.relative_to(root).as_posix())
    return result


def rules_for(paths):
    return [
        {"location": quote(path, safe="/-._~") + "$", "tdm-reservation": 1}
        for path in sorted(paths)
    ]


def validate_rules(rules, masters):
    if not isinstance(rules, list) or not rules:
        raise ValueError("Missing TDM reservations")
    paths = []
    for rule in rules:
        if set(rule) != {"location", "tdm-reservation"} or type(rule["tdm-reservation"]) is not int or rule["tdm-reservation"] != 1:
            raise ValueError(f"Invalid TDM reservation: {rule}")
        pattern = rule["location"]
        if not pattern.endswith("$") or "*" in pattern or "$" in pattern[:-1]:
            raise ValueError(f"TDM rule must be exact: {pattern}")
        path = unquote(pattern[:-1], errors="strict")
        if path not in masters:
            match = VARIANT.fullmatch(Path(path).name)
            if (Path(path).parent.as_posix() != f"/{GALLERY.as_posix()}/responsive"
                    or not match or f"/{GALLERY.as_posix()}/{match[1]}.webp" not in masters):
                raise ValueError(f"No qualified source for TDM reservation: {path}")
        paths.append(path)
    if not masters.issubset(paths) or rules_for(set(paths)) != rules:
        raise ValueError("Incomplete, duplicate or noncanonical TDM reservations")
    return paths


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("root", type=Path)
    mode = cli.add_mutually_exclusive_group(required=True)
    mode.add_argument("--write-artifact", action="store_true")
    mode.add_argument("--check-live-file", type=Path)
    args = cli.parse_args()
    masters = rights_qualified_paths(args.root)
    if not masters:
        raise SystemExit("Missing proprietary ART photograph evidence")
    if args.write_artifact:
        variants = responsive_paths(args.root, masters)
        if not variants:
            raise SystemExit("Run the homepage responsive-image build first")
        rules = rules_for(masters | variants)
        validate_rules(rules, masters)
        endpoint = args.root / ENDPOINT
        endpoint.parent.mkdir(parents=True, exist_ok=True)
        endpoint.write_text(json.dumps(rules, separators=(",", ":")) + "\n", encoding="utf-8")
        print(f"ART TDM reservations: {len(masters)} source photographs, {len(variants)} responsive derivatives")
    else:
        paths = validate_rules(json.loads(args.check_live_file.read_text()), masters)
        if "/assets/img/best-of/responsive/best-of-01-640.webp" not in paths:
            raise SystemExit("Known shipped ART responsive photograph is missing its TDM reservation")
        print(f"Verified live ART TDM reservations: {len(masters)} source photographs, {len(paths) - len(masters)} responsive derivatives")


if __name__ == "__main__":
    main()

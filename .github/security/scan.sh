#!/usr/bin/env bash
# Fail closed without logging matching text or uploading scanner reports.
set -euo pipefail
umask 077
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
version="8.30.1"
digest="551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb"
[[ "$(uname -s)-$(uname -m)" == "Linux-x86_64" ]] || { echo "Unsupported scanner runner."; exit 2; }
curl --fail --silent --show-error --location --retry 3 --max-time 120 \
  "https://github.com/gitleaks/gitleaks/releases/download/v${version}/gitleaks_${version}_linux_x64.tar.gz" -o "$tmp/gitleaks.tgz"
printf '%s  %s\n' "$digest" "$tmp/gitleaks.tgz" | sha256sum --check --status
tar -xzf "$tmp/gitleaks.tgz" -C "$tmp" gitleaks
: > "$tmp/no-inline-ignores"
opts=(--no-banner --redact=100 --ignore-gitleaks-allow --gitleaks-ignore-path "$tmp/no-inline-ignores"
      --config "$root/.github/security/gitleaks.toml" --max-decode-depth=2 --max-archive-depth=2 --exit-code=19)
mode="${1:-}"
case "$mode" in
  tree)
    cd "$root"
    python3 .github/security/check-public-paths.py tree
    scan=(dir .)
    ;;
  history)
    cd "$root"
    git fetch --no-tags origin '+refs/heads/*:refs/remotes/origin/*' '+refs/tags/*:refs/tags/*'
    scan=(git . '--log-opts=--all --full-history')
    ;;
  artifact)
    [[ -f "${2:-}" ]] || { echo "Expected Pages tar is missing."; exit 2; }
    mkdir "$tmp/artifact"
    python3 "$root/.github/security/check-public-paths.py" artifact "$2"
    tar --extract --file "$2" --directory "$tmp/artifact" --no-same-owner --no-same-permissions
    cd "$tmp/artifact"
    scan=(dir .)
    ;;
  *) echo "Invalid security scan mode."; exit 2 ;;
esac
if "$tmp/gitleaks" "${scan[@]}" "${opts[@]}" >"$tmp/scan.log" 2>&1; then
  printf 'Public secret guard passed (%s).\n' "$mode"
else
  rc=$?
  if [[ "$rc" == 19 ]]; then
    echo "::error::Potential secret detected. Investigate with a redacted local scan; never paste values here."
  else
    echo "::error::Secret scanner could not complete. Deployment is blocked."
  fi
  exit "$rc"
fi

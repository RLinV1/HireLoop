#!/usr/bin/env bash
# Checks a release APK that CI built (android/CLAUDE.md, "Commands"):
#   check-release-apk.sh RELEASE_APK DEBUG_APK [--signed]
# Android must not be able to debug it (issue 594: a debuggable app lets adb
# copy its files and Chrome inspect its web views). The debug APK proves the
# check can see the flag at all. It must still hold the files the app reads
# itself. With --signed its signature must verify and
# must not be Android's debug key.
set -euo pipefail

release="$1"
debug="$2"
signed="${3:-}"
tools="$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)"

debuggable() {
  local out
  out="$("$tools/aapt2" dump badging "$1")"
  grep -q "^package: name='io.github.rlinv1.hireloop'" <<<"$out" || {
    echo "::error::aapt2 could not read $1"
    exit 1
  }
  grep -q '^application-debuggable' <<<"$out"
}

if ! debuggable "$debug"; then
  echo "::error::The debug APK does not read as debuggable, so this check can't see the flag."
  exit 1
fi
if debuggable "$release"; then
  echo "::error::$release can be debugged."
  exit 1
fi
echo "$release can't be debugged."

# core reads the website's filter list from this Java resource (AppContract).
files="$(unzip -l "$release")"
if ! grep -q ' app-contract.json$' <<<"$files"; then
  echo "::error::$release lost app-contract.json, which the app reads at launch."
  exit 1
fi

if [ "$signed" = "--signed" ]; then
  certs="$("$tools/apksigner" verify --print-certs "$release")"
  if grep -q 'CN=Android Debug' <<<"$certs"; then
    echo "::error::$release is signed with Android's debug key."
    exit 1
  fi
  echo "$release is signed with HireLoop's key."
fi

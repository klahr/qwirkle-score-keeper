#!/bin/sh
# Builds the published site from the latest commit: sh scripts/build-site.sh <empty output folder>
#
# css/ and js/ go in a folder named after the commit, so a browser never mixes files from two releases. The folders of
# earlier commits are included too, because a cached index.html can point to them for a while after a release.
set -eu

OUT=$1
KEEP_COMMITS=20

for commit in $(git rev-list --max-count="$KEEP_COMMITS" HEAD); do
  # Commits from before the page had these folders.
  if ! git cat-file -e "$commit:css" 2>/dev/null || ! git cat-file -e "$commit:js" 2>/dev/null; then
    continue
  fi
  folder="$OUT/releases/$(echo "$commit" | cut -c1-12)"
  mkdir -p "$folder"
  git archive --output="$OUT/files.tar" "$commit" css js
  tar -xf "$OUT/files.tar" -C "$folder"
  rm "$OUT/files.tar"
done

release="releases/$(git rev-parse HEAD | cut -c1-12)"
git show HEAD:index.html |
  sed -e "s|href=\"css/|href=\"$release/css/|" -e "s|src=\"js/|src=\"$release/js/|" > "$OUT/index.html"

# Stop the release if index.html no longer matches the patterns above.
for file in css/styles.css js/main.js; do
  if ! grep -qF "\"$release/$file\"" "$OUT/index.html" || [ ! -f "$OUT/$release/$file" ]; then
    echo "index.html doesn't point to $release/$file" >&2
    exit 1
  fi
done

#!/bin/sh
# Monta o site e envia para o ramo gh-pages, de onde o GitHub Pages publica.
set -e
cd "$(dirname "$0")/.."
# Outra conversa pode ter publicado: sem as mudanças dela aqui, publicar apagaria o que ela fez.
git fetch -q origin main
if ! git merge-base --is-ancestor FETCH_HEAD HEAD; then
  echo "Nada publicado: o main do GitHub tem mudanças que não estão aqui. Junte com git merge antes." >&2
  exit 1
fi
npm run --silent teste
npm run --silent monta
D=$(mktemp -d)
git fetch -q origin gh-pages
git worktree add -q -f --detach "$D" FETCH_HEAD
find "$D" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
cp -a site/. "$D"/
git -C "$D" add -A
if git -C "$D" diff --cached --quiet; then echo "Nada mudou no site."; else
  git -C "$D" -c user.name="${GIT_AUTHOR_NAME:-Claude}" -c user.email="${GIT_AUTHOR_EMAIL:-noreply@anthropic.com}" commit -q -m "${1:-Publica o site}"
  git -C "$D" push -q origin HEAD:gh-pages
  echo "Publicado."
fi
git worktree remove --force "$D"

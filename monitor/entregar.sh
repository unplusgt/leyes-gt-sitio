#!/usr/bin/env bash
# Entrega de los borradores del monitor (paso del flujo de GitHub Actions; ver monitor/README.md).
#
# Orden que evita perder novedades:
#   1. Guarda en main monitor/estado.json (lo visto + la cola `pendientes`) y el informe.
#   2. Suma los pendientes a la rama del PR del monitor abierto, o a una rama nueva, y la publica
#      con su PR (o un issue si Actions no puede abrir PR).
#   3. Solo entonces vacía de la cola lo entregado y lo guarda en main.
# Si algo falla entre 1 y 3, los pendientes siguen en main y la próxima ejecución los reintenta;
# combinarArchivo omite los ids que la rama ya tiene, así que no se duplican ni se pisan ediciones.
#
# Variables: FECHA, GITHUB_RUN_ID, GITHUB_REPOSITORY_OWNER, RUNNER_TEMP, GH_TOKEN (para gh).
set -euo pipefail

FECHA=${FECHA:-$(TZ=America/Guatemala date +%F)}
: "${RUNNER_TEMP:?}"
RESUMEN=${GITHUB_STEP_SUMMARY:-/dev/null}

guardar_en_main() {
  git add monitor/estado.json monitor/informe.md
  if ! git diff --cached --quiet; then
    git commit -q -m "$1"
    git pull -q --rebase origin main
    git push -q origin HEAD:main
  fi
}

git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'

# 1. Lo visto y la cola quedan a salvo antes de intentar la entrega.
guardar_en_main "chore(monitor): revisión del ${FECHA}"

PENDIENTES=$(node -e "console.log((require('./monitor/estado.json').pendientes ?? []).length)")
if [ "$PENDIENTES" -eq 0 ]; then
  echo "Sin borradores pendientes."
  exit 0
fi

# 2. Entregar en el PR abierto del monitor o en uno nuevo.
ABIERTO=$(gh pr list --state open --base main --json headRefName,url \
  --jq '[.[] | select(.headRefName | startswith("monitor/novedades-"))][0] // empty | "\(.headRefName) \(.url)"')
cp monitor/estado.json "$RUNNER_TEMP/estado.json"
# El informe de hoy: la rama del PR tiene uno viejo.
cp monitor/informe.md "$RUNNER_TEMP/informe.md"
if [ -n "$ABIERTO" ]; then
  RAMA=${ABIERTO%% *}
  URL=${ABIERTO#* }
  git fetch -q origin "$RAMA"
  git switch -q -C "$RAMA" FETCH_HEAD
else
  RAMA="monitor/novedades-${FECHA}-${GITHUB_RUN_ID:-local}"
  URL=""
  git switch -q -C "$RAMA" main
fi
# La cola vigente es la de main (la rama del PR puede tener un estado viejo).
cp "$RUNNER_TEMP/estado.json" monitor/estado.json
mkdir -p novedades
N=$(node monitor/entregar.mjs novedades/gt.json)
git checkout -q -- monitor/estado.json 2>/dev/null || true

if [ "$N" -gt 0 ]; then
  git add novedades/gt.json
  git commit -q -m "feat(novedades): ${N} borrador(es) del monitor por revisar (${FECHA})"
  git push -q origin "HEAD:refs/heads/${RAMA}"
  TITULO="Novedades por revisar: ${N} borrador(es) del ${FECHA}"
  if [ -n "$URL" ]; then
    gh pr comment "$URL" --body-file "$RUNNER_TEMP/informe.md" >/dev/null
  elif ! URL=$(gh pr create --base main --head "$RAMA" --title "$TITULO" --body-file "$RUNNER_TEMP/informe.md" --assignee "${GITHUB_REPOSITORY_OWNER:-unplusgt}"); then
    # Si el repositorio no permite que Actions abra PR, se avisa con un issue.
    printf '%s\n\nRama con los borradores: `%s` (abre el PR desde ahí).\n\nPara que el monitor abra el PR solo: Settings → Actions → General → "Allow GitHub Actions to create and approve pull requests".\n' \
      "$(cat "$RUNNER_TEMP/informe.md")" "$RAMA" > "$RUNNER_TEMP/issue.md"
    URL=$(gh issue create --title "$TITULO" --body-file "$RUNNER_TEMP/issue.md" --assignee "${GITHUB_REPOSITORY_OWNER:-unplusgt}")
  fi
  echo "Entregado en: $URL" | tee -a "$RESUMEN"
fi

# 3. Confirmar: lo que ya está en la rama sale de la cola.
cp novedades/gt.json "$RUNNER_TEMP/entregado.json"
git switch -q main
QUEDAN=$(node monitor/confirmar.mjs "$RUNNER_TEMP/entregado.json")
guardar_en_main "chore(monitor): borradores entregados (${FECHA})"
echo "Pendientes después de entregar: $QUEDAN"

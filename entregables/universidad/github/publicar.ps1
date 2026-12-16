# Publica en GitHub lo que el curso pide ver: commits (push), issues y un PR.
# Lo corre Angel, no un agente: sube contenido a GitHub. Se puede repetir: salta los issues que ya existen.
# Uso (desde la raíz del repo):  pwsh entregables/universidad/github/publicar.ps1
$ErrorActionPreference = "Stop"
$raiz = (git rev-parse --show-toplevel)
Set-Location $raiz
gh auth status | Out-Null

Write-Host "1/3 Push de main y de la rama de la entrega"
git push origin main
git push -u origin docs/entrega-curso

Write-Host "2/3 Issues"
$existentes = gh issue list --state all --limit 200 --json title | ConvertFrom-Json | ForEach-Object { $_.title }
$issues = Get-Content "$PSScriptRoot/issues.json" -Raw -Encoding utf8 | ConvertFrom-Json
foreach ($i in $issues) {
  if ($existentes -contains $i.titulo) { Write-Host "  ya existe: $($i.titulo)"; continue }
  $cuerpo = New-TemporaryFile
  Set-Content $cuerpo $i.cuerpo -Encoding utf8
  $url = gh issue create --title $i.titulo --label $i.etiqueta --body-file $cuerpo
  Remove-Item $cuerpo
  if ($i.estado -eq "cerrado") { gh issue close $url --reason completed | Out-Null }
  Write-Host "  $($i.estado): $url"
}

Write-Host "3/3 Pull request de la entrega (revísalo y haz merge tú en GitHub)"
$pr = gh pr list --head docs/entrega-curso --state all --json url | ConvertFrom-Json
if ($pr.Count) { Write-Host "  ya existe: $($pr[0].url)" }
else { gh pr create --base main --head docs/entrega-curso --title "docs: entrega del proyecto final del curso" --body-file "$PSScriptRoot/pr-entrega.md" }

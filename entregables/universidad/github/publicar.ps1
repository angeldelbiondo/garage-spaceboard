# Publica en GitHub lo que el curso pide ver: commits (push), issues y un PR.
# Lo corre Angel, no un agente: sube contenido a GitHub. Se puede repetir: salta los issues que ya existen.
# Uso (desde la raíz del repo):  pwsh entregables/universidad/github/publicar.ps1
$ErrorActionPreference = "Stop"
$raiz = (git rev-parse --show-toplevel)
Set-Location $raiz
gh auth status | Out-Null

Write-Host "1/3 Push de main y de las ramas de trabajo (sus merges --no-ff son el equivalente de PR)"
git push origin main feat/mcp-garaje docs/entrega-curso fix/auditoria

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

Write-Host "3/3 PR: las ramas ya estan integradas con merge --no-ff (4e45acb y 4733e86); se ven en GitHub en el historial de main."

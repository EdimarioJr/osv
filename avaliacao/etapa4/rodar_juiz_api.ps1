# Etapa 4: as duas execuções do juiz pela API numa única janela (a chave é pedida uma vez, só para este processo).
# Antes: python preparar_juiz.py e python juiz_api.py api_run1 --dry-run (sem custo).
# Uso: & 'C:\Users\cnktd\Desktop\osv\avaliacao\etapa4\rodar_juiz_api.ps1'
Set-Location $PSScriptRoot
& (Join-Path (Split-Path -Parent $PSScriptRoot) 'definir_chaves.ps1')
if (-not $env:ANTHROPIC_API_KEY) { throw 'ANTHROPIC_API_KEY não definida; nada foi chamado.' }
foreach ($run in @('api_run1', 'api_run2')) {
    Write-Host "--- $run ---"
    python juiz_api.py $run
    if ($LASTEXITCODE -ne 0) { throw "juiz_api.py terminou com erro ($run)" }
}
Write-Host 'Fim das duas execuções do juiz (api_run1 e api_run2).'

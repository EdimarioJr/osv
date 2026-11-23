# Etapa 3 v2: as duas execuções do juiz numa única janela (as chaves são pedidas uma vez, só para este processo).
# 1) --limite 3 com a regra original; para se alguma das 3 ficar sem veredito.
# 2) o restante com a regra original -> vereditos_juiz.jsonl
# 3) as 48 com o prompt D1 permissivo -> vereditos_juiz_d1_permissivo.jsonl
# Em 2) e 3), as saídas cortadas pelo limite de tokens são refeitas com --max-tokens 4000 (só as sem veredito voltam à fila).
# Uso (de qualquer pasta): & 'C:\Users\cnktd\Desktop\osv\avaliacao\etapa3_v2\rodar_juiz.ps1'
$avaliacao = Split-Path -Parent $PSScriptRoot
Set-Location $avaliacao
& (Join-Path $avaliacao 'definir_chaves.ps1')
if (-not $env:ANTHROPIC_API_KEY) { throw 'ANTHROPIC_API_KEY não definida; nada foi chamado.' }

$base = @('etapa3_v2/respostas.json', 'etapa3_v2/casos.json', 'etapa3_v2/enunciado.txt')

# Conta respostas sem veredito (última linha de cada id que não tem veredito) e quantas delas foram cortadas.
$contar = @'
import json, sys
v = {}
for l in open(sys.argv[1], encoding="utf-8"):
    if l.strip():
        d = json.loads(l)
        if v.get(d["id"], {}).get("veredito") is None:
            v[d["id"]] = d
s = [d for d in v.values() if d.get("veredito") is None]
print(len(s), sum(1 for d in s if "cortada" in (d.get("erro") or "")))
'@

function Get-SemVeredito($saida) {
    $r = ($contar | python - $saida).Trim().Split(' ')
    return @{ total = [int]$r[0]; cortadas = [int]$r[1] }
}

function Invoke-Juiz($prompt, $saida, $extra, $refazer) {
    python juiz.py @base --prompt $prompt --saida $saida @extra
    if ($LASTEXITCODE -ne 0) { throw "juiz.py terminou com erro ($saida)" }
    $s = Get-SemVeredito $saida
    if ($refazer -and $s.cortadas -gt 0) {
        Write-Host "$($s.cortadas) saída(s) cortada(s) em $saida; refazendo com --max-tokens 4000."
        python juiz.py @base --prompt $prompt --saida $saida --max-tokens 4000
        $s = Get-SemVeredito $saida
    }
    Write-Host "$saida : $($s.total) resposta(s) sem veredito."
    return $s
}

$t = Invoke-Juiz 'prompt_juiz_etapa3_regra_original.txt' 'etapa3_v2/vereditos_juiz.jsonl' @('--limite', '3') $false
if ($t.total -gt 0) { throw 'Alguma das 3 de teste ficou sem veredito; parei antes do restante.' }
Write-Host '--- teste com 3 ok; seguindo com o restante ---'
$null = Invoke-Juiz 'prompt_juiz_etapa3_regra_original.txt' 'etapa3_v2/vereditos_juiz.jsonl' @() $true
$null = Invoke-Juiz 'prompt_juiz_etapa3.txt' 'etapa3_v2/vereditos_juiz_d1_permissivo.jsonl' @() $true
Write-Host 'Fim das duas execuções do juiz.'

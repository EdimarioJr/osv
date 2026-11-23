# Pede as chaves de API que ainda não estão definidas nesta sessão do PowerShell e as guarda só nela
# ($env:..., processo atual). Nada é gravado em arquivo nem impresso. Enter em branco pula a chave.
# Uso: . .\definir_chaves.ps1   (ou & caminho\definir_chaves.ps1; $env: vale para o processo inteiro)
foreach ($nome in @('ANTHROPIC_API_KEY', 'GEMINI_API_KEY')) {
    if ([Environment]::GetEnvironmentVariable($nome, 'Process')) {
        Write-Host "$nome já definida nesta sessão."
        continue
    }
    $seguro = Read-Host -AsSecureString "$nome (Enter para pular)"
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($seguro)
    try { $valor = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
    if ($valor) {
        [Environment]::SetEnvironmentVariable($nome, $valor, 'Process')
        Write-Host "$nome definida nesta sessão."
    } else {
        Write-Host "$nome não definida."
    }
    Remove-Variable valor -ErrorAction SilentlyContinue
}

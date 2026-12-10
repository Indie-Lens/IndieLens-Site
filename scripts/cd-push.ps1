param(
    [Parameter(ValueFromRemainingArguments = $true)]
    [string[]]$GitPushArgs
)

$ErrorActionPreference = "Stop"
$Imagem = "vixusdev/indielens-site:1.0"
$BranchAtual = (git rev-parse --abbrev-ref HEAD).Trim()

$SkipAnterior = $env:SKIP_DOCKER_CD
$env:SKIP_DOCKER_CD = "1"
try {
    Write-Host "[CD] Executando git push ($BranchAtual)..."
    if ($GitPushArgs -and $GitPushArgs.Count -gt 0) {
        & git push @GitPushArgs
    } else {
        & git push
    }
    if ($LASTEXITCODE -ne 0) {
        Write-Error "[CD] Falha no git push (codigo $LASTEXITCODE). Build Docker cancelado."
        exit $LASTEXITCODE
    }
}
finally {
    if ($null -eq $SkipAnterior) {
        Remove-Item Env:SKIP_DOCKER_CD -ErrorAction SilentlyContinue
    } else {
        $env:SKIP_DOCKER_CD = $SkipAnterior
    }
}

if ($BranchAtual -ne "develop") {
    Write-Host "[CD] Branch atual e '$BranchAtual' (CD Docker configurado apenas para 'develop'). Finalizado."
    exit 0
}

Write-Host "[CD] Push da branch 'develop' concluido. Iniciando build e push de $Imagem..."

& docker build -t $Imagem .
if ($LASTEXITCODE -ne 0) {
    Write-Error "[CD] Falha ao executar docker build."
    exit $LASTEXITCODE
}

& docker push $Imagem
if ($LASTEXITCODE -ne 0) {
    Write-Error "[CD] Falha ao executar docker push. Verifique o docker login."
    exit $LASTEXITCODE
}

Write-Host "[CD] Alteracoes publicadas no Git e no Docker Hub ($Imagem)."

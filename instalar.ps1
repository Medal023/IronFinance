# IronFinance - instalador Windows. Nao execute como administrador por padrao.
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
Set-Location $PSScriptRoot
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
function Step([string]$message) { Write-Host "`n==> $message" -ForegroundColor Cyan }
function Run([string]$exe, [string[]]$arguments) {
    & $exe @arguments
    if ($LASTEXITCODE -ne 0) { throw "$exe falhou (codigo $LASTEXITCODE)." }
}
function Refresh-Path {
    $env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User') + ';' + $env:Path
}
function Ensure([string]$exe, [string]$package) {
    if (-not (Get-Command $exe -ErrorAction SilentlyContinue)) {
        if (-not (Get-Command winget.exe -ErrorAction SilentlyContinue)) { throw "Instale $package; winget indisponivel." }
        Run 'winget.exe' @('install','--id',$package,'--exact','--source','winget','--accept-package-agreements','--accept-source-agreements')
        Refresh-Path
        if (-not (Get-Command $exe -ErrorAction SilentlyContinue)) { throw "Reabra INSTALAR.cmd para carregar o PATH de $exe." }
    }
}
function GhJson([string[]]$arguments) {
    $raw = & gh @arguments
    if ($LASTEXITCODE -ne 0) { throw 'Falha na API do GitHub.' }
    return ($raw | Out-String | ConvertFrom-Json)
}
function Secret([string]$prompt) {
    $s = Read-Host $prompt -AsSecureString
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
    try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr); $s.Dispose() }
}
function Supa([string]$method,[string]$path,$body=$null) {
    $params = @{Method=$method;Uri="https://api.supabase.com/v1/$path";Headers=@{Authorization="Bearer $script:token"};TimeoutSec=90;ErrorAction='Stop'}
    if ($null -ne $body) { $params.ContentType='application/json'; $params.Body=($body | ConvertTo-Json -Depth 10 -Compress) }
    try { Invoke-RestMethod @params }
    catch { $code='rede/permissao'; if ($_.Exception.Response) { $code=[int]$_.Exception.Response.StatusCode }; throw "Supabase: $method $path falhou ($code). Confira permissao, plano e disponibilidade." }
}
try {
    Write-Host 'IronFinance | instalacao automatizada v0.0.2' -ForegroundColor Cyan
    Write-Host 'O codigo sera PUBLICO no GitHub. Nenhum dado financeiro ou token administrativo sera publicado.'
    if ((Read-Host 'Confirma criar/publicar o repositorio publico Medal023/IronFinance e configurar o Supabase? (SIM)') -cne 'SIM') { throw 'Operacao cancelada.' }
    Step 'Verificando dependencias'
    Ensure 'git.exe' 'Git.Git'
    Ensure 'gh.exe' 'GitHub.cli'
    Ensure 'node.exe' 'OpenJS.NodeJS.LTS'
    if ([int]((& node -p 'process.versions.node.split(".")[0]') | Select-Object -First 1) -lt 22) { throw 'Atualize Node.js para 22 LTS ou superior e execute novamente.' }
    Step 'Autenticando GitHub'
    & gh auth status --hostname github.com
    if ($LASTEXITCODE -ne 0) { Run 'gh' @('auth','login','--hostname','github.com','--git-protocol','https','--web','--scopes','workflow') }
    $owner=(GhJson @('api','user')).login
    if ($owner -ine 'Medal023') { throw 'Conta diferente de Medal023. Troque a conta com gh auth switch ou gh auth login.' }
    Run 'gh' @('auth','setup-git','--hostname','github.com')
    $repo="$owner/IronFinance"
    $site="https://$($owner.ToLowerInvariant()).github.io/IronFinance/"
    Step 'Testando codigo antes de criar recursos na nuvem'
    if (Test-Path 'package-lock.json') { Run 'npm.cmd' @('ci','--no-audit','--no-fund') } else { Run 'npm.cmd' @('install','--no-audit','--no-fund') }
    Run 'npm.cmd' @('test')
    Run 'npm.cmd' @('run','build')
    Step 'Autenticando Supabase (token fica apenas na memoria deste processo)'
    Start-Process 'https://supabase.com/dashboard/account/tokens'
    $script:token=Secret 'Cole aqui o token de acesso Supabase (nao a chave do projeto)'
    if ([string]::IsNullOrWhiteSpace($script:token)) { throw 'Token nao informado.' }
    $orgs=@(Supa 'GET' 'organizations')
    if ($orgs.Count -eq 0) { throw 'Crie uma organizacao Free no painel Supabase e execute novamente.' }
    for ($i=0;$i -lt $orgs.Count;$i++) { Write-Host "$($i+1) - $($orgs[$i].name)" }
    $choice=Read-Host 'Numero da organizacao Free dedicada ao projeto'
    if ($choice -notmatch '^\d+$' -or [int]$choice -lt 1 -or [int]$choice -gt $orgs.Count) { throw 'Organizacao invalida.' }
    $org=$orgs[[int]$choice-1]
    $slug=if ($org.PSObject.Properties['slug']) {$org.slug} else {$org.id}
    $projects=@(Supa 'GET' 'projects' | Where-Object { $_.name -eq 'IronFinance' -and (($_.PSObject.Properties['organization_slug'] -and $_.organization_slug -eq $slug) -or ($_.PSObject.Properties['organization_id'] -and $_.organization_id -eq $org.id)) })
    if ($projects.Count -gt 1) { throw 'Mais de um projeto IronFinance encontrado. Resolva a duplicidade no painel.' }
    if ($projects.Count -eq 0) {
        Write-Host 'Criacao na organizacao selecionada. O plano e o limite de recursos sao definidos pelo Supabase.'
        if ((Read-Host 'Confirma que a organizacao e Free e tem vaga gratuita? (SIM)') -cne 'SIM') { throw 'Criacao cancelada.' }
        $pass=Secret 'Defina uma senha forte do banco (minimo 16 caracteres; guarde no seu gerenciador)'
        if ($pass.Length -lt 16) { throw 'Senha muito curta.' }
        try { $project=Supa 'POST' 'projects' @{name='IronFinance';organization_slug=$slug;db_pass=$pass;plan='free';region='sa-east-1'} }
        finally { $pass=$null }
    } else {
        $project=$projects[0]
        if ((Read-Host 'Projeto IronFinance encontrado. Confirma que e dedicado a este sistema? (SIM)') -cne 'SIM') { throw 'Projeto existente nao autorizado.' }
    }
    $ref=if ($project.PSObject.Properties['ref']) {$project.ref} else {$project.id}
    if ($ref -notmatch '^[a-z]{20}$') { throw 'Referencia de projeto invalida.' }
    Step "Aguardando disponibilidade do banco $ref"
    $ready=$false
    for ($i=0;$i -lt 90;$i++) {
        $p=Supa 'GET' "projects/$ref"
        if ($p.status -eq 'ACTIVE_HEALTHY') { $ready=$true; break }
        if ($p.status -in @('INIT_FAILED','REMOVED','INACTIVE','RESTORE_FAILED')) { throw "Projeto indisponivel: $($p.status). Confira o painel." }
        Start-Sleep -Seconds 10
    }
    if (-not $ready) { throw 'Banco ainda nao ficou disponivel. Execute novamente para retomar.' }
    Step 'Aplicando migracao inicial com protecao contra sobrescrita'
    $check=@(Supa 'POST' "projects/$ref/database/query" @{query="select to_regclass('public.transactions') is not null as present, obj_description(to_regclass('public.transactions'),'pg_class') as marker;"})
    if ($check.Count -ne 1) { throw 'Nao foi possivel verificar a migracao.' }
    if (-not $check[0].present) {
        $sql=Get-Content 'supabase/migrations/0001_initial.sql' -Raw
        $sql=$sql -replace '(?im)^commit;\s*$', "comment on table public.transactions is 'IronFinance:0001';`ncommit;"
        $null=Supa 'POST' "projects/$ref/database/query" @{query=$sql}
    } elseif ($check[0].marker -ne 'IronFinance:0001') { throw 'Tabela transactions ja existente sem marcador do instalador. Nao sera alterada.' }
    $rls=@(Supa 'POST' "projects/$ref/database/query" @{query="select c.relrowsecurity as enabled, (select count(*) from pg_policies where schemaname='public' and tablename='transactions' and policyname in ('transactions_select_own','transactions_insert_own','transactions_update_own','transactions_delete_own')) as policies, (select count(*) from pg_policies where schemaname='public' and tablename='transactions') as total from pg_class c where c.oid='public.transactions'::regclass;"})
    if ($rls.Count -ne 1 -or -not $rls[0].enabled -or [int]$rls[0].policies -ne 4 -or [int]$rls[0].total -ne 4) { throw 'Validacao estrutural RLS falhou. Nao publique dados reais.' }
    $null=Supa 'PATCH' "projects/$ref/config/auth" @{site_url=$site;uri_allow_list="$site,http://localhost:5173/";external_email_enabled=$true;mailer_autoconfirm=$false;disable_signup=$false;external_anonymous_users_enabled=$false}
    $keys=@(Supa 'GET' "projects/$ref/api-keys?reveal=true" | Where-Object { $_.PSObject.Properties['api_key'] -and $_.api_key -like 'sb_publishable_*' })
    if ($keys.Count -eq 0) {
        $key=Supa 'POST' "projects/$ref/api-keys?reveal=true" @{name='ironfinance-web';type='publishable'}
        $pub=$key.api_key
    } else { $pub=$keys[0].api_key }
    if ($pub -notmatch '^sb_publishable_[A-Za-z0-9_-]+$') { throw 'Chave publicavel invalida. Nao sera enviada ao GitHub.' }
    $url="https://$ref.supabase.co"
    $script:token=$null; $keys=$null
    @("VITE_SUPABASE_URL=$url","VITE_SUPABASE_PUBLISHABLE_KEY=$pub") | Set-Content '.env.local' -Encoding ascii
    Step 'Compilando com banco configurado'
    Run 'npm.cmd' @('run','build')
    Step 'Preparando repositorio Git'
    if (-not (Test-Path '.git')) { Run 'git' @('init','-b','main') }
    $branch=(& git branch --show-current | Out-String).Trim()
    if ($branch -ne 'main') { throw 'A instalacao exige a branch main. Nenhuma branch sera sobrescrita.' }
    $existingRemote=(& git remote | Out-String).Trim().Split("`n") | ForEach-Object {$_.Trim()}
    if ($existingRemote -contains 'origin') {
        $origin=(& git remote get-url origin | Out-String).Trim()
        if ($origin -ine "https://github.com/$repo.git" -and $origin -ine "https://github.com/$repo") { throw 'Origin diferente do repositorio esperado.' }
    } else { Run 'git' @('remote','add','origin',"https://github.com/$repo.git") }
    # Apenas os arquivos conhecidos do pacote e o lockfile sao incluidos; nada de git add .
    $paths=@('.github','src','supabase/migrations','tests','.env.example','.gitignore','index.html','package.json','package-lock.json','tsconfig.json','vite.config.ts','README.md','CHANGELOG.md','TEST-RESULTS.txt','INSTALAR.cmd','instalar.ps1','AUTOMACAO.md')
    Run 'git' (@('add','--')+$paths)
    $staged=@(& git diff --cached --name-only)
    foreach($file in $staged) { if ($file -match '(^|/)(\.env($|\.(?!example$))|node_modules|dist|\.temp)(/|$)') { throw 'Arquivo local indevido no stage. Revise o git antes de publicar.' } }
    & git diff --cached --quiet
    if ($LASTEXITCODE -eq 1) { Run 'git' @('-c','user.name=IronFinance Installer','-c','user.email=173014646+Medal023@users.noreply.github.com','commit','-m','feat: IronFinance v0.0.2 com instalador') }
    elseif ($LASTEXITCODE -ne 0) { throw 'Falha ao verificar stage.' }
    & gh repo view $repo --json nameWithOwner 2>$null | Out-Null
    if ($LASTEXITCODE -ne 0) { Run 'gh' @('repo','create',$repo,'--public','--description','IronFinance - controle financeiro multiusuario') }
    $info=GhJson @('api',"repos/$repo")
    if ($info.private) { throw 'Repositorio privado existente. Nao sera convertido para publico automaticamente.' }
    $remoteHeads=@(& git ls-remote --heads origin)
    if ($LASTEXITCODE -ne 0) { throw 'Nao foi possivel verificar o repositorio remoto.' }
    if ($remoteHeads.Count -gt 0) {
        if (-not ($remoteHeads -match 'refs/heads/main$')) { throw 'Repositorio existente sem main. Nao sera alterado.' }
        Run 'git' @('fetch','origin','main')
        & git merge-base --is-ancestor origin/main HEAD
        if ($LASTEXITCODE -ne 0) { throw 'Repositorio remoto possui historico diferente. Nenhum push forcado sera realizado.' }
    }
    Step 'Configurando variaveis publicaveis e enviando codigo'
    Run 'gh' @('variable','set','VITE_SUPABASE_URL','--body',$url,'--repo',$repo)
    Run 'gh' @('variable','set','VITE_SUPABASE_PUBLISHABLE_KEY','--body',$pub,'--repo',$repo)
    Run 'git' @('push','-u','origin','main')
    Step 'Ativando GitHub Pages com GitHub Actions'
    & gh api "repos/$repo/pages" 2>$null | Out-Null
    if ($LASTEXITCODE -ne 0) { Run 'gh' @('api','--method','POST',"repos/$repo/pages",'-f','build_type=workflow') }
    else { Run 'gh' @('api','--method','PUT',"repos/$repo/pages",'-f','build_type=workflow') }
    # O primeiro push pode disparar um workflow antes de Pages estar ativo. Dispara novamente.
    $dispatched=$false
    for ($i=0;$i -lt 12;$i++) {
        & gh workflow run pages.yml --repo $repo --ref main
        if ($LASTEXITCODE -eq 0) { $dispatched=$true;break }
        Start-Sleep -Seconds 5
    }
    if (-not $dispatched) { throw 'Pages configurado, mas nao foi possivel disparar o workflow.' }
    Step 'Aguardando resultado do workflow'
    $run=$null
    for ($i=0;$i -lt 24;$i++) {
        $runs=@(GhJson @('run','list','--repo',$repo,'--workflow','pages.yml','--event','workflow_dispatch','--branch','main','--limit','1','--json','databaseId,headSha'))
        $head=(& git rev-parse HEAD | Out-String).Trim()
        if ($runs.Count -gt 0 -and $runs[0].headSha -eq $head) { $run=$runs[0];break }
        Start-Sleep -Seconds 5
    }
    if ($null -eq $run) { throw "Workflow solicitado, mas nao localizado. Confira https://github.com/$repo/actions." }
    Run 'gh' @('run','watch',[string]$run.databaseId,'--repo',$repo,'--exit-status','--interval','10')
    $pages=GhJson @('api',"repos/$repo/pages")
    Write-Host "`nPublicacao concluida pelo workflow: $($pages.html_url)" -ForegroundColor Green
    Write-Host 'Antes de inserir dados reais, valide login, confirmacao por e-mail, isolamento entre duas contas e backup.'
    Start-Process $pages.html_url
} catch {
    Write-Host "`nERRO: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host 'Recursos ja criados sao preservados. Corrija a causa e execute novamente. Nenhum recurso sera excluido automaticamente.'
    exit 1
} finally { $script:token=$null; $pass=$null; $keys=$null }

param(
  [Parameter(Mandatory=$true)][ValidateRange(2,2100000000)][int]$VersionCode,
  [Parameter(Mandatory=$true)][string]$VersionName,
  [string]$OtaKeyDirectory = (Join-Path $env:USERPROFILE '.budgetkazpei-ota'),
  [switch]$Deploy
)
$ErrorActionPreference = 'Stop'
function Invoke-Checked {
  param([string]$Exe,[string[]]$Arguments)
  & $Exe @Arguments
  if ($LASTEXITCODE -ne 0) { throw "$Exe failed ($LASTEXITCODE)" }
}
$root = Split-Path -Parent $PSScriptRoot
Push-Location $root
$names = @('VITE_ANDROID_OTA_PUBLIC_KEY','VITE_ANDROID_OTA_NATIVE_VERSION','VITE_ANDROID_OTA_NATIVE_CODE')
$saved = @{}
foreach ($name in $names) { $saved[$name] = [Environment]::GetEnvironmentVariable($name) }
try {
  if ((git branch --show-current) -ne 'android/release-20261211' -or (git status --porcelain --untracked-files=no)) { throw 'Use a clean Android release branch' }
  foreach ($name in @('VITE_SUPABASE_URL','VITE_SUPABASE_ANON_KEY','VITE_RECEIPT_SCANNER_API_URL','VITE_RECEIPT_SCANNER_REQUEST_TIMEOUT_MS')) {
    if (-not [Environment]::GetEnvironmentVariable($name) -and -not (Test-Path '.env.local') -and -not (Test-Path '.env.production.local')) { throw "Missing production configuration: $name" }
  }
  Invoke-Checked npm.cmd @('ci')
  $common = @('--key-dir',$OtaKeyDirectory,'--native-version',$VersionName,'--native-code',"$VersionCode")
  Invoke-Checked node (@('scripts/android-ota-release.mjs','check') + $common)
  $key = & node scripts/android-ota-release.mjs key-info --key-dir $OtaKeyDirectory
  if ($LASTEXITCODE -ne 0) { throw 'OTA key unavailable' }
  $key = $key | ConvertFrom-Json
  $env:VITE_ANDROID_OTA_PUBLIC_KEY = $key.publicSpki
  $env:VITE_ANDROID_OTA_NATIVE_VERSION = $VersionName
  $env:VITE_ANDROID_OTA_NATIVE_CODE = "$VersionCode"
  Invoke-Checked node @('--test','scripts/run-android-ota-tests.mjs')
  Invoke-Checked npm.cmd @('run','test:receipt-scanner-front')
  Invoke-Checked npm.cmd @('run','test:shopping-list-snapshots')
  Invoke-Checked npm.cmd @('run','build')
  Invoke-Checked node (@('scripts/android-ota-release.mjs','package') + $common)
  if ($Deploy) {
    $wrangler = Get-Command wrangler -ErrorAction SilentlyContinue
    if (-not $wrangler) { throw 'Wrangler is not installed; upload only the pages-upload folder via Cloudflare dashboard' }
    Invoke-Checked $wrangler.Source @('pages','deploy',(Join-Path $OtaKeyDirectory 'pages-upload'),'--project-name=budgetkazpei-android-updates','--branch=production')
  }
} finally {
  foreach ($name in $names) { [Environment]::SetEnvironmentVariable($name,$saved[$name]) }
  Pop-Location
}

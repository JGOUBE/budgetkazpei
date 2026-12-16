param(
  [Parameter(Mandatory=$true)][ValidateRange(2,2100000000)][int]$VersionCode,
  [Parameter(Mandatory=$true)][string]$VersionName,
  [Parameter(Mandatory=$true)][string]$Keystore,
  [Parameter(Mandatory=$true)][string]$Alias
)
$ErrorActionPreference = 'Stop'
$studioJava = 'C:\Program Files\Android\Android Studio\jbr'
if (Test-Path (Join-Path $studioJava 'bin\jarsigner.exe')) {
  $env:JAVA_HOME = $studioJava
  $env:Path = (Join-Path $studioJava 'bin') + ';' + $env:Path
}
if (-not (Get-Command jarsigner -ErrorAction SilentlyContinue)) { throw 'Java JDK / jarsigner not found' }
function Invoke-Checked {
  param([string]$Exe,[string[]]$Arguments)
  & $Exe @Arguments
  if ($LASTEXITCODE -ne 0) { throw "$Exe failed ($LASTEXITCODE)" }
}
$root = Split-Path -Parent $PSScriptRoot
$Keystore = (Resolve-Path $Keystore).Path
Push-Location $root
try {
  if ((git branch --show-current) -ne 'android/release-20261211') { throw 'Incorrect release branch' }
  if (git status --porcelain --untracked-files=no) { throw 'Tracked files are modified; use a clean release checkout' }
  foreach ($name in @('VITE_SUPABASE_URL','VITE_SUPABASE_ANON_KEY','VITE_RECEIPT_SCANNER_API_URL','VITE_RECEIPT_SCANNER_REQUEST_TIMEOUT_MS')) {
    if (-not [Environment]::GetEnvironmentVariable($name) -and -not (Test-Path '.env.local') -and -not (Test-Path '.env.production.local')) { throw "Missing production configuration: $name" }
  }
  Invoke-Checked npm.cmd @('ci')
  Invoke-Checked npm.cmd @('run','test:receipt-scanner-front')
  Invoke-Checked npm.cmd @('run','test:shopping-list-snapshots')
  Invoke-Checked npm.cmd @('run','build')
  Invoke-Checked npx.cmd @('cap','sync','android')
  $gradle = Join-Path $root 'android/app/build.gradle'
  $original = [IO.File]::ReadAllText($gradle)
  try {
    $updated = $original -replace '(?m)^\s*versionCode\s+\d+', "        versionCode $VersionCode"
    $updated = $updated -replace '(?m)^\s*versionName\s+"[^"]+"', "        versionName `"$VersionName`""
    [IO.File]::WriteAllText($gradle,$updated,[Text.UTF8Encoding]::new($false))
    Push-Location (Join-Path $root 'android')
    try { Invoke-Checked '.\gradlew.bat' @(':app:clean',':app:bundleRelease') } finally { Pop-Location }
  } finally { [IO.File]::WriteAllText($gradle,$original,[Text.UTF8Encoding]::new($false)) }
  $unsigned = Join-Path $root 'android/app/build/outputs/bundle/release/app-release.aab'
  if (-not (Test-Path $unsigned)) { throw 'AAB not found' }
  $out = Join-Path $root "BudgetKazPei-$VersionName-$VersionCode.aab"
  Invoke-Checked jarsigner @('-keystore',$Keystore,'-signedjar',$out,$unsigned,$Alias)
  Invoke-Checked jarsigner @('-verify',$out)
  Get-FileHash $out -Algorithm SHA256
  Write-Host "Signed AAB: $out"
} finally { Pop-Location }

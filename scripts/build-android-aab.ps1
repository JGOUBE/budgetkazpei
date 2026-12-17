param(
  [Parameter(Mandatory=$true)][ValidateRange(2,2100000000)][int]$VersionCode,
  [Parameter(Mandatory=$true)][string]$VersionName,
  [Parameter(Mandatory=$true)][string]$Keystore,
  [Parameter(Mandatory=$true)][string]$Alias,
  [string]$OtaKeyDirectory = (Join-Path $env:USERPROFILE '.budgetkazpei-ota'),
  [switch]$InitializeOtaKey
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
$names = @('VITE_ANDROID_OTA_PUBLIC_KEY','VITE_ANDROID_OTA_NATIVE_VERSION','VITE_ANDROID_OTA_NATIVE_CODE')
$saved = @{}
foreach ($name in $names) { $saved[$name] = [Environment]::GetEnvironmentVariable($name) }
$configPath = Join-Path $root 'capacitor.config.json'
$originalConfig = [IO.File]::ReadAllText($configPath)
$generated = @{}
foreach ($path in @('android/capacitor.settings.gradle','android/app/capacitor.build.gradle')) {
  $full = Join-Path $root $path
  $generated[$full] = [IO.File]::ReadAllText($full)
}
try {
  if ((git branch --show-current) -ne 'android/release-20261211') { throw 'Incorrect release branch' }
  if (git status --porcelain --untracked-files=no) { throw 'Tracked files are modified; use a clean release checkout' }
  foreach ($name in @('VITE_SUPABASE_URL','VITE_SUPABASE_ANON_KEY','VITE_RECEIPT_SCANNER_API_URL','VITE_RECEIPT_SCANNER_REQUEST_TIMEOUT_MS')) {
    if (-not [Environment]::GetEnvironmentVariable($name) -and -not (Test-Path '.env.local') -and -not (Test-Path '.env.production.local')) { throw "Missing production configuration: $name" }
  }
  $commit = (git rev-parse HEAD).Trim()
  if ($VersionName -notmatch '^\d+\.\d+\.\d+$') { throw 'Invalid version name' }
  Invoke-Checked npm.cmd @('ci')
  $keyArgs = @('scripts/android-ota-release.mjs','key-info','--key-dir',$OtaKeyDirectory)
  if ($InitializeOtaKey) { $keyArgs += '--initialize' }
  $key = & node @keyArgs
  if ($LASTEXITCODE -ne 0) { throw 'OTA key unavailable' }
  $key = $key | ConvertFrom-Json
  $env:VITE_ANDROID_OTA_PUBLIC_KEY = $key.publicSpki
  $env:VITE_ANDROID_OTA_NATIVE_VERSION = $VersionName
  $env:VITE_ANDROID_OTA_NATIVE_CODE = "$VersionCode"
  $config = $originalConfig | ConvertFrom-Json
  $config.plugins.CapacitorUpdater | Add-Member -NotePropertyName publicKey -NotePropertyValue $key.publicPem -Force
  Invoke-Checked node @('--test','scripts/run-android-ota-tests.mjs')
  Invoke-Checked npm.cmd @('run','test:premium-checkout')
  Invoke-Checked npm.cmd @('run','test:receipt-scanner-front')
  Invoke-Checked npm.cmd @('run','test:shopping-list-snapshots')
  Invoke-Checked npm.cmd @('run','build')
  [IO.File]::WriteAllText($configPath,($config | ConvertTo-Json -Depth 20),[Text.UTF8Encoding]::new($false))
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
  Invoke-Checked node @('scripts/android-ota-release.mjs','record-native','--key-dir',$OtaKeyDirectory,'--native-version',$VersionName,'--native-code',"$VersionCode",'--commit',$commit)
  Get-FileHash $out -Algorithm SHA256
  Write-Host "Signed AAB: $out"
} finally {
  [IO.File]::WriteAllText($configPath,$originalConfig,[Text.UTF8Encoding]::new($false))
  foreach ($path in $generated.Keys) { [IO.File]::WriteAllText($path,$generated[$path],[Text.UTF8Encoding]::new($false)) }
  foreach ($name in $names) { [Environment]::SetEnvironmentVariable($name,$saved[$name]) }
  Pop-Location
}


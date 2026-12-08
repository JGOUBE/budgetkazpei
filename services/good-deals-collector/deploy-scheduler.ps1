param(
  [string]$ProjectId = "budgetkazpei",
  [string]$Region = "europe-west9",
  [string]$Location = "europe-west9",
  [string]$JobName = "budgetkazpei-good-deals-collector",
  [string]$SchedulerName = "budgetkazpei-good-deals-collector-schedule",
  [string]$SchedulerServiceAccount = "budgetkazpei-good-deals-scheduler@$ProjectId.iam.gserviceaccount.com"
)

$ErrorActionPreference = "Stop"

# Politique BudgetKazPei : aucune collecte ne doit engendrer de frais.
# Cloud Build, Cloud Run, Artifact Registry et Scheduler peuvent etre factures.
# Un dry-run applicatif ne rend pas les ressources cloud gratuites.
throw "Deploiement cloud suspendu : garantie de cout nul non verifiee. Utiliser une collecte locale sans service payant."

$activeProject = gcloud config get-value project 2>$null
if ($activeProject -ne $ProjectId) {
  throw "Projet Google Cloud actif inattendu: '$activeProject'. Attendu: '$ProjectId'."
}

Write-Host "Verification du compte de service Scheduler..."
gcloud iam service-accounts describe $SchedulerServiceAccount --project $ProjectId 1>$null 2>$null
if ($LASTEXITCODE -ne 0) {
  gcloud iam service-accounts create ($SchedulerServiceAccount.Split("@")[0]) --display-name "BudgetKazPei Good Deals Scheduler" --project $ProjectId
  if ($LASTEXITCODE -ne 0) { throw "Echec de creation du compte Scheduler." }
}

gcloud projects add-iam-policy-binding $ProjectId `
  --member "serviceAccount:$SchedulerServiceAccount" `
  --role "roles/run.invoker" `
  --quiet
if ($LASTEXITCODE -ne 0) { throw "Echec de configuration des droits Scheduler." }

$jobUri = "https://$Region-run.googleapis.com/apis/run.googleapis.com/v1/namespaces/$ProjectId/jobs/${JobName}:run"

Write-Host "Creation ou mise a jour du Cloud Scheduler $SchedulerName"
gcloud scheduler jobs describe $SchedulerName --location $Location --project $ProjectId 1>$null 2>$null
if ($LASTEXITCODE -eq 0) {
  gcloud scheduler jobs update http $SchedulerName `
    --project $ProjectId `
    --location $Location `
    --schedule "30 5 * * *" `
    --time-zone "Indian/Reunion" `
    --uri $jobUri `
    --http-method POST `
    --oauth-service-account-email $SchedulerServiceAccount `
    --oauth-token-scope "https://www.googleapis.com/auth/cloud-platform"
}
else {
  gcloud scheduler jobs create http $SchedulerName `
    --project $ProjectId `
    --location $Location `
    --schedule "30 5 * * *" `
    --time-zone "Indian/Reunion" `
    --uri $jobUri `
    --http-method POST `
    --oauth-service-account-email $SchedulerServiceAccount `
    --oauth-token-scope "https://www.googleapis.com/auth/cloud-platform"
}

if ($LASTEXITCODE -ne 0) { throw "Echec de configuration du Cloud Scheduler." }
Write-Host "Verification de la cible et de l etat du Scheduler..."
$job = gcloud scheduler jobs describe $SchedulerName --location $Location --project $ProjectId --format=json | ConvertFrom-Json
if ($LASTEXITCODE -ne 0 -or -not $job) { throw "Impossible de verifier le Scheduler." }
if ($job.httpTarget.uri -ne $jobUri) { throw "Cible Scheduler incorrecte." }
if ($job.state -ne "ENABLED") { throw "Scheduler non actif ($($job.state)). Verifier et reprendre le job explicitement." }
Write-Host "Scheduler actif, cible verifiee : $jobUri"

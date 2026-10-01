<#
Creates the two AI Champion Hub lists on the AIProject site, signed in as YOU (delegated, interactive, MFA).
The bridge app cannot create lists: that needs Sites.Manage.All, which it does not hold. Item reads and writes work without it.
Run once. Safe to re-run: it skips lists that already exist and never deletes anything.
  powershell -ExecutionPolicy Bypass -File .\Create-HubLists.ps1
Then seed the rows:  python provision.py --apply --seed
#>
$ErrorActionPreference = 'Stop'
Import-Module Microsoft.Graph.Authentication
Connect-MgGraph -Scopes 'Sites.Manage.All' -UseDeviceAuthentication -NoWelcome | Out-Null

$site = Invoke-MgGraphRequest -Method GET -Uri 'https://graph.microsoft.com/v1.0/sites/11302018.sharepoint.com:/sites/AIProject'
Write-Host "Site: $($site.webUrl)"

function Text($n, $multi = $false) { if ($multi) { @{ name = $n; text = @{ allowMultipleLines = $true } } } else { @{ name = $n; text = @{} } } }
function Choice($n, $opts) { @{ name = $n; choice = @{ choices = $opts; displayAs = 'dropDownMenu' } } }

$lists = @(
  @{ name = 'Champion Use Cases'; columns = @(
      (Text 'Champions'), (Text 'Department'), (Text 'BusinessUnit'),
      (Choice 'Status' @('Plausible', 'Potential')),
      (Text 'Types'), (Text 'Tool'), (Text 'Evidence' $true), (Text 'Risk'), (Text 'NextStep' $true),
      (Choice 'DataClass' @('Public', 'Internal', 'Confidential', 'Restricted', 'Not recorded'))) },
  @{ name = 'Champion Follow-ups'; columns = @(
      (Text 'Owner'), @{ name = 'Due'; dateTime = @{ format = 'dateOnly' } },
      (Choice 'Status' @('Open', 'Done')), (Text 'Related')) }
)

foreach ($l in $lists) {
  $q = [uri]::EscapeDataString("displayName eq '$($l.name)'")
  $found = Invoke-MgGraphRequest -Method GET -Uri "https://graph.microsoft.com/v1.0/sites/$($site.id)/lists?`$filter=$q&`$select=id,displayName"
  if ($found.value.Count -gt 0) { Write-Host "[exists]  $($l.name)"; continue }
  $body = @{ displayName = $l.name; columns = $l.columns; list = @{ template = 'genericList' } } | ConvertTo-Json -Depth 8
  Invoke-MgGraphRequest -Method POST -Uri "https://graph.microsoft.com/v1.0/sites/$($site.id)/lists" -Body $body -ContentType 'application/json' | Out-Null
  Write-Host "[created] $($l.name)"
}
Disconnect-MgGraph | Out-Null
Write-Host 'Done. Next: python provision.py --apply --seed'

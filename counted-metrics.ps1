# Counted Copilot metrics only. No baselines, no value model, no derived hours.
$f = "C:/Users/awashington/Downloads/Copilot_dashboard_metric_Sep17_2026_0824Hours.csv"
$all = Import-Csv $f

$seen = @{}; $rows = @()
foreach ($r in $all) {
    $k = "$($r.PersonId)|$($r.MetricDate)"
    if (-not $seen.ContainsKey($k)) { $seen[$k] = $true; $rows += $r }
}
Write-Host "Unique user-weeks: $($rows.Count)"

$COLS = @(
  'Copilot Chat prompts submitted',
  'Copilot actions taken in Excel',
  'Copilot actions taken in Word',
  'Copilot actions taken in Powerpoint',
  'Copilot actions taken in Teams',
  'Copilot actions taken in Outlook',
  'Copilot actions taken in Microsoft 365 Copilot app',
  'Copilot actions taken in Edge',
  'Copilot actions taken in OneNote',
  'Total emails sent using Copilot in Outlook',
  'Total meetings summarized or recapped by Copilot',
  'Total Copilot actions taken'
)

Write-Host ""
Write-Host "=== COUNTED VOLUME (Mar 8 - Sep 6, 2026) ==="
$vol = @{}
foreach ($c in $COLS) {
    $s = 0; $usersWith = 0
    $byUser = @{}
    foreach ($r in $rows) {
        $v = 0; [void][int]::TryParse($r.$c, [ref]$v)
        $s += $v
        if ($v -gt 0) { $byUser[$r.PersonId] = $true }
    }
    $vol[$c] = @{ Total = $s; Users = $byUser.Count }
    Write-Host ("{0,-52} {1,8}  ({2} users)" -f $c, $s, $byUser.Count)
}

# per-user active weeks + org, for maturity and dept table
$u = @{}
foreach ($r in $rows) {
    $id = $r.PersonId
    if (-not $u.ContainsKey($id)) { $u[$id] = [PSCustomObject]@{ Org=$r.Organization; Weeks=0; Actions=0 } }
    if ([string]::IsNullOrWhiteSpace($u[$id].Org) -and -not [string]::IsNullOrWhiteSpace($r.Organization)) {
        $u[$id].Org = $r.Organization
    }
    $tot = 0; [void][int]::TryParse($r.'Total Copilot actions taken', [ref]$tot)
    $chat = 0; [void][int]::TryParse($r.'Copilot Chat prompts submitted', [ref]$chat)
    $u[$id].Actions += ($tot + $chat)
    if (($tot + $chat) -gt 0) { $u[$id].Weeks++ }
}
$people = $u.Values
$active = $people | Where-Object { $_.Weeks -gt 0 }

Write-Host ""
Write-Host "=== REACH ==="
Write-Host "People in export:     $($people.Count)"
Write-Host "Ever active:          $($active.Count)"
Write-Host "Never active:         $(($people | Where-Object {$_.Weeks -eq 0}).Count)"
Write-Host "Weeks in window:      $((($rows | Select-Object -ExpandProperty MetricDate -Unique)).Count)"

Write-Host ""
Write-Host "=== ENGAGEMENT (of $($active.Count) active) ==="
$sortedW = $active | Sort-Object Weeks
Write-Host "Median active weeks:  $($sortedW[[int]($active.Count/2)].Weeks) of 27"
Write-Host "Sustained (12+ wks):  $(($active | Where-Object {$_.Weeks -ge 12}).Count)"
Write-Host "Intermittent (4-11):  $(($active | Where-Object {$_.Weeks -ge 4 -and $_.Weeks -lt 12}).Count)"
Write-Host "Trial only (1-3):     $(($active | Where-Object {$_.Weeks -lt 4}).Count)"

Write-Host ""
Write-Host "=== WEEKLY ACTIVE SERIES ==="
$wk = @{}
foreach ($r in $rows) {
    $d = $r.MetricDate
    if (-not $wk.ContainsKey($d)) { $wk[$d] = 0 }
    $tot = 0; [void][int]::TryParse($r.'Total Copilot actions taken', [ref]$tot)
    $chat = 0; [void][int]::TryParse($r.'Copilot Chat prompts submitted', [ref]$chat)
    if (($tot + $chat) -gt 0) { $wk[$d]++ }
}
$ws = $wk.GetEnumerator() | Sort-Object { [datetime]$_.Key }
Write-Host "labels: [$((($ws | ForEach-Object { '"' + ([datetime]$_.Key).ToString('MMM d') + '"' }) -join ','))]"
Write-Host "active: [$((($ws | ForEach-Object { $_.Value }) -join ','))]"

Write-Host ""
Write-Host "=== TOP DEPARTMENTS BY ACTIVE USERS ==="
$byOrg = $people | Group-Object Org | ForEach-Object {
    $a = ($_.Group | Where-Object { $_.Weeks -gt 0 })
    [PSCustomObject]@{
        Dept    = if ([string]::IsNullOrWhiteSpace($_.Name)) { "(unassigned)" } else { $_.Name }
        People  = $_.Count
        Active  = $a.Count
        Rate    = if ($_.Count) { [math]::Round($a.Count/$_.Count*100,1) } else { 0 }
        Actions = ($_.Group | Measure-Object Actions -Sum).Sum
        MedWks  = if ($a.Count) { ($a | Sort-Object Weeks)[[int]($a.Count/2)].Weeks } else { 0 }
    }
}
$byOrg | Where-Object { $_.Active -gt 0 } | Sort-Object Active -Descending | Format-Table -AutoSize
$byOrg | Sort-Object Active -Descending |
  Export-Csv "C:/Users/awashington/my-agent/ValueLens-Real-Data/counted_org_summary.csv" -NoTypeInformation -Encoding UTF8
Write-Host "Written: ValueLens-Real-Data/counted_org_summary.csv"

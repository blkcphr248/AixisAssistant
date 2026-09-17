$DOWNLOADS = "C:/Users/awashington/Downloads"
$FILES = @(
    "$DOWNLOADS/Copilot_dashboard_metric_Sep17_2026_0825Hours (1).csv",
    "$DOWNLOADS/Copilot_dashboard_metric_Sep17_2026_0825Hours.csv",
    "$DOWNLOADS/Copilot_dashboard_metric_Sep17_2026_0824Hours.csv"
)

Write-Host "=== FILE CHECK ==="
foreach ($f in $FILES) {
    if (Test-Path $f) {
        $h = (Get-FileHash $f -Algorithm MD5).Hash
        $n = (Import-Csv $f).Count
        Write-Host "$(Split-Path $f -Leaf)"
        Write-Host "   rows=$n  md5=$h"
    }
}

$all = @()
foreach ($f in $FILES) { if (Test-Path $f) { $all += Import-Csv $f } }
$seen = @{}; $rows = @()
foreach ($r in $all) {
    $k = "$($r.PersonId)|$($r.MetricDate)"
    if (-not $seen.ContainsKey($k)) { $seen[$k] = $true; $rows += $r }
}
Write-Host ""
Write-Host "Rows loaded (3 files): $($all.Count)"
Write-Host "Unique user-weeks:     $($rows.Count)"
Write-Host "Duplicate rows dropped:$($all.Count - $rows.Count)"

$BASE = @{ Chat=15; Code=45; Meet=60; Mail=20 }

$u = @{}
foreach ($r in $rows) {
    $id = $r.PersonId
    if (-not $u.ContainsKey($id)) {
        $u[$id] = [PSCustomObject]@{
            Id=$id; Org=$r.Organization; Weeks=0; Minutes=0
            Chat=0; Code=0; Meet=0; Mail=0
        }
    }
    if ([string]::IsNullOrWhiteSpace($u[$id].Org) -and -not [string]::IsNullOrWhiteSpace($r.Organization)) {
        $u[$id].Org = $r.Organization
    }

    $chat=[int]$r.'Copilot Chat prompts submitted'
    $xl=[int]$r.'Copilot actions taken in Excel'; $wd=[int]$r.'Copilot actions taken in Word'
    $pp=[int]$r.'Copilot actions taken in Powerpoint'; $tm=[int]$r.'Copilot actions taken in Teams'
    $ol=[int]$r.'Copilot actions taken in Outlook'
    $meet=[int]$r.'Meeting hours summarized by Copilot in Teams'
    $mail=[int]$r.'Total emails sent using Copilot in Outlook'

    if (($chat+$xl+$wd+$pp+$tm+$ol) -gt 0) { $u[$id].Weeks++ }
    $m=0
    if ($chat -gt 0) { $m+=$BASE.Chat; $u[$id].Chat=1 }
    if (($xl+$wd+$pp) -gt 0) { $m+=$BASE.Code; $u[$id].Code=1 }
    if ($meet -gt 0) { $m+=$BASE.Meet; $u[$id].Meet=1 }
    if ($mail -gt 0) { $m+=$BASE.Mail; $u[$id].Mail=1 }
    $u[$id].Minutes += $m
}

$people = $u.Values
$active = $people | Where-Object { $_.Weeks -gt 0 }

Write-Host ""
Write-Host "=== CORRECTED HEADLINE ==="
Write-Host "People in export:      $($people.Count)"
Write-Host "Ever took an action:   $($active.Count)"
Write-Host "Never took an action:  $(($people | Where-Object { $_.Weeks -eq 0 }).Count)"
$th = ($people | Measure-Object Minutes -Sum).Sum / 60
Write-Host "Total hours saved:     $([math]::Round($th,1))"
Write-Host "Total assisted value:  `$$([math]::Round($th*85,0))"
Write-Host "Value per active user: `$$([math]::Round($th*85/$active.Count,0))"

Write-Host ""
Write-Host "=== MATURITY (of $($active.Count) active) ==="
$pw = ($active | Where-Object { $_.Weeks -ge 12 }).Count
$dv = ($active | Where-Object { $_.Weeks -ge 4 -and $_.Weeks -lt 12 }).Count
$bg = ($active | Where-Object { $_.Weeks -lt 4 }).Count
Write-Host "Power (12+ wks of 27): $pw"
Write-Host "Developing (4-11):     $dv"
Write-Host "Beginner (1-3):        $bg"
Write-Host "Median weeks active:   $(($active | Sort-Object Weeks)[[int]($active.Count/2)].Weeks)"

Write-Host ""
Write-Host "=== BEHAVIOUR REACH (of $($active.Count) active) ==="
Write-Host "Chat:        $(($active | Where-Object {$_.Chat -eq 1}).Count)"
Write-Host "Code assist: $(($active | Where-Object {$_.Code -eq 1}).Count)"
Write-Host "Meetings:    $(($active | Where-Object {$_.Meet -eq 1}).Count)"
Write-Host "Email:       $(($active | Where-Object {$_.Mail -eq 1}).Count)"

Write-Host ""
Write-Host "=== TOP 15 DEPARTMENTS (corrected) ==="
$byOrg = $people | Group-Object Org | ForEach-Object {
    $g = $_.Group
    $a = ($g | Where-Object { $_.Weeks -gt 0 })
    $hrs = ($g | Measure-Object Minutes -Sum).Sum / 60
    [PSCustomObject]@{
        Dept   = if ([string]::IsNullOrWhiteSpace($_.Name)) { "(unassigned)" } else { $_.Name }
        People = $_.Count
        Active = $a.Count
        Rate   = if ($_.Count) { [math]::Round($a.Count/$_.Count*100,1) } else { 0 }
        Hours  = [math]::Round($hrs,1)
        Value  = [math]::Round($hrs*85,0)
    }
}
$byOrg | Sort-Object Value -Descending | Select-Object -First 15 | Format-Table -AutoSize

Write-Host "Departments with >=1 active: $(($byOrg | Where-Object {$_.Active -gt 0}).Count) of $($byOrg.Count)"

$byOrg | Sort-Object Value -Descending |
  Export-Csv "C:/Users/awashington/my-agent/ValueLens-Real-Data/corrected_org_summary.csv" -NoTypeInformation -Encoding UTF8
Write-Host ""
Write-Host "Written: ValueLens-Real-Data/corrected_org_summary.csv"

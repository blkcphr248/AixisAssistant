$DOWNLOADS = "C:/Users/awashington/Downloads"
$FILES = @(
    "$DOWNLOADS/Copilot_dashboard_metric_Sep17_2026_0825Hours (1).csv",
    "$DOWNLOADS/Copilot_dashboard_metric_Sep17_2026_0825Hours.csv",
    "$DOWNLOADS/Copilot_dashboard_metric_Sep17_2026_0824Hours.csv"
)

$all = @()
foreach ($f in $FILES) { if (Test-Path $f) { $all += Import-Csv $f } }

$seen = @{}
$rows = @()
foreach ($r in $all) {
    $k = "$($r.PersonId)|$($r.MetricDate)"
    if (-not $seen.ContainsKey($k)) { $seen[$k] = $true; $rows += $r }
}

$BASE = @{ Chat = 15; Code = 45; Meet = 60; Mail = 20 }

# --- per user-week, correct method ---
$weeks = @{}
$perUserWeeks = @{}
$grandMinutes = 0

foreach ($r in $rows) {
    $d = $r.MetricDate
    if (-not $weeks.ContainsKey($d)) {
        $weeks[$d] = [PSCustomObject]@{ Date = $d; Users = 0; Minutes = 0 }
    }

    $chat = [int]$r.'Copilot Chat prompts submitted'
    $xl   = [int]$r.'Copilot actions taken in Excel'
    $wd   = [int]$r.'Copilot actions taken in Word'
    $pp   = [int]$r.'Copilot actions taken in Powerpoint'
    $tm   = [int]$r.'Copilot actions taken in Teams'
    $ol   = [int]$r.'Copilot actions taken in Outlook'
    $meet = [int]$r.'Meeting hours summarized by Copilot in Teams'
    $mail = [int]$r.'Total emails sent using Copilot in Outlook'

    if (($chat + $xl + $wd + $pp + $tm + $ol) -gt 0) {
        $weeks[$d].Users++
        if (-not $perUserWeeks.ContainsKey($r.PersonId)) { $perUserWeeks[$r.PersonId] = 0 }
        $perUserWeeks[$r.PersonId]++
    }

    $m = 0
    if ($chat -gt 0) { $m += $BASE.Chat }
    if (($xl + $wd + $pp) -gt 0) { $m += $BASE.Code }
    if ($meet -gt 0) { $m += $BASE.Meet }
    if ($mail -gt 0) { $m += $BASE.Mail }
    $weeks[$d].Minutes += $m
    $grandMinutes += $m
}

$sorted = $weeks.Values | Sort-Object { [datetime]$_.Date }

Write-Host "Unique user-weeks:     $($rows.Count)"
Write-Host "Distinct active users: $($perUserWeeks.Count)"
Write-Host "Week buckets:          $($sorted.Count)"
Write-Host "Date range:            $($sorted[0].Date)  ..  $($sorted[-1].Date)"
$span = ([datetime]$sorted[-1].Date - [datetime]$sorted[0].Date).Days
Write-Host "Span (days):           $span"
Write-Host ""
Write-Host "CORRECT total hours:   $([math]::Round($grandMinutes/60,1))"
Write-Host "CORRECT total value:   `$$([math]::Round($grandMinutes/60*85,0))"
Write-Host ""

# --- reproduce the OLD (buggy) per-user method for comparison ---
$userBeh = @{}
foreach ($r in $rows) {
    $id = $r.PersonId
    if (-not $userBeh.ContainsKey($id)) {
        $userBeh[$id] = @{ Chat=0; Code=0; Meet=0; Mail=0; Weeks=0 }
    }
    $chat = [int]$r.'Copilot Chat prompts submitted'
    $xl=[int]$r.'Copilot actions taken in Excel'; $wd=[int]$r.'Copilot actions taken in Word'
    $pp=[int]$r.'Copilot actions taken in Powerpoint'; $tm=[int]$r.'Copilot actions taken in Teams'
    $ol=[int]$r.'Copilot actions taken in Outlook'
    $meet=[int]$r.'Meeting hours summarized by Copilot in Teams'
    $mail=[int]$r.'Total emails sent using Copilot in Outlook'
    if (($chat+$xl+$wd+$pp+$tm+$ol) -gt 0) { $userBeh[$id].Weeks++ }
    if ($chat -gt 0) { $userBeh[$id].Chat = 1 }
    if (($xl+$wd+$pp) -gt 0) { $userBeh[$id].Code = 1 }
    if ($meet -gt 0) { $userBeh[$id].Meet = 1 }
    if ($mail -gt 0) { $userBeh[$id].Mail = 1 }
}
$oldMin = 0
foreach ($id in $userBeh.Keys) {
    $u = $userBeh[$id]
    if ($u.Chat) { $oldMin += $BASE.Chat * $u.Weeks }
    if ($u.Code) { $oldMin += $BASE.Code * $u.Weeks }
    if ($u.Meet) { $oldMin += $BASE.Meet * $u.Weeks }
    if ($u.Mail) { $oldMin += $BASE.Mail * $u.Weeks }
}
Write-Host "OLD (buggy) hours:     $([math]::Round($oldMin/60,1))"
Write-Host "OLD (buggy) value:     `$$([math]::Round($oldMin/60*85,0))"
Write-Host "Inflation factor:      $([math]::Round($oldMin/$grandMinutes,2))x"
Write-Host ""

Write-Host "--- JS arrays (chronological) ---"
$cum=0.0; $hArr=@(); $vArr=@(); $uArr=@(); $lArr=@()
foreach ($w in $sorted) {
    $h = $w.Minutes/60
    $cum += $h
    $lArr += '"' + ([datetime]$w.Date).ToString('MMM d') + '"'
    $hArr += [math]::Round($cum,0)
    $vArr += [math]::Round($cum*85,0)
    $uArr += $w.Users
}
Write-Host "labels:  [$($lArr -join ',')]"
Write-Host "cumHrs:  [$($hArr -join ',')]"
Write-Host "cumVal:  [$($vArr -join ',')]"
Write-Host "wkUsers: [$($uArr -join ',')]"

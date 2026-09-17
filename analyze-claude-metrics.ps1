$csv = "C:\Users\awashington\Downloads\members-analytics-d50e3c49-f79c-495d-87f2-ba1f20066e93-2026-08-18-to-2026-09-16.csv"
$data = Import-Csv $csv

# Cast numerics
$rows = $data | ForEach-Object {
    [PSCustomObject]@{
        Name       = $_.Name
        Email      = $_.Email
        Role       = $_.Role
        Tier       = $_.'Seat Tier'
        LastActive = $_.'Last Active'
        DaysActive = [int]$_.'Days Active'
        Chats      = [int]$_.Chats
        Messages   = [int]$_.Messages
        ProjCreated= [int]$_.'Projects Created'
        ProjUsed   = [int]$_.'Projects Used'
        CodeSess   = [int]$_.'Code sessions'
        FileEdits  = [int]$_.'File Edits'
        CoworkSess = [int]$_.'Cowork Sessions'
        CoworkMsg  = [int]$_.'Cowork Messages'
        Artifacts  = [int]$_.'Artifacts Created'
        CCArtifacts= [int]$_.'Claude Code Artifacts'
        CoArtifacts= [int]$_.'Cowork Artifacts'
        Spend      = [double]$_.'Estimated Spend (USD)'
        Domain     = ($_.Email -split '@')[1]
    }
}

Write-Host "=== TOTALS ==="
Write-Host "Seats provisioned:    $($rows.Count)"
$active = $rows | Where-Object { $_.DaysActive -gt 0 }
Write-Host "Any activity:         $($active.Count)"
$never = $rows | Where-Object { $_.DaysActive -eq 0 }
Write-Host "Never activated:      $($never.Count)"
$chatters = $rows | Where-Object { $_.Chats -gt 0 }
Write-Host "Used chat:            $($chatters.Count)"
$coders = $rows | Where-Object { $_.CodeSess -gt 0 }
Write-Host "Used Claude Code:     $($coders.Count)"
$coworkers = $rows | Where-Object { $_.CoworkSess -gt 0 }
Write-Host "Used Cowork:          $($coworkers.Count)"
$builders = $rows | Where-Object { $_.Artifacts -gt 0 }
Write-Host "Created artifacts:    $($builders.Count)"
$habitual = $rows | Where-Object { $_.DaysActive -ge 15 }
Write-Host "Habitual (15+ days):  $($habitual.Count)"
$dev = $rows | Where-Object { $_.DaysActive -ge 5 -and $_.DaysActive -lt 15 }
Write-Host "Developing (5-14):    $($dev.Count)"
$beg = $rows | Where-Object { $_.DaysActive -ge 1 -and $_.DaysActive -lt 5 }
Write-Host "Beginner (1-4):       $($beg.Count)"

Write-Host ""
Write-Host "=== VOLUME ==="
Write-Host "Chats:         $(($rows | Measure-Object Chats -Sum).Sum)"
Write-Host "Messages:      $(($rows | Measure-Object Messages -Sum).Sum)"
Write-Host "Code sessions: $(($rows | Measure-Object CodeSess -Sum).Sum)"
Write-Host "File edits:    $(($rows | Measure-Object FileEdits -Sum).Sum)"
Write-Host "Cowork sess:   $(($rows | Measure-Object CoworkSess -Sum).Sum)"
Write-Host "Cowork msgs:   $(($rows | Measure-Object CoworkMsg -Sum).Sum)"
Write-Host "Artifacts:     $(($rows | Measure-Object Artifacts -Sum).Sum)"
Write-Host "Proj created:  $(($rows | Measure-Object ProjCreated -Sum).Sum)"
Write-Host "Total spend:   $(($rows | Measure-Object Spend -Sum).Sum)"
Write-Host "Total days:    $(($rows | Measure-Object DaysActive -Sum).Sum)"

Write-Host ""
Write-Host "=== TIER ==="
$rows | Group-Object Tier | ForEach-Object {
    $s = ($_.Group | Measure-Object Spend -Sum).Sum
    $a = ($_.Group | Where-Object { $_.DaysActive -gt 0 }).Count
    Write-Host "$($_.Name): $($_.Count) seats | $a active | spend $([math]::Round($s,2))"
}

Write-Host ""
Write-Host "=== DOMAIN ==="
$rows | Group-Object Domain | Sort-Object Count -Descending | ForEach-Object {
    $a = ($_.Group | Where-Object { $_.DaysActive -gt 0 }).Count
    $s = ($_.Group | Measure-Object Spend -Sum).Sum
    Write-Host "$($_.Name): $($_.Count) seats | $a active | spend $([math]::Round($s,2))"
}

Write-Host ""
Write-Host "=== TOP 10 BY MESSAGES ==="
$rows | Sort-Object Messages -Descending | Select-Object -First 10 | ForEach-Object {
    Write-Host "$($_.Name.PadRight(26)) $($_.Messages.ToString().PadLeft(5)) msgs | $($_.DaysActive.ToString().PadLeft(2))d | $($_.Tier)"
}

Write-Host ""
Write-Host "=== TOP 10 BY SPEND ==="
$rows | Sort-Object Spend -Descending | Select-Object -First 10 | ForEach-Object {
    Write-Host "$($_.Name.PadRight(26)) `$$($_.Spend.ToString().PadLeft(7)) | $($_.DaysActive.ToString().PadLeft(2))d | $($_.Tier)"
}

Write-Host ""
Write-Host "=== TOP 10 BY CODE SESSIONS ==="
$rows | Sort-Object CodeSess -Descending | Select-Object -First 10 | ForEach-Object {
    Write-Host "$($_.Name.PadRight(26)) $($_.CodeSess.ToString().PadLeft(4)) sess | $($_.FileEdits.ToString().PadLeft(4)) edits"
}

Write-Host ""
Write-Host "=== TOP 10 BY COWORK MESSAGES ==="
$rows | Sort-Object CoworkMsg -Descending | Select-Object -First 10 | ForEach-Object {
    Write-Host "$($_.Name.PadRight(26)) $($_.CoworkMsg.ToString().PadLeft(4)) msgs | $($_.CoworkSess.ToString().PadLeft(4)) sess"
}

Write-Host ""
Write-Host "=== SURFACE OVERLAP ==="
$chatOnly = $rows | Where-Object { $_.Chats -gt 0 -and $_.CodeSess -eq 0 -and $_.CoworkSess -eq 0 }
$codeOnly = $rows | Where-Object { $_.Chats -eq 0 -and $_.CodeSess -gt 0 -and $_.CoworkSess -eq 0 }
$coworkOnly = $rows | Where-Object { $_.Chats -eq 0 -and $_.CodeSess -eq 0 -and $_.CoworkSess -gt 0 }
$multi = $rows | Where-Object { (($_.Chats -gt 0) + ($_.CodeSess -gt 0) + ($_.CoworkSess -gt 0)) -ge 2 }
Write-Host "Chat only:    $($chatOnly.Count)"
Write-Host "Code only:    $($codeOnly.Count)"
Write-Host "Cowork only:  $($coworkOnly.Count)"
Write-Host "Multi-surface:$($multi.Count)"

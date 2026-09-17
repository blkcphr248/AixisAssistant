#Requires -Version 5.1
<#
.SYNOPSIS
    Transform real Copilot metrics into ValueLens Power BI format
.DESCRIPTION
    Combines Copilot dashboard metrics with org data to calculate adoption, value, ROI
#>

$ErrorActionPreference = "Stop"

# Paths
$DOWNLOADS = "C:/Users/awashington/Downloads"
$ENTRA_CSV = "C:/Users/awashington/my-agent/ValueLens-Real-Data/copilot_users_real.csv"
$METRICS_FILES = @(
    "$DOWNLOADS/Copilot_dashboard_metric_Sep17_2026_0825Hours (1).csv",
    "$DOWNLOADS/Copilot_dashboard_metric_Sep17_2026_0825Hours.csv",
    "$DOWNLOADS/Copilot_dashboard_metric_Sep17_2026_0824Hours.csv"
)
$OUTPUT_DIR = "C:/Users/awashington/my-agent/ValueLens-Real-Data"

Write-Host "=" * 60
Write-Host "ValueLens Data Transformation"
Write-Host "=" * 60

# Load Entra users
Write-Host "`n[1/4] Loading Entra user data..."
if (-not (Test-Path $ENTRA_CSV)) {
    Write-Host "ERROR: Entra CSV not found at $ENTRA_CSV"
    exit 1
}
$entra = @{}
$entraLines = Get-Content $ENTRA_CSV | ConvertFrom-Csv
Write-Host "  Loaded $($entraLines.Count) users from Entra"

# Load Copilot metrics
Write-Host "[2/4] Loading Copilot metrics files..."
$allMetrics = @()
foreach ($file in $METRICS_FILES) {
    if (Test-Path $file) {
        $data = Get-Content $file | ConvertFrom-Csv
        $allMetrics += $data
        Write-Host "  Loaded $(Split-Path $file -Leaf): $($data.Count) rows"
    } else {
        Write-Host "  WARNING: $(Split-Path $file -Leaf) not found"
    }
}

if ($allMetrics.Count -eq 0) {
    Write-Host "ERROR: No metrics files found!"
    exit 1
}

Write-Host "  Combined: $($allMetrics.Count) metric rows"

# Transform data
Write-Host "[3/4] Transforming data for ValueLens model..."

# Group by PersonId to calculate user-level metrics
$userMetrics = @{}

foreach ($row in $allMetrics) {
    $userId = $row.PersonId

    if (-not $userMetrics[$userId]) {
        $userMetrics[$userId] = @{
            PersonId = $userId
            WeeksActive = 0
            TotalActions = 0
            HasChat = 0
            HasCodeAssist = 0
            HasMeeting = 0
            HasEmail = 0
            Organization = $row.Organization
            Actions = @()
        }
    }

    # Count this as an active week if there's any action
    $totalActions = 0
    if ([int]$row.'Copilot Chat prompts submitted' -gt 0) { $totalActions++ }
    if ([int]$row.'Copilot actions taken in Excel' -gt 0) { $totalActions++ }
    if ([int]$row.'Copilot actions taken in Word' -gt 0) { $totalActions++ }
    if ([int]$row.'Copilot actions taken in Powerpoint' -gt 0) { $totalActions++ }
    if ([int]$row.'Copilot actions taken in Teams' -gt 0) { $totalActions++ }
    if ([int]$row.'Copilot actions taken in Outlook' -gt 0) { $totalActions++ }

    if ($totalActions -gt 0) {
        $userMetrics[$userId].WeeksActive++
        $userMetrics[$userId].TotalActions += $totalActions
    }

    # Track behaviors (any activity counts)
    if ([int]$row.'Copilot Chat prompts submitted' -gt 0) { $userMetrics[$userId].HasChat = 1 }
    if ([int]$row.'Copilot actions taken in Excel' -gt 0 -or `
        [int]$row.'Copilot actions taken in Word' -gt 0 -or `
        [int]$row.'Copilot actions taken in Powerpoint' -gt 0) { $userMetrics[$userId].HasCodeAssist = 1 }
    if ([int]$row.'Meeting hours summarized by Copilot in Teams' -gt 0) { $userMetrics[$userId].HasMeeting = 1 }
    if ([int]$row.'Total emails sent using Copilot in Outlook' -gt 0) { $userMetrics[$userId].HasEmail = 1 }
}

# Create ValueLens format data
$valuelensData = @()
$orgSummary = @{}

$BASELINE_MINUTES = @{
    'Chat' = 15
    'CodeAssist' = 45
    'Meeting' = 60
    'Email' = 20
}

foreach ($userId in $userMetrics.Keys) {
    $user = $userMetrics[$userId]
    $org = $user.Organization

    # Calculate maturity
    if ($user.WeeksActive -ge 4) { $maturity = "Power" }
    elseif ($user.WeeksActive -ge 2) { $maturity = "Developing" }
    else { $maturity = "Beginner" }

    # Calculate value
    $minutesSaved = 0
    if ($user.HasChat) { $minutesSaved += $BASELINE_MINUTES.Chat * $user.WeeksActive }
    if ($user.HasCodeAssist) { $minutesSaved += $BASELINE_MINUTES.CodeAssist * $user.WeeksActive }
    if ($user.HasMeeting) { $minutesSaved += $BASELINE_MINUTES.Meeting * $user.WeeksActive }
    if ($user.HasEmail) { $minutesSaved += $BASELINE_MINUTES.Email * $user.WeeksActive }

    $hoursSaved = [math]::Round($minutesSaved / 60, 1)
    $assistedValue = [math]::Round($hoursSaved * 85, 0)  # $85/hour loaded cost

    $valuelensData += [PSCustomObject]@{
        UserID = $userId
        Department = $org
        UsageWeeks = $user.WeeksActive
        Maturity = $maturity
        BehaviorCount = $user.HasChat + $user.HasCodeAssist + $user.HasMeeting + $user.HasEmail
        HoursSaved = $hoursSaved
        AssistedValue = $assistedValue
        IsActive = if ($user.WeeksActive -gt 0) { 1 } else { 0 }
        IsHabitual = if ($user.WeeksActive -ge 4) { 1 } else { 0 }
    }

    # Aggregate by org
    if (-not $orgSummary[$org]) {
        $orgSummary[$org] = @{
            Department = $org
            TotalUsers = 0
            ActiveUsers = 0
            HabitualUsers = 0
            TotalHours = 0
            TotalValue = 0
        }
    }

    $orgSummary[$org].TotalUsers++
    if ($user.WeeksActive -gt 0) { $orgSummary[$org].ActiveUsers++ }
    if ($user.WeeksActive -ge 4) { $orgSummary[$org].HabitualUsers++ }
    $orgSummary[$org].TotalHours += $hoursSaved
    $orgSummary[$org].TotalValue += $assistedValue
}

Write-Host "  Created user-level data: $($valuelensData.Count) users"
Write-Host "  Created org-level summary: $($orgSummary.Count) departments"

# Export CSVs
Write-Host "[4/4] Saving transformed data..."
$valuelensData | Export-Csv -Path "$OUTPUT_DIR/valuelens_interactions_real.csv" -NoTypeInformation -Encoding UTF8

# Export org summary with calculated rates
$orgSummaryExport = @()
foreach ($dept in $orgSummary.Keys) {
    $org = $orgSummary[$dept]
    $activationRate = if ($org.TotalUsers -gt 0) { [math]::Round(($org.ActiveUsers / $org.TotalUsers) * 100, 1) } else { 0 }
    $roi = [math]::Round($org.TotalValue / 2500, 1)  # ~$2.5k license cost per user

    $orgSummaryExport += [PSCustomObject]@{
        Department = $org.Department
        TotalUsers = $org.TotalUsers
        ActiveUsers = $org.ActiveUsers
        HabitualUsers = $org.HabitualUsers
        HoursSaved = $org.TotalHours
        AssistedValue = $org.TotalValue
        ActivationRate = $activationRate
        ROI = $roi
    }
}

$orgSummaryExport | Export-Csv -Path "$OUTPUT_DIR/valuelens_org_summary.csv" -NoTypeInformation -Encoding UTF8

Write-Host "  ✓ User interactions: valuelens_interactions_real.csv"
Write-Host "  ✓ Org summary: valuelens_org_summary.csv"

# Summary statistics
$totalHours = ($valuelensData | Measure-Object -Property HoursSaved -Sum).Sum
$totalValue = ($valuelensData | Measure-Object -Property AssistedValue -Sum).Sum
$activeCount = ($valuelensData | Where-Object { $_.IsActive -eq 1 } | Measure-Object).Count
$habitualCount = ($valuelensData | Where-Object { $_.IsHabitual -eq 1 } | Measure-Object).Count
$developingCount = ($valuelensData | Where-Object { $_.Maturity -eq 'Developing' } | Measure-Object).Count
$beginnerCount = ($valuelensData | Where-Object { $_.Maturity -eq 'Beginner' } | Measure-Object).Count

Write-Host "`n" + "=" * 60
Write-Host "TRANSFORMATION SUMMARY"
Write-Host "=" * 60
Write-Host "Total users analyzed:          $($valuelensData.Count)"
Write-Host "Active users (4+ weeks):       $habitualCount ($([math]::Round($habitualCount / $valuelensData.Count * 100, 1))%)"
Write-Host "Developing users (2-3 weeks):  $developingCount"
Write-Host "Beginner users (<2 weeks):     $beginnerCount"
Write-Host ""
Write-Host "Total hours saved (90 days):   $([math]::Round($totalHours, 0)) hrs"
Write-Host "Total assisted value:          `$$([math]::Round($totalValue, 0))"
Write-Host "Average value per user:        `$$([math]::Round($totalValue / $valuelensData.Count, 0))"
Write-Host ""
Write-Host "Organizations (departments):   $($orgSummary.Count)"

Write-Host "`nTop 5 departments by value:"
$orgSummaryExport | Sort-Object -Property AssistedValue -Descending | Select-Object -First 5 | ForEach-Object {
    Write-Host "  $($_.Department.PadRight(30)) | $($_.ActiveUsers.ToString().PadLeft(4)) active | $($_.HoursSaved.ToString().PadLeft(7)) hrs | `$$($_.AssistedValue.ToString().PadLeft(10)) | $($_.ActivationRate.ToString().PadLeft(5))% activation"
}

Write-Host "`n" + "=" * 60
Write-Host "Ready for Power BI. CSVs saved to:"
Write-Host "  $OUTPUT_DIR"
Write-Host "=" * 60

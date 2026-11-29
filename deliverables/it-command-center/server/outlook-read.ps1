# Read-only Outlook COM reader for the IT Command Center. Never sends, moves, deletes, or edits.
#   outlook-read.ps1 -Action inbox    -Hours 72 -Out inbox.json   (unread-capable inbox items: sender, subject, time, importance, flag)
#   outlook-read.ps1 -Action calendar            -Out cal.json     (this Mon-Fri: subject, start, end, all-day, busy status)
# No message bodies, recipients, or attendee lists are read. Output is UTF-8 JSON written to -Out.
param(
  [ValidateSet("inbox", "calendar")][string]$Action = "inbox",
  [ValidateRange(1, 720)][int]$Hours = 72,
  [Parameter(Mandatory = $true)][string]$Out
)
$ErrorActionPreference = "Stop"
function Write-Json($obj) {
  $json = ConvertTo-Json -InputObject $obj -Depth 5 -Compress
  [System.IO.File]::WriteAllText($Out, $json, (New-Object System.Text.UTF8Encoding($false)))
}
$us = [Globalization.CultureInfo]::GetCultureInfo("en-US")
function Fmt($d) { $d.ToString("g", $us) }  # e.g. 11/27/2026 3:27 PM, the format Items.Restrict expects

try { $outlook = New-Object -ComObject Outlook.Application }
catch { Write-Json @{ ok = $false; error = "Could not start classic Outlook via COM. It must be installed and signed in; the new Outlook has no COM interface." }; exit 0 }
$ns = $outlook.GetNamespace("MAPI")

if ($Action -eq "inbox") {
  $items = $ns.GetDefaultFolder(6).Items   # 6 = olFolderInbox
  $items.Sort("[ReceivedTime]", $true)
  $since = (Get-Date).AddHours(-$Hours)
  $hit = $items.Restrict("[ReceivedTime] >= '" + (Fmt $since) + "'")
  $rows = New-Object System.Collections.Generic.List[object]
  $n = 0
  foreach ($m in $hit) {
    if ($n++ -ge 400) { break }
    try {
      if ($m.Class -ne 43) { continue }   # 43 = olMail
      $rows.Add([pscustomobject]@{
        sender = [string]$m.SenderName; subject = [string]$m.Subject
        received = $m.ReceivedTime.ToUniversalTime().ToString("o")
        importance = [int]$m.Importance; flagged = ([int]$m.FlagStatus -eq 2); unread = [bool]$m.UnRead
      })
    } catch { }
  }
  Write-Json @{ ok = $true; items = $rows }
  exit 0
}

# calendar: Monday 00:00 through Saturday 00:00 of the current week
$today = (Get-Date).Date
$monday = $today.AddDays( - (([int]$today.DayOfWeek + 6) % 7))
$end = $monday.AddDays(5)
$cal = $ns.GetDefaultFolder(9).Items     # 9 = olFolderCalendar
$cal.IncludeRecurrences = $true
$cal.Sort("[Start]")
$hit = $cal.Restrict("[Start] >= '" + (Fmt $monday) + "' AND [Start] < '" + (Fmt $end) + "'")
$rows = New-Object System.Collections.Generic.List[object]
$n = 0
foreach ($e in $hit) {
  if ($n++ -ge 500) { break }
  try {
    $rows.Add([pscustomobject]@{
      subject = [string]$e.Subject
      start = $e.Start.ToUniversalTime().ToString("o"); end = $e.End.ToUniversalTime().ToString("o")
      allDay = [bool]$e.AllDayEvent; busy = [int]$e.BusyStatus   # 0 free, 1 tentative, 2 busy, 3 OOF, 4 elsewhere
    })
  } catch { }
}
Write-Json @{ ok = $true; events = $rows }

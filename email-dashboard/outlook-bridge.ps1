# Local bridge between the dashboard and classic Outlook (COM). Read-only: never sends, moves, or deletes.
#   List mail folders:  outlook-bridge.ps1 -Action folders -Out folders.json
#   Pull emails:        outlook-bridge.ps1 -Action fetch -FolderIds "<id>,<id>" -Count 100 -Out emails.json
#   Pull a time window: outlook-bridge.ps1 -Action fetch -FolderIds "<id>" -Days 30 -Count 5000 -Out emails.json
# Output is written to -Out as UTF-8 JSON (avoids console code-page mangling).
param(
  [ValidateSet("folders", "fetch")][string]$Action = "folders",
  [string]$FolderIds = "",
  [ValidateRange(1, 20000)][int]$Count = 100,
  [ValidateRange(0, 3650)][int]$Days = 0,
  [Parameter(Mandatory = $true)][string]$Out
)
$ErrorActionPreference = "Stop"

function Write-Json($obj) {
  $json = ConvertTo-Json -InputObject $obj -Depth 5 -Compress
  [System.IO.File]::WriteAllText($Out, $json, (New-Object System.Text.UTF8Encoding($false)))
}

try {
  $outlook = New-Object -ComObject Outlook.Application
} catch {
  Write-Json @{ ok = $false; error = "Could not start classic Outlook via COM. It must be installed; the new Outlook has no COM interface." }
  exit 0
}
$ns = $outlook.GetNamespace("MAPI")

if ($Action -eq "folders") {
  $list = New-Object System.Collections.Generic.List[object]
  function Add-Folders($folder, $storeName, $depth) {
    foreach ($f in $folder.Folders) {
      # Skip hidden system folders (PR_ATTR_HIDDEN), e.g. Quick Step Settings, Yammer Root, add-in storage.
      $hidden = $false
      try { $hidden = [bool]$f.PropertyAccessor.GetProperty("http://schemas.microsoft.com/mapi/proptag/0x10F4000B") } catch { }
      if ($hidden -or $f.Name -in @("Sync Issues", "Conversation Action Settings", "Files", "Yammer Root", "Social Activity Notifications", "RSS Feeds", "Outbox")) { continue }
      # 0 = olMailItem; skip calendars, contacts, notes, tasks, etc.
      if ($f.DefaultItemType -eq 0) {
        $list.Add([pscustomobject]@{
          id     = $f.EntryID
          store  = $storeName
          name   = $f.Name
          path   = ($f.FolderPath -replace '^\\\\[^\\]+\\', '')
          depth  = $depth
          count  = $f.Items.Count
          unread = $f.UnReadItemCount
        })
      }
      if ($depth -lt 3) { Add-Folders $f $storeName ($depth + 1) }
    }
  }
  foreach ($s in $ns.Stores) {
    try {
      if ($s.ExchangeStoreType -eq 2) { continue } # public folders
      Add-Folders $s.GetRootFolder() $s.DisplayName 0
    } catch { }
  }
  Write-Json @{ ok = $true; folders = $list }
  exit 0
}

# ---- fetch: newest $Count mail items across the selected folders (optionally only the last $Days days) ----
$since = if ($Days -gt 0) { (Get-Date).AddDays(-$Days) } else { $null }
$ids = @($FolderIds -split "," | Where-Object { $_ -match "^[0-9A-Fa-f]+$" } | ForEach-Object { [string]$_ })
if (-not $ids) { Write-Json @{ ok = $false; error = "No valid folders selected." }; exit 0 }

$sha = [System.Security.Cryptography.SHA1]::Create()
function Short-Id($s) { ([BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($s))) -replace "-", "").Substring(0, 16).ToLower() }

$all = New-Object System.Collections.Generic.List[object]
foreach ($fid in $ids) {
  # Cast: pipeline output is PSObject-wrapped, and passing that to COM stalls Outlook.
  try { $folder = $ns.GetFolderFromID([string]$fid) } catch { continue }
  $items = $folder.Items
  if ($since) {
    # Restrict filters inside Outlook (fast); dates must be in the user's locale short format.
    $items = $items.Restrict("[ReceivedTime] >= '" + $since.ToString("g") + "'")
  }
  $items.Sort("[ReceivedTime]", $true)  # newest first
  $taken = 0
  # GetFirst/GetNext streams items; PowerShell's foreach over Outlook Items can materialize the whole folder and stall.
  for ($m = $items.GetFirst(); $m -ne $null -and $taken -lt $Count; $m = $items.GetNext()) {
    if ($m.Class -ne 43) { continue }   # 43 = olMail; skip meeting requests, reports, etc.
    if ($since -and ([datetime]$m.ReceivedTime) -lt $since) { break }  # sorted newest first, so the rest are older
    $taken++
    $from = ""
    # Internal senders come back as Exchange DNs (/O=...); PR_SENDER_SMTP_ADDRESS has the real address.
    try { $from = [string]$m.PropertyAccessor.GetProperty("http://schemas.microsoft.com/mapi/proptag/0x5D01001F") } catch { }
    if (-not $from) { try { $from = [string]$m.SenderEmailAddress } catch { } }
    if (-not $from -or $from -like "/O=*") { try { $from = [string]$m.SenderName } catch { } }
    $body = ""
    try { $body = [string]$m.Body } catch { }
    if ($body.Length -gt 3000) { $body = $body.Substring(0, 3000) }
    $all.Add([pscustomobject]@{
      id       = Short-Id $m.EntryID
      from     = $from
      to       = [string]$m.To
      subject  = [string]$m.Subject
      received = ([datetime]$m.ReceivedTime).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
      folder   = $folder.Name
      body     = $body
    })
  }
}
$emails = @($all | Sort-Object received -Descending | Select-Object -First $Count)
Write-Json @{ ok = $true; emails = $emails }

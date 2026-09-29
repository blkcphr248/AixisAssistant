# Exports Outlook Notes (classic Outlook desktop, COM) to data\notes.json for the Links tab.
# Local only: reads notes through the installed Outlook app and writes one JSON file.
#
#   Default mailbox Notes folder:
#     powershell -ExecutionPolicy Bypass -File .\export-outlook-notes.ps1
#   From a PST file (temporarily mounted in Outlook, then detached; the PST is not modified):
#     powershell -ExecutionPolicy Bypass -File .\export-outlook-notes.ps1 -PstPath "C:\path\file.pst"
param([string]$PstPath = "")
$ErrorActionPreference = "Stop"
$out = Join-Path $PSScriptRoot "data\notes.json"
New-Item -ItemType Directory -Force -Path (Split-Path $out) | Out-Null

try {
  $outlook = New-Object -ComObject Outlook.Application
} catch {
  Write-Error "Could not start Outlook via COM. This needs CLASSIC Outlook for Windows (not the new Outlook / web). $_"
  exit 1
}
$ns = $outlook.GetNamespace("MAPI")

# Collect every sticky-note item (MessageClass IPM.StickyNote) under a folder, recursively.
function Get-NoteItems($folder) {
  foreach ($it in $folder.Items) {
    if ([string]$it.MessageClass -like "IPM.StickyNote*") { $it }
  }
  foreach ($sub in $folder.Folders) { Get-NoteItems $sub }
}

$mounted = $null
if ($PstPath) {
  $PstPath = (Resolve-Path $PstPath).Path
  $ns.AddStoreEx($PstPath, 3)   # olStoreUnicode = 3; opens existing file
  foreach ($s in $ns.Stores) { if ($s.FilePath -eq $PstPath) { $mounted = $s } }
  if (-not $mounted) { Write-Error "PST was not mounted: $PstPath"; exit 1 }
  $root = $mounted.GetRootFolder()
  $raw = @(Get-NoteItems $root)
} else {
  $folder = $ns.GetDefaultFolder(12)   # olFolderNotes
  Write-Host "Notes folder '$($folder.Name)' has $($folder.Items.Count) items"
  $raw = @(Get-NoteItems $folder)
}

$notes = @()
$i = 0
foreach ($n in $raw) {
  $i++
  $body = [string]$n.Body
  if (-not $body) { continue }
  $notes += [pscustomobject]@{
    id       = "n$i"
    title    = ([string]$n.Subject)
    received = ([datetime]$n.CreationTime).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
    body     = $body
  }
}

if ($mounted) { $ns.RemoveStore($mounted.GetRootFolder()) }   # detach only; file untouched

$json = ConvertTo-Json -InputObject @($notes) -Depth 4   # force array for single item
[System.IO.File]::WriteAllText($out, $json, (New-Object System.Text.UTF8Encoding($false)))

$links = ($notes | ForEach-Object { [regex]::Matches($_.body, 'https?://[^\s<>"'']+') } | Measure-Object).Count
Write-Host "Wrote $($notes.Count) notes to $out ($links URLs found)"

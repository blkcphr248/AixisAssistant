# Reads the text of the Windows Live Captions window through UI Automation and prints one JSON line whenever it changes.
# Read-only. Does not record audio, does not start or stop anything. Live Captions does the on-device transcription.
#   {"t":"caption text"}            text changed
#   {"status":"missing"}            Live Captions window not found (printed every 3 s while missing)
#   {"status":"found"}              window found
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes

function Out-Json($o) { [Console]::Out.WriteLine(($o | ConvertTo-Json -Compress)); [Console]::Out.Flush() }

function Find-Captions {
  $proc = Get-Process -Name LiveCaptions -ErrorAction SilentlyContinue | Select-Object -First 1
  if (-not $proc) { return $null }
  $cond = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ProcessIdProperty, $proc.Id)
  $win = [System.Windows.Automation.AutomationElement]::RootElement.FindFirst([System.Windows.Automation.TreeScope]::Children, $cond)
  if (-not $win) { return $null }
  $idCond = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::AutomationIdProperty, "CaptionsTextBlock")
  $el = $win.FindFirst([System.Windows.Automation.TreeScope]::Descendants, $idCond)
  if ($el) { return $el }
  # Fallback for builds that renamed the element: the longest text element inside the window.
  $textCond = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Text)
  $best = $null
  foreach ($e in $win.FindAll([System.Windows.Automation.TreeScope]::Descendants, $textCond)) {
    if (-not $best -or $e.Current.Name.Length -gt $best.Current.Name.Length) { $best = $e }
  }
  return $best
}

$el = $null; $last = $null; $lastMissing = [DateTime]::MinValue; $wasFound = $false
while ($true) {
  try {
    if (-not $el) {
      $el = Find-Captions
      if ($el) { if (-not $wasFound) { Out-Json @{ status = "found" }; $wasFound = $true } }
      elseif (([DateTime]::UtcNow - $lastMissing).TotalSeconds -ge 3) { Out-Json @{ status = "missing" }; $lastMissing = [DateTime]::UtcNow; $wasFound = $false }
    }
    if ($el) {
      $t = $el.Current.Name
      if ($t -ne $last) { $last = $t; Out-Json @{ t = $t } }
    }
  } catch { $el = $null }   # element went stale (window closed or reopened): look it up again
  Start-Sleep -Milliseconds 700
}

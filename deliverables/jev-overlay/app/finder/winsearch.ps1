# Persistent Windows Search (SystemIndex) query server. Reads one JSON request per stdin line:
#   {"id":1,"sql":"SELECT ..."}
# Writes one JSON line per request: {"id":1,"rows":[[name,path,modifiedIso,size],...]} or {"id":1,"error":"..."}
# Read-only. No new binary: ADODB and Search.CollatorDSO ship with Windows.
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = "Stop"
$conn = New-Object -ComObject ADODB.Connection
$conn.Open("Provider=Search.CollatorDSO;Extended Properties='Application=Windows';")
[Console]::Out.WriteLine('{"ready":true}'); [Console]::Out.Flush()
while ($null -ne ($line = [Console]::In.ReadLine())) {
  if (-not $line.Trim()) { continue }
  $id = 0
  try {
    $req = $line | ConvertFrom-Json
    $id = $req.id
    $rs = New-Object -ComObject ADODB.Recordset
    $rs.Open([string]$req.sql, $conn)
    $rows = New-Object System.Collections.ArrayList
    while (-not $rs.EOF) {
      $m = $rs.Fields.Item(2).Value
      $iso = $null
      if ($m -is [datetime]) { $iso = $m.ToUniversalTime().ToString("o") }
      [void]$rows.Add(@([string]$rs.Fields.Item(0).Value, [string]$rs.Fields.Item(1).Value, $iso, [string]$rs.Fields.Item(3).Value))
      $rs.MoveNext()
    }
    $rs.Close()
    $out = ConvertTo-Json -Compress -Depth 5 -InputObject @{ id = $id; rows = @($rows) }
  } catch {
    $out = ConvertTo-Json -Compress -InputObject @{ id = $id; error = $_.Exception.Message }
  }
  [Console]::Out.WriteLine($out); [Console]::Out.Flush()
}

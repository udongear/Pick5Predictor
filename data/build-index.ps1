# Rebuilds a role's _index.json with aggregate win/place stats computed from
# each entity file's appearances array. Run per-role: horses | trainers | jockeys
# Usage: pwsh -File build-index.ps1 -Role trainers
param(
  [Parameter(Mandatory=$true)][ValidateSet('horses','trainers','jockeys')][string]$Role
)

$dir = Join-Path $PSScriptRoot $Role
$files = Get-ChildItem -Path $dir -Filter '*.json' | Where-Object { $_.Name -ne '_index.json' }

$index = @()
foreach ($f in $files) {
  $data = Get-Content $f.FullName -Raw | ConvertFrom-Json
  $wins = 0; $place2 = 0; $place3 = 0
  foreach ($a in $data.appearances) {
    switch ($a.finish_position) {
      '1' { $wins++ }
      '2' { $place2++ }
      '3' { $place3++ }
    }
  }
  $entry = [ordered]@{
    name    = $data.name
    file    = $f.Name
    races   = $data.total_appearances
    wins    = $wins
    place2  = $place2
    place3  = $place3
  }
  # Horses: record the most recent trainer (by appearance date) so the
  # front-end can auto-fill the Trainer field when a horse is selected.
  if ($data.appearances.Count -gt 0 -and ($data.appearances[0].PSObject.Properties.Name -contains 'trainer')) {
    $mostRecent = $data.appearances | Sort-Object { [datetime]$_.date } -Descending | Select-Object -First 1
    $entry.trainer = $mostRecent.trainer
  }
  $index += [pscustomobject]$entry
}

$index = $index | Sort-Object name
$outPath = Join-Path $dir '_index.json'
$json = $index | ConvertTo-Json -Depth 5
[System.IO.File]::WriteAllText($outPath, $json, (New-Object System.Text.UTF8Encoding($false)))
Write-Output "Wrote $($index.Count) entries to $outPath"

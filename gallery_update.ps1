param([switch]$Launch)
$ErrorActionPreference = 'Stop'
$rankNames = [ordered]@{
 daikyo='大凶'; kyo='凶'; suekichi='末吉'; kichi='吉'; shokichi='小吉'; chukichi='中吉'; daikichi='大吉'
}
$galleryRoot = Join-Path $PSScriptRoot 'gallery'
$rows = New-Object 'System.Collections.Generic.List[object]'
$missing = New-Object 'System.Collections.Generic.List[string]'
foreach ($rankId in $rankNames.Keys) {
 $name = $rankNames[$rankId]
 $dir = Join-Path $galleryRoot $name
 if (-not (Test-Path -LiteralPath $dir -PathType Container)) {
  $missing.Add($name); continue
 }
 $slots = @{}
 $automatic = @()
 foreach ($file in (Get-ChildItem -LiteralPath $dir -File | Sort-Object Name)) {
  if ($file.Extension -notmatch '^\.(png|jpe?g|webp)$') { continue }
  $stem = $file.BaseName
  $slot = 0
  $title = $stem
  if ($stem -match '^(\d{1,6})(?:[_ -](.+))?$') {
   $slot = [int]$Matches[1]
   if ($slot -gt 0) {
    $title = if ($Matches[2]) { [string]$Matches[2] } else { "$name $($slot.ToString('00'))" }
   }
  }
  $candidate = [pscustomobject]@{rankId=[string]$rankId;slot=$slot;title=$title;img="gallery/$name/$($file.Name)";stamp=$file.LastWriteTimeUtc;filename=$file.Name}
  if ($slot -le 0) { $automatic += $candidate; continue }
  if (-not $slots.ContainsKey($slot)) { $slots[$slot]=@() }
  $slots[$slot] += $candidate
 }
 $next = 1
 foreach ($item in $automatic) {
  while ($slots.ContainsKey($next)) { $next++ }
  $item.slot = $next
  $slots[$next] = @($item)
  $next++
 }
 if ($slots.Count -eq 0) { $missing.Add($name); continue }
 if ($automatic.Count -gt 0 -and $slots.Count -gt 1) { Write-Warning "$name : 複数画像の取得記録を維持するには、01、02などの番号を付けてください。" }
 foreach ($slot in ($slots.Keys | Sort-Object)) {
  $sorted = @($slots[$slot] | Sort-Object @{Expression={$_.stamp};Descending=$true}, @{Expression={$_.filename};Descending=$false})
  $item = $sorted[0]
  if ($sorted.Count -gt 1) { Write-Warning "$name $($slot.ToString('00')) : 同じ番号の画像が複数あります。新しい画像を採用：$($item.filename)" }
  $rows.Add([pscustomobject]@{rankId=$item.rankId;slot=$item.slot;title=$item.title;img=$item.img})
 }
 Write-Host "$name : $($slots.Count) 枚"
}
if ($missing.Count -gt 0) { throw ("画像がありません。galleryフォルダを確認してください：" + ($missing -join '、')) }
$manifest = 'const USAGI_GALLERY = ' + (ConvertTo-Json -InputObject @($rows.ToArray()) -Depth 5 -Compress) + ';' + [Environment]::NewLine
$target = Join-Path $PSScriptRoot 'gallery-data.js'
[IO.File]::WriteAllText($target,$manifest,([System.Text.UTF8Encoding]::new($false)))
Write-Host "合計 $($rows.Count) 枚：画像一覧を更新しました。"
if ($Launch) { Start-Process -FilePath (Join-Path $PSScriptRoot 'index.html') }

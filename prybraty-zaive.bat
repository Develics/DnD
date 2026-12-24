<# :
@echo off
title Taverna Prygod
powershell -NoProfile -ExecutionPolicy Bypass -Command "$me='%~f0'; iex ([IO.File]::ReadAllText($me,[Text.Encoding]::UTF8))" & exit
#>
# Прибирає з проєкту файли, які сайт більше не використовує. Усе йде в Кошик, звідки можна повернути.
$root = Split-Path -Parent $me
$list = @(
  ,@('Старі питомці: 120 істот, стадії й анімації', @('src\petsList.js', 'src\petsStats.js', 'src\PetAnime.jsx', 'src\petAnime.css', 'src\anime', 'src\assets\pets\phoenix.webp'))
)
function Say($text, $color = 'Gray') { Write-Host $text -ForegroundColor $color }
function Finish { Say ''; Say 'Натисни Enter, щоб закрити вікно.' 'DarkGray'; [void](Read-Host) }

Say ''
if (-not ((Test-Path "$root\package.json") -and (Test-Path "$root\src\main.jsx"))) {
  Say 'Цей файл має лежати в папці DnD, поруч із package.json. Нічого не видалено.' 'Yellow'
  Finish; return
}
# чи справді код уже не звертається до цих файлів
$code = @(Get-ChildItem -Path "$root\src\*" -Include *.js, *.jsx -File | Where-Object { @('petsList.js', 'petsStats.js', 'PetAnime.jsx') -notcontains $_.Name } | Get-Content -Raw -Encoding UTF8) -join "`n"
if ($code -match "from '\./(petsList|petsStats|PetAnime|anime/)") {
  Say 'У папці стара версія сайту, їй ці файли ще потрібні. Нічого не видалено.' 'Yellow'
  Finish; return
}

Add-Type -AssemblyName Microsoft.VisualBasic
$files = 0; $bytes = 0; $failed = @()
foreach ($group in $list) {
  $found = @($group[1] | Where-Object { Test-Path -LiteralPath (Join-Path $root $_) })
  if (-not $found) { continue }
  Say $group[0] 'Yellow'
  foreach ($name in $found) {
    $path = Join-Path $root $name
    $inside = @(Get-ChildItem -LiteralPath $path -Recurse -File -Force)
    $size = ($inside | Measure-Object Length -Sum).Sum
    try {
      if (Test-Path -LiteralPath $path -PathType Container) { [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory($path, 'OnlyErrorDialogs', 'SendToRecycleBin') }
      else { [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile($path, 'OnlyErrorDialogs', 'SendToRecycleBin') }
      $files += $inside.Count; $bytes += $size
      Say "   $name"
    } catch { $failed += $name; Say "   $name  (не вийшло)" 'Red' }
  }
}
Say ''
if ($files) { Say ('Готово. У Кошику файлів: {0}, звільнено {1:N1} МБ.' -f $files, ($bytes / 1MB)) 'Green' }
elseif (-not $failed) { Say 'Зайвих файлів немає, усе вже чисто.' 'Green' }
if ($failed) { Say 'Закрий VS Code та npm run dev і запусти цей файл ще раз.' 'Yellow' }
else {
  # більше не потрібен і сам
  try { [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile($me, 'OnlyErrorDialogs', 'SendToRecycleBin') } catch {}
}
Finish

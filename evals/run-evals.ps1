# Runs the recipe-matching evals and saves evals/results/<date>.md.
#
# How: opens evals/runner.html in an invisible ("headless") Edge or Chrome window,
# which runs every case in cases.json through the real matching.js, then saves
# the report the page produced. Nothing to install.
#
# Run from the project folder:
#   powershell -ExecutionPolicy Bypass -File evals\run-evals.ps1
# Optional: -Date 2026-11-17 to choose the results file name (defaults to today).

param([string]$Date = (Get-Date -Format "yyyy-MM-dd"))

$ErrorActionPreference = "Stop"
$evalsDir = $PSScriptRoot

$candidates = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
  "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
)
$browser = $candidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
if (-not $browser) { throw "Couldn't find Microsoft Edge or Google Chrome to run the evals in." }

$runnerUrl = ([System.Uri](Join-Path $evalsDir "runner.html")).AbsoluteUri + "?date=$Date"
# A separate, throwaway browser profile so this never touches your normal browser windows.
$profileDir = Join-Path $env:TEMP "cook-tonight-evals-browser"
$domFile = Join-Path $env:TEMP "cook-tonight-evals-page.html"
if (Test-Path $domFile) { Remove-Item $domFile -Force }

$browserArgs = @(
  "--headless", "--disable-gpu", "--no-first-run", "--disable-extensions",
  "--allow-file-access-from-files",   # lets the page read recipes.json and cases.json from disk
  "--user-data-dir=`"$profileDir`"",
  "--virtual-time-budget=10000",
  "--dump-dom", "`"$runnerUrl`""
)
Start-Process -FilePath $browser -ArgumentList $browserArgs -RedirectStandardOutput $domFile -Wait -NoNewWindow

$page = if (Test-Path $domFile) { Get-Content $domFile -Raw -Encoding UTF8 } else { "" }
if ($page -notmatch '(?s)<pre id="report"[^>]*>(.*?)</pre>') {
  throw "The eval page didn't produce a report. Try opening http://localhost:8000/evals/runner.html in a browser to see what went wrong."
}
$report = [System.Net.WebUtility]::HtmlDecode($Matches[1])
if ($report.StartsWith("EVAL ERROR")) { throw $report }

$resultsDir = Join-Path $evalsDir "results"
New-Item -ItemType Directory -Force $resultsDir | Out-Null
$outFile = Join-Path $resultsDir "$Date.md"
[System.IO.File]::WriteAllText($outFile, $report.Trim() + "`n", (New-Object System.Text.UTF8Encoding $false))

$summary = ($report -split "`n" | Where-Object { $_ -like "**Pass rate*" } | Select-Object -First 1)
Write-Output "Saved $outFile"
Write-Output $summary

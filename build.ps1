param(
    [string]$Toolset = ""
)

$ErrorActionPreference = "Stop"
$root = $PSScriptRoot

function Find-MSBuild {
    $vswhere = Join-Path ${env:ProgramFiles(x86)} "Microsoft Visual Studio\Installer\vswhere.exe"
    if (Test-Path $vswhere) {
        $found = & $vswhere -latest -products * -requires Microsoft.Component.MSBuild -find "MSBuild\**\Bin\MSBuild.exe" 2>$null | Select-Object -First 1
        if ($found -and (Test-Path $found)) { return $found }
        $install = & $vswhere -latest -products * -requires Microsoft.Component.MSBuild -property installationPath 2>$null | Select-Object -First 1
        if ($install) {
            $candidate = Join-Path $install "MSBuild\Current\Bin\MSBuild.exe"
            if (Test-Path $candidate) { return $candidate }
        }
    }
    $cmd = Get-Command msbuild.exe -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    throw "MSBuild was not found. Install Visual Studio with the Desktop development with C++ workload."
}

$solution = Join-Path $root "OrionUI.sln"
$msbuild = Find-MSBuild
$msbuildArgs = @($solution, "/p:Configuration=Release", "/p:Platform=x64", "/m", "/v:minimal", "/nologo")
if ($Toolset) { $msbuildArgs += "/p:PlatformToolset=$Toolset" }

Write-Host "==> Building OrionUI (Release | x64)"
& $msbuild @msbuildArgs
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$out = Join-Path $root "build\bin\x64\Release\OrionUI.exe"
Write-Host ""
Write-Host "Build complete:"
Write-Host ("  OrionUI.exe  " + $out)
Write-Host "Runtime sidecar files (not built here): Module.dll, decompiler.exe, RobloxPlayerBeta.dll / Emulator.dll"

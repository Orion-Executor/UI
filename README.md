# OrionUI

External Win32 + WebView2 desktop UI for **Orion** — built as a standalone project. It does **not** require `OrionModule` or `Emulator` source projects at build time: the module and emulator are picked up as **side-by-side files next to `OrionUI.exe`** at runtime.

- SUQUI-style WebUI: 52 built-in theme palettes (default **Dark**), minimal premium look with low-alpha translucent panels over a subtle ASCII halftone dot backdrop (15 fields) and an adjustable visible panel blur, Windows 11 caption buttons, quartic-eased motion (embedded HTML/CSS/JS + Monaco editor, Solar icon atlas)
- Dedicated **Accounts** tab (SUQUI-style): browser login or `.ROBLOSECURITY` cookie paste with validation, multi-instance info, quick join, saved account cards with launch / copy-cookie / remove
- Rounded native DWM window, smooth custom drag, SUQUI-style boot/loading screen (`BootWindow` 1:1)
- Bridge client for the Orion module (`127.0.0.1:6970–6984`, bearer token)
- Automatic module deploy + automatic emulator install into the active Roblox version folder
- Explorer, ScriptBlox browser (host WinHTTP, no module needed), OUTPUT panel, clients, Accounts tab, Settings → Appearance (theme + ASCII field + blur), Settings → Emulator

## Runtime files next to `OrionUI.exe`

Put these files in the same folder as `OrionUI.exe` (the full OrionSuite build copies them automatically; this repository's release only ships the UI):

| File | Purpose |
|---|---|
| `Module.dll` | Orion module; deployed to `%LOCALAPPDATA%\Roblox\Versions\Orion\Module.dll` on startup |
| `decompiler.exe` | Optional decompiler helper, deployed next to the module |
| `RobloxPlayerBeta.dll` **or** `Emulator.dll` | Emulator DLL; auto-installed over `RobloxPlayerBeta.dll` in the active Roblox version folder |

`OrionUI.exe` can be built and started without them, but it shows a warning (`Module required` / `Emulator required`) and keeps **Inject**/attach disabled until they are beside it.

## How it works

```
OrionUI.exe  ──(WinHTTP JSON /bridge)──►  Module.dll bridge (127.0.0.1:6970–6984)
     │                                              ▲
     │ side-by-side files: Module.dll,              │ orion_emu_attach(api)
     │ RobloxPlayerBeta.dll (emulator)              │
     ▼                                              │
RobloxPlayerBeta.exe  ◄──(stealth / payload)──  Emulator (RobloxPlayerBeta.dll)
```

- **Startup**: `OrionUI.exe` reads `Module.dll` + `decompiler.exe` from its own folder and copies them to `%LOCALAPPDATA%\Roblox\Versions\Orion` (`Orion2..Orion6` fallback if a file is locked). It extracts `WebView2Loader.dll` and WebUI assets to `%LOCALAPPDATA%\Orion`.
- **Automatic emulator install**: the emulator DLL next to `OrionUI.exe` is installed/updated as `RobloxPlayerBeta.dll` in the active Roblox version folder. The stock DLL is backed up once to `%LOCALAPPDATA%\Orion\emulator-backup\<version>\RobloxPlayerBeta.dll`.
- **`emu.ini`**: written next to the installed emulator DLL with an absolute `module_dll` path pointing at `Versions\Orion\Module.dll`. The emulator loads the module itself and calls `orion_emu_attach(api)`; the module starts its bridge and OrionUI connects automatically — no manual inject is needed.
- **Attach guard**: attach/inject/bridge are only allowed while the installed emulator matches the emulator next to `OrionUI.exe`, `Module.dll` is present next to the UI, and installation is not blocked. If Roblox is already running and `RobloxPlayerBeta.dll` cannot be replaced, OrionUI warns, keeps **Inject** disabled and refuses to attach. Close Roblox completely, restart OrionUI, then launch Roblox again.
- **Settings → Emulator**: shows all 14 emulator flags (`live` / `next launch`), live toggles through the bridge, console open/close, HWID profile, and a live status snapshot. Flags/HWID are always visible even when no client is running and are persisted to `emu.ini`.

## Build

Requirements:
- Windows 10 / 11 x64
- Visual Studio 2022 or 2026 with the **Desktop development with C++** workload and Windows 10/11 SDK
- No Python, Node, vcpkg or other dependencies — WebView2 headers, `WebView2Loader.dll`, icons and Monaco are vendored in this repository.

### One command

```powershell
powershell -ExecutionPolicy Bypass -File .\build.ps1
```

Optional toolset override:

```powershell
powershell -ExecutionPolicy Bypass -File .\build.ps1 -Toolset v143
```

### MSBuild / Visual Studio

```powershell
msbuild OrionUI.sln /p:Configuration=Release /p:Platform=x64 /m /v:minimal /nologo
```

Or open `OrionUI.sln` in Visual Studio, select **Release | x64** and build.

Output:
- `build\bin\x64\Release\OrionUI.exe`

`OrionUI.vcxproj` defaults to platform toolset **v145** (VS 2026); pass `/p:PlatformToolset=v143` (or `-Toolset v143`) to build with the VS 2022 toolset. CI builds with `v143`.

## Running

1. Put `Module.dll`, `decompiler.exe`, and the emulator DLL (`RobloxPlayerBeta.dll` or `Emulator.dll`) next to `OrionUI.exe`.
2. Make sure Roblox is **not running**.
3. Start `OrionUI.exe`. It deploys the module and auto-installs the emulator into the active Roblox version folder.
4. Launch Roblox normally. The emulator loads the module ~5 seconds after boot and the bridge starts; OrionUI connects automatically. No manual DLL copy, inject or `emu.ini` editing is required.
5. If **Roblox is already running** and the DLL cannot be replaced, OrionUI shows a toast + banner warning and disables attach. Close Roblox, restart OrionUI, launch Roblox again. If you only close Roblox while OrionUI stays open, the next poll installs the emulator automatically.

## Data locations

| Path | Contents |
|---|---|
| `%LOCALAPPDATA%\Roblox\Versions\Orion\` | `Module.dll`, `decompiler.exe`, `Workspace/`, `Scripts/`, `autoexec/`, settings, `Logs.log` |
| `%LOCALAPPDATA%\Roblox\Versions\Orion2..Orion6\` | Locked-file fallback copies of `Module.dll` / `decompiler.exe` |
| `%LOCALAPPDATA%\Orion\bridge-<pid>.json` | Module bridge registration (port, bearer token, pid) |
| `%LOCALAPPDATA%\Orion\accounts\` | Saved accounts (`<id>.json` + `<id>.dat` cookie copy) |
| `%LOCALAPPDATA%\Orion\ui\` | Extracted WebUI assets for WebView2 |
| `%LOCALAPPDATA%\Orion\emulator-backup\<version>\RobloxPlayerBeta.dll` | One-time backup of the stock Roblox DLL |
| `<Roblox version folder>\emu.ini` | Emulator config managed by OrionUI |
| `<Roblox version folder>\emu_status.txt` / `boot.log` | Emulator diagnostics (when enabled) |

## Releases

- Release version lives in `RELEASE_VERSION` at the repository root (currently `1.0.0`). The in-app/module version (`ORION_VERSION`) is independent.
- `.github/workflows/release.yml` runs on every push to `main` (and `workflow_dispatch`). It reads `RELEASE_VERSION`, checks whether tag `v<version>` exists, and when the tag is new:
  1. builds `OrionUI.sln` on `windows-2022` (`build.ps1 -Toolset v143`),
  2. prepares the standalone `OrionUI.exe` (no zip) plus `SHA256SUMS.txt` (UI only — runtime sidecar DLLs are distributed separately),
  3. publishes a GitHub Release named **OrionUI v<version>** with `OrionUI.exe` and checksums attached directly.
- To publish a new release, bump `RELEASE_VERSION` (e.g. `1.0.0` → `1.0.1`) and push to `main`.

## Diagnostics

- Module logs: `%LOCALAPPDATA%\Roblox\Versions\Orion\Logs.log`
- Module bridge: `http://127.0.0.1:6970..6984/bridge` (POST JSON `{"method": "...", "params": {...}}`, header `Authorization: Bearer <token>`)
- Emulator: `emu.ini` flags (`debug_log`, `debug_console`, `status_file`), `boot.log`, and **Settings → Emulator → Status**
- `ORIONUI_DEBUG_PORT=9222` before starting `OrionUI.exe` enables WebView2 CDP on port 9222

## Credits

- Orion module and emulator credits: nil (nildadev), 27km (32mms), vinyx (rqxcq), angek (angek0870), Liveplayer19; emulator violation reader adapted from TrulyyGold's Violation Reader by @trulyy.gold; offsets/payload from Credoxy by credosde_v.
- Vendored UI libraries: WebView2 SDK headers/loader, Monaco Editor, Solar/Orion icon atlases.

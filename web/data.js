/* OrionUI demo data (UI-only; module bridge will replace this later) */
window.ORION_DATA = (() => {
  const welcomeLua = `-- Welcome to Orion

local Players = game:GetService("Players")
local LocalPlayer = Players.LocalPlayer

print("Hello, " .. LocalPlayer.Name .. "!")
`;

  const espLua = `-- Simple Box ESP example
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local Camera = workspace.CurrentCamera

local boxes = {}

local function createBox(player)
    local box = Drawing.new("Square")
    box.Thickness = 1
    box.Filled = false
    box.Color = Color3.fromRGB(59, 130, 246)
    box.Visible = false
    boxes[player] = box
end

Players.PlayerAdded:Connect(createBox)
for _, player in ipairs(Players:GetPlayers()) do
    if player ~= Players.LocalPlayer then
        createBox(player)
    end
end

RunService.RenderStepped:Connect(function()
    for player, box in pairs(boxes) do
        local character = player.Character
        local root = character and character:FindFirstChild("HumanoidRootPart")
        if not root then
            box.Visible = false
            continue
        end
        local pos, onScreen = Camera:WorldToViewportPoint(root.Position)
        if onScreen then
            local height = 120
            box.Size = Vector2.new(60, height)
            box.Position = Vector2.new(pos.X - 30, pos.Y - height / 2)
            box.Visible = true
        else
            box.Visible = false
        end
    end
end)
`;

  const autoFarmLua = `-- Example automation loop
local Players = game:GetService("Players")
local player = Players.LocalPlayer

task.spawn(function()
    while task.wait(0.25) do
        local character = player.Character
        if character and character:FindFirstChild("HumanoidRootPart") then
            -- Move to configured target
            local target = workspace:FindFirstChild("FarmPoint")
            if target then
                character:MoveTo(target.Position)
            end
        end
    end
end)
`;

  const serverHopLua = `-- Server hop helper
local HttpService = game:GetService("HttpService")
local TeleportService = game:GetService("TeleportService")

task.spawn(function()
    local ok, body = pcall(function()
        return game:HttpGet(
            "https://games.roblox.com/v1/games/" .. game.PlaceId .. "/servers/Public?sortOrder=Asc&limit=100"
        )
    end)
    if not ok or not body then return end
    local data = HttpService:JSONDecode(body)
    for _, server in ipairs(data.data or {}) do
        if server.id ~= game.JobId and server.playing < server.maxPlayers then
            TeleportService:TeleportToPlaceInstance(game.PlaceId, server.id)
            return
        end
    end
end)
`;

  const scriptsFolder = [
    { name: "Unnamed ESP.lua", content: espLua },
    { name: "Cobalt.lua", content: `-- Cobalt UI loader\nloadstring(game:HttpGet("https://example.invalid/cobalt.lua"))()\n` },
    { name: "Infinite Yield.lua", content: `-- Infinite Yield loader\nloadstring(game:HttpGet("https://example.invalid/iy.lua"))()\n` },
    { name: "Myriad.lua", content: `-- Myriad loader\nloadstring(game:HttpGet("https://example.invalid/myriad.lua"))()\n` },
    { name: "Executor Tester.lua", content: `print("Executor Tester loaded")\nprint("identity:", getthreadidentity and getthreadidentity())\n` },
    { name: "Vuln Test.lua", content: `-- Sandbox capability probe\nprint("probe complete")\n` },
    { name: "UNC Check.lua", content: `-- UNC environment check\nprint("UNC check ready")\n` },
    { name: "debUNC.lua", content: `-- Unified naming convention test\nprint("debUNC ready")\n` },
    { name: "sUNC.lua", content: `-- sUNC compatibility test\nprint("sUNC ready")\n` },
  ];

  const workspaceFiles = [
    { name: "welcome.lua", content: welcomeLua },
    { name: "esp_example.lua", content: espLua },
    { name: "server_hop.lua", content: serverHopLua },
  ];

  const logs = [
    { time: "21:24:01", level: "INFO", source: "Module", text: "[Module] Module started; pid=12844" },
    { time: "21:24:01", level: "INFO", source: "Module", text: "[Module] LuauLoadDtc patch applied" },
    { time: "21:24:01", level: "INFO", source: "AutoExec", text: "[AutoExec] Watching autoexec folder" },
    { time: "21:24:02", level: "INFO", source: "Graphics", text: "[Graphics] Renderer initialized" },
    { time: "21:24:02", level: "INFO", source: "Communication", text: "[Communication] Listening on 127.0.0.1:6969" },
    { time: "21:24:02", level: "DEBUG", source: "Instances", text: "[Instances] Self instance registered (port 49712)" },
    { time: "21:24:03", level: "DEBUG", source: "Explorer", text: "[Explorer] DataModel snapshot refreshed: 2,418 nodes" },
    { time: "21:24:04", level: "INFO", source: "WebView", text: "[Monaco] using embedded Monaco bundle" },
    { time: "21:24:05", level: "WARN", source: "AutoExec", text: "[AutoExec] Skipped disabled script: old_test.lua.disabled" },
    { time: "21:24:07", level: "INFO", source: "Editor", text: "[Editor] Loaded 1 saved tab(s) from tabs.json" },
    { time: "21:24:09", level: "INFO", source: "Editor", text: "[Editor] Script dispatched to 1 instance(s)" },
    { time: "21:24:11", level: "DEBUG", source: "Instances", text: "[Instances] Batch #1 finished: 1 success, 0 failed" },
  ];

  const scriptblox = [
    { id: 1, title: "Blox Fruits Auto Farm", game: "Blox Fruits", author: "orionuser", views: 184300, verified: true, keyless: true, key: false, patched: false, image: "", source: "-- Auto Farm\nprint('Auto Farm loaded')\n" },
    { id: 2, title: "Universal ESP + Aimbot", game: "Universal", author: "sens", views: 92300, verified: true, keyless: true, key: false, patched: false, image: "", source: espLua },
    { id: 3, title: "Arsenal Silent Aim", game: "Arsenal", author: "aimdev", views: 45120, verified: false, keyless: true, key: false, patched: true, image: "", source: "-- Silent Aim\nprint('Silent Aim loaded')\n" },
    { id: 4, title: "Pet Simulator 99 Auto Hatch", game: "Pet Simulator 99", author: "ps99fan", views: 68110, verified: true, keyless: false, key: true, patched: false, image: "", source: "-- Auto Hatch\nprint('Auto Hatch loaded')\n" },
    { id: 5, title: "Rivals Aimbot & ESP", game: "Rivals", author: "rivalries", views: 33220, verified: false, keyless: true, key: false, patched: false, image: "", source: "-- Rivals Aimbot\nprint('Rivals loaded')\n" },
    { id: 6, title: "Da Hood Auto Farm", game: "Da Hood", author: "hoodscripts", views: 57400, verified: false, keyless: false, key: true, patched: true, image: "", source: "-- Da Hood Auto Farm\nprint('Da Hood loaded')\n" },
    { id: 7, title: "Murder Mystery 2 Auto Collect", game: "Murder Mystery 2", author: "mm2pro", views: 21980, verified: true, keyless: true, key: false, patched: false, image: "", source: "-- MM2 Auto Collect\nprint('MM2 loaded')\n" },
    { id: 8, title: "Doors Entity ESP", game: "DOORS", author: "doorseer", views: 41050, verified: true, keyless: true, key: false, patched: false, image: "", source: "-- Doors ESP\nprint('Doors ESP loaded')\n" },
  ];

  const scriptbloxMore = [
    { id: 9, title: "Jailbreak Auto Rob", game: "Jailbreak", author: "jailbird", views: 15020, verified: false, keyless: true, key: false, patched: false, image: "", source: "-- Auto Rob\nprint('Auto Rob loaded')\n" },
    { id: 10, title: "BedWars Kill Aura", game: "BedWars", author: "bedwarrior", views: 28460, verified: true, keyless: true, key: false, patched: false, image: "", source: "-- Kill Aura\nprint('Kill Aura loaded')\n" },
    { id: 11, title: "Tower of Hell Auto Skip", game: "Tower of Hell", author: "climber", views: 12010, verified: false, keyless: false, key: true, patched: false, image: "", source: "-- Auto Skip\nprint('Auto Skip loaded')\n" },
    { id: 12, title: "Speed Run 4 Auto Win", game: "Speed Run 4", author: "runner", views: 8900, verified: false, keyless: true, key: false, patched: true, image: "", source: "-- Auto Win\nprint('Auto Win loaded')\n" },
  ];

  const explorerTree = {
    name: "game",
    class: "DataModel",
    children: [
      {
        name: "Workspace", class: "Workspace", children: [
          { name: "Baseplate", class: "Part" },
          { name: "Camera", class: "Camera" },
          { name: "SpawnLocation", class: "SpawnLocation" },
          {
            name: "Map", class: "Folder", children: [
              { name: "SpawnZone", class: "Part" },
              { name: "KillBrick", class: "Part" },
              { name: "Coin", class: "Part" },
              { name: "Door", class: "Model", children: [
                { name: "DoorPart", class: "Part" },
                { name: "DoorScript", class: "Script" },
              ] },
            ]
          },
          { name: "TestPart", class: "Part" },
          { name: "MainScript", class: "Script" },
          { name: "LocalScript", class: "LocalScript" },
        ]
      },
      {
        name: "Players", class: "Players", children: [
          { name: "LocalPlayer", class: "Player", children: [
            { name: "Backpack", class: "Backpack" },
            { name: "PlayerGui", class: "PlayerGui" },
            { name: "Character", class: "Model", children: [
              { name: "Humanoid", class: "Humanoid" },
              { name: "HumanoidRootPart", class: "Part" },
              { name: "Head", class: "Part" },
            ] },
          ] },
          { name: "Player2", class: "Player" },
        ]
      },
      { name: "Lighting", class: "Lighting", children: [
        { name: "Atmosphere", class: "Atmosphere" },
        { name: "Bloom", class: "BloomEffect" },
      ] },
      { name: "ReplicatedStorage", class: "ReplicatedStorage", children: [
        { name: "Modules", class: "Folder", children: [
          { name: "Config", class: "ModuleScript" },
          { name: "Utils", class: "ModuleScript" },
        ] },
        { name: "Remotes", class: "Folder", children: [
          { name: "FireServer", class: "RemoteEvent" },
        ] },
      ] },
      { name: "StarterGui", class: "StarterGui", children: [
        { name: "ScreenGui", class: "ScreenGui", children: [
          { name: "MainFrame", class: "Frame" },
        ] },
      ] },
      { name: "StarterPlayer", class: "StarterPlayer", children: [
        { name: "StarterCharacterScripts", class: "StarterCharacterScripts" },
        { name: "StarterPlayerScripts", class: "StarterPlayerScripts" },
      ] },
      { name: "SoundService", class: "SoundService" },
      { name: "TextChatService", class: "TextChatService" },
    ]
  };

  const decompiledScripts = {
    Script: `-- Decompiled with Tovek
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local remotes = ReplicatedStorage:WaitForChild("Remotes")
local fireServer = remotes:WaitForChild("FireServer")

Players.LocalPlayer.CharacterAdded:Connect(function(character)
    local humanoid = character:WaitForChild("Humanoid")
    humanoid.Died:Connect(function()
        print("Character died")
    end)
end)

fireServer:FireServer("ready")
`,
    LocalScript: `-- Decompiled with Tovek
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")

local speed = 16
local connection = RunService.RenderStepped:Connect(function(dt)
    local character = game.Players.LocalPlayer.Character
    if character and character:FindFirstChildOfClass("Humanoid") then
        character.Humanoid.WalkSpeed = speed
    end
end)

UserInputService.InputBegan:Connect(function(input)
    if input.KeyCode == Enum.KeyCode.LeftShift then
        speed = 32
    end
end)
`,
    ModuleScript: `-- Decompiled with Tovek
local Config = {}

Config.Version = "1.0.0"
Config.Features = {
    AutoFarm = false,
    ESP = true,
    Aimbot = false,
}

function Config.Get(name)
    return Config[name]
end

return Config
`,
  };

  const autoexecScripts = [
    { name: "global_setup.lua", placeId: 0, enabled: true, content: "-- Global autoexec\nprint('Global setup loaded')\n" },
    { name: "123974602339071.lua", placeId: 123974602339071, enabled: true, content: "-- Game autoexec\nprint('Game setup loaded')\n" },
    { name: "old_test.lua", placeId: 0, enabled: false, content: "-- Disabled script\nprint('Old test')\n" },
  ];

  const blocklistServices = ["CaptureService", "FileManagerService", "TextChatService", "AvatarEditorService", "LinkingService", "BrowserService", "StudioService", "MicroProfilerService", "TestService", "MarketplaceService"];
  const blocklistFunctions = ["OpenFolder", "OpenFileInWebBrowser", "OpenScreenshotsFolder", "OpenVideosFolder", "ListFilesInFolderAsync", "RevealFileInFolder", "SendAsync", "SendInternalAsync", "PromptJoinAsync", "DetectUrl", "GetLastLuaUrl", "GetAndClearLastPendingUrl", "IsUrlRegistered", "GetCaptureUploadDataAsync", "GetCaptureSizeAsync", "GetCaptureStorageSizeAsync", "RetrieveCaptures", "PromptAgeCheck", "PromptCreateOutfit", "PromptDeleteOutfit", "PromptRenameOutfit", "PromptSaveAvatar", "PromptSetFavorite", "PromptUpdateOutfit", "PromptAllowInventoryReadAccess", "PerformPurchase", "PerformPurchaseV2", "PerformBulkPurchase", "PromptPurchase", "PromptProductPurchase", "PromptGamePassPurchase", "PromptBundlePurchase", "PromptBulkPurchase", "PromptPremiumPurchase"];
  const defaultBlockedFunctions = new Set(["OpenFolder", "OpenFileInWebBrowser", "OpenScreenshotsFolder", "OpenVideosFolder", "ListFilesInFolderAsync", "RevealFileInFolder", "SendAsync", "SendInternalAsync", "PromptJoinAsync", "DetectUrl", "GetLastLuaUrl", "GetAndClearLastPendingUrl", "IsUrlRegistered", "GetCaptureUploadDataAsync", "GetCaptureSizeAsync", "GetCaptureStorageSizeAsync", "RetrieveCaptures", "PromptAgeCheck", "PromptCreateOutfit", "PromptDeleteOutfit", "PromptRenameOutfit", "PromptSaveAvatar", "PromptSetFavorite", "PromptUpdateOutfit", "PromptAllowInventoryReadAccess"]);
  const defaultBlockedServices = new Set(["CaptureService", "FileManagerService", "TextChatService"]);

  const emulatorFlags = [
    { name: "NoClip", note: "Disable collision checks for the local character", on: false, effect: "live" },
    { name: "SpeedHack", note: "Multiplier applied to WalkSpeed and JumpPower", on: false, effect: "live" },
    { name: "BypassAntiCheat", note: "Skip client-side integrity checks", on: true, effect: "next launch" },
    { name: "FakeHWID", note: "Use the configured HWID profile", on: false, effect: "next launch" },
  ];

  const instances = [
    { id: "self", ordinal: 1, username: "combatinkilitastasi", placeId: 123974602339071, jobId: "61e2a7d8-0712-4209-810a-4155bca05fa7", pid: 12844, port: 49712, isSelf: true },
    { id: "inst2", ordinal: 2, username: "AltAccount_01", placeId: 123974602339071, jobId: "61e2a7d8-0712-4209-810a-4155bca05fa7", pid: 9044, port: 49718, isSelf: false },
    { id: "inst3", ordinal: 3, username: "AltAccount_02", placeId: 123974602339071, jobId: "8b1d2f33-993f-4be0-a32e-7a51f0f2b118", pid: 14820, port: 49724, isSelf: false },
  ];

  const initialBatches = [
    {
      batchId: 1, mode: "All", targetCount: 3, payloadBytes: 412, startedMs: 1000, finishedMs: 1128, finished: true,
      instances: [
        { ordinal: 1, pid: 12844, isSelf: true, status: "Success", message: "Executed successfully", logs: [{ timestamp: "21:24:09", message: "Script executed in 4 ms", error: false }] },
        { ordinal: 2, pid: 9044, isSelf: false, status: "Success", message: "Executed successfully", logs: [{ timestamp: "21:24:09", message: "Script executed in 11 ms", error: false }] },
        { ordinal: 3, pid: 14820, isSelf: false, status: "Success", message: "Executed successfully", logs: [{ timestamp: "21:24:09", message: "Script executed in 8 ms", error: false }] },
      ]
    },
    {
      batchId: 2, mode: "Current", targetCount: 1, payloadBytes: 280, startedMs: 2000, finishedMs: 2012, finished: true,
      instances: [
        { ordinal: 1, pid: 12844, isSelf: true, status: "Success", message: "Executed successfully", logs: [{ timestamp: "21:24:11", message: "Script executed in 3 ms", error: false }] },
      ]
    },
  ];

  return {
    welcomeLua, espLua, autoFarmLua, serverHopLua,
    scriptsFolder, workspaceFiles, logs, scriptblox, scriptbloxMore,
    explorerTree, decompiledScripts, autoexecScripts,
    blocklistServices, blocklistFunctions, defaultBlockedFunctions, defaultBlockedServices,
    emulatorFlags, instances, initialBatches,
  };
})();

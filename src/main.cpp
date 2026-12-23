#include <Windows.h>
#include <objbase.h>
#include <ole2.h>

#include "injector.hpp"
#include "orion_offsets.hpp"
#include "resource.h"

#include <WebView2.h>
#include <winhttp.h>
#include <WebView2EnvironmentOptions.h>
#include <commdlg.h>
#include <dwmapi.h>
#include <nlohmann/json.hpp>
#include <shellapi.h>
#include <shlobj.h>
#include <tlhelp32.h>
#include <windowsx.h>
#include <wrl.h>

#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <cwchar>
#include <array>
#include <bcrypt.h>
#include <wincrypt.h>
#include <filesystem>
#include <fstream>
#include <functional>
#include <memory>
#include <mutex>
#include <sstream>
#include <string>
#include <thread>
#include <unordered_map>
#include <vector>

#pragma comment(lib, "bcrypt.lib")
#pragma comment(lib, "crypt32.lib")

namespace
{
namespace fs = std::filesystem;
using json = nlohmann::json;

constexpr UINT WM_APP_EVENT = WM_APP + 71;
constexpr int kResizeBorder = 6;
constexpr UINT_PTR kSmoothDragTimer = 0x0A11;
constexpr UINT kSmoothDragIntervalMs = 8;

struct SmoothDragState
{
    bool active = false;
    POINT startCursor{};
    POINT startWindow{};
    double x = 0.0;
    double y = 0.0;
};

std::wstring Utf8ToWide(const std::string& text)
{
    if (text.empty())
        return {};
    const int size = MultiByteToWideChar(CP_UTF8, 0, text.data(), static_cast<int>(text.size()), nullptr, 0);
    if (size <= 0)
        return {};
    std::wstring out(static_cast<size_t>(size), L'\0');
    MultiByteToWideChar(CP_UTF8, 0, text.data(), static_cast<int>(text.size()), out.data(), size);
    return out;
}

std::string WideToUtf8(const std::wstring& text)
{
    if (text.empty())
        return {};
    const int size = WideCharToMultiByte(CP_UTF8, 0, text.data(), static_cast<int>(text.size()), nullptr, 0, nullptr,
                                         nullptr);
    if (size <= 0)
        return {};
    std::string out(static_cast<size_t>(size), '\0');
    WideCharToMultiByte(CP_UTF8, 0, text.data(), static_cast<int>(text.size()), out.data(), size, nullptr, nullptr);
    return out;
}

fs::path LocalAppData()
{
    wchar_t buffer[MAX_PATH]{};
    const DWORD len = GetEnvironmentVariableW(L"LOCALAPPDATA", buffer, MAX_PATH);
    if (len == 0 || len >= MAX_PATH)
        return fs::path(L".");
    return fs::path(buffer);
}

fs::path UiDirectory()
{
    wchar_t path[MAX_PATH]{};
    const DWORD len = GetModuleFileNameW(nullptr, path, MAX_PATH);
    if (len == 0 || len >= MAX_PATH)
        return fs::path(L".");
    return fs::path(path).parent_path();
}

fs::path UiDataRoot()
{
    return LocalAppData() / L"Orion" / L"ui";
}

// Module shared data folder: %LOCALAPPDATA%\Roblox\Versions\Orion
// (Module.dll is extracted here so its Workspace/Scripts/tabs paths match the
// internal UI and survive Roblox updates.)
fs::path OrionDataRoot()
{
    return LocalAppData() / L"Roblox" / L"Versions" / L"Orion";
}

fs::path ScriptsFolder()
{
    return OrionDataRoot() / L"Scripts";
}

fs::path WorkspaceFolder()
{
    return OrionDataRoot() / L"Workspace";
}

bool WriteFileBytes(const fs::path& path, const void* data, size_t size)
{
    std::error_code ec;
    if (path.has_parent_path())
        fs::create_directories(path.parent_path(), ec);
    std::ofstream out(path, std::ios::binary | std::ios::trunc);
    if (!out)
        return false;
    if (size)
        out.write(static_cast<const char*>(data), static_cast<std::streamsize>(size));
    return out.good();
}

bool WriteFileText(const fs::path& path, const std::string& text)
{
    return WriteFileBytes(path, text.data(), text.size());
}

bool ReadFileText(const fs::path& path, std::string& out)
{
    std::ifstream in(path, std::ios::binary);
    if (!in)
        return false;
    out.assign((std::istreambuf_iterator<char>(in)), std::istreambuf_iterator<char>());
    return true;
}

std::vector<uint8_t> LoadEmbeddedResource(int id)
{
    HMODULE self = GetModuleHandleW(nullptr);
    HRSRC res = FindResourceW(self, MAKEINTRESOURCEW(id), RT_RCDATA);
    if (!res)
        return {};
    const DWORD size = SizeofResource(self, res);
    HGLOBAL loaded = LoadResource(self, res);
    const void* data = loaded ? LockResource(loaded) : nullptr;
    if (!data || size == 0)
        return {};
    return std::vector<uint8_t>(static_cast<const uint8_t*>(data), static_cast<const uint8_t*>(data) + size);
}

bool ExtractEmbeddedResource(int id, const fs::path& dest, bool force = false)
{
    std::error_code ec;
    HMODULE self = GetModuleHandleW(nullptr);
    HRSRC res = FindResourceW(self, MAKEINTRESOURCEW(id), RT_RCDATA);
    if (!res)
        return false;
    const size_t resSize = static_cast<size_t>(SizeofResource(self, res));
    if (fs::is_regular_file(dest, ec) && fs::file_size(dest, ec) == resSize && !ec)
    {
        if (!force)
            return true;
        const auto bytes = LoadEmbeddedResource(id);
        if (bytes.empty())
            return false;
        std::ifstream in(dest, std::ios::binary);
        if (in)
        {
            std::vector<uint8_t> existing(resSize);
            in.read(reinterpret_cast<char*>(existing.data()), static_cast<std::streamsize>(resSize));
            if (in.gcount() == static_cast<std::streamsize>(resSize) && existing == bytes)
                return true;
        }
        return WriteFileBytes(dest, bytes.data(), bytes.size());
    }
    const auto bytes = LoadEmbeddedResource(id);
    if (bytes.empty())
        return false;
    return WriteFileBytes(dest, bytes.data(), bytes.size());
}

struct WebResourceEntry
{
    int id;
    const wchar_t* relative;
};

const WebResourceEntry kWebResources[] = {
    {IDR_WEB_INDEX, L"index.html"},
    {IDR_WEB_STYLE, L"style.css"},
    {IDR_WEB_DATA, L"data.js"},
    {IDR_WEB_THEMES, L"themes.js"},
    {IDR_WEB_ASCII, L"ascii-bg.js"},
    {IDR_WEB_MONACO_SETUP, L"monaco-setup.js"},
    {IDR_WEB_APP, L"app.js"},
    {IDR_WEB_ICON_SOLAR, L"vendor\\icons\\solar_icons.png"},
    {IDR_WEB_ICON_ROBLOX, L"vendor\\icons\\roblox_icons.png"},
    {IDR_WEB_ICON_MARK, L"vendor\\icons\\orion_mark.png"},
    {IDR_WEB_ICON_LOGO, L"vendor\\icons\\orion_logo.png"},
    {IDR_WEB_ROBLOX_ICON_NAMES, L"vendor\\icons\\roblox_icon_names.js"},
    {IDR_WEB_APP_ICON, L"vendor\\icons\\orion_app_icon.png"},
    {IDR_WEB_LAUNCHER_ROBLOX, L"assets\\launchers\\roblox.ico"},
    {IDR_WEB_LAUNCHER_BLOXSTRAP, L"assets\\launchers\\bloxstrap.ico"},
    {IDR_WEB_LAUNCHER_FISHSTRAP, L"assets\\launchers\\fishstrap.ico"},
    {IDR_WEB_LAUNCHER_FROSTSTRAP, L"assets\\launchers\\froststrap.png"},
    {IDR_MONACO_LOADER, L"vendor\\monaco\\vs\\loader.min.js"},
    {IDR_MONACO_EDITOR_MAIN_JS, L"vendor\\monaco\\vs\\editor\\editor.main.js"},
    {IDR_MONACO_EDITOR_MAIN_CSS, L"vendor\\monaco\\vs\\editor\\editor.main.css"},
    {IDR_MONACO_EDITOR_MAIN_NLS, L"vendor\\monaco\\vs\\editor\\editor.main.nls.js"},
    {IDR_MONACO_LUA, L"vendor\\monaco\\vs\\basic-languages\\lua\\lua.js"},
    {IDR_MONACO_CODICON_TTF, L"vendor\\monaco\\vs\\base\\browser\\ui\\codicons\\codicon\\codicon.ttf"},
};

bool ExtractWebAssets(fs::path& outFolder)
{
    outFolder = UiDataRoot();
    std::error_code ec;
    fs::create_directories(outFolder, ec);
    if (ec)
        return false;
    for (const auto& entry : kWebResources)
    {
        // Always overwrite: UI updates can keep the same byte size as the
        // previously extracted copy, so a size check alone would serve stale
        // JavaScript after upgrading OrionUI.exe.
        if (!ExtractEmbeddedResource(entry.id, outFolder / entry.relative, true))
            return false;
    }
    return fs::is_regular_file(outFolder / L"index.html", ec);
}

struct AppState
{
    HWND hwnd = nullptr;
    ICoreWebView2Controller* controller = nullptr;
    ICoreWebView2* webview = nullptr;
    SmoothDragState drag;
};

AppState& App()
{
    static AppState state;
    return state;
}

void PostJsonToWeb(const json& payload)
{
    AppState& app = App();
    if (!app.webview)
        return;
    const std::wstring wide = Utf8ToWide(payload.dump());
    app.webview->PostWebMessageAsJson(wide.c_str());
}

void UpdateWebBounds()
{
    AppState& app = App();
    if (!app.controller || !app.hwnd)
        return;
    RECT rc{};
    GetClientRect(app.hwnd, &rc);
    // The web layer covers the whole client area; rounded corners come from the
    // window region (ApplyWindowRegion) so no host-coloured ring is ever visible.
    RECT bounds{0, 0, rc.right, rc.bottom};
    app.controller->put_Bounds(bounds);
}

// Rounded frameless window: clip the whole window (WebView included) to a 14px
// radius region. Maximized windows stay square so they fill the work area.
void ApplyWindowRegion(HWND hwnd)
{
    if (!hwnd || IsIconic(hwnd))
        return;
    if (IsZoomed(hwnd))
    {
        SetWindowRgn(hwnd, nullptr, TRUE);
        return;
    }
    RECT rc{};
    GetWindowRect(hwnd, &rc);
    const int w = rc.right - rc.left;
    const int h = rc.bottom - rc.top;
    if (w <= 0 || h <= 0)
        return;
    const int diameter = 28; // 14px corner radius
    HRGN rgn = CreateRoundRectRgn(0, 0, w + 1, h + 1, diameter, diameter);
    if (rgn)
        SetWindowRgn(hwnd, rgn, TRUE);
}

void SetClipboardText(const std::string& text)
{
    if (!OpenClipboard(App().hwnd))
        return;
    EmptyClipboard();
    const std::wstring wide = Utf8ToWide(text);
    const SIZE_T bytes = (wide.size() + 1) * sizeof(wchar_t);
    HGLOBAL mem = GlobalAlloc(GMEM_MOVEABLE, bytes);
    if (mem)
    {
        void* data = GlobalLock(mem);
        if (data)
        {
            memcpy(data, wide.c_str(), bytes);
            GlobalUnlock(mem);
            SetClipboardData(CF_UNICODETEXT, mem);
        }
        else
        {
            GlobalFree(mem);
        }
    }
    CloseClipboard();
}

std::string GetClipboardText()
{
    if (!OpenClipboard(App().hwnd))
        return {};
    std::string out;
    HANDLE data = GetClipboardData(CF_UNICODETEXT);
    if (data)
    {
        const wchar_t* text = static_cast<const wchar_t*>(GlobalLock(data));
        if (text)
        {
            out = WideToUtf8(text);
            GlobalUnlock(data);
        }
    }
    CloseClipboard();
    return out;
}

void PostEventFromAnyThread(const json& payload)
{
    auto* message = new std::wstring(Utf8ToWide(payload.dump()));
    if (!PostMessageW(App().hwnd, WM_APP_EVENT, 0, reinterpret_cast<LPARAM>(message)))
        delete message;
}

uint64_t FileTimeToUnixMs(const FILETIME& ft)
{
    ULARGE_INTEGER value{};
    value.LowPart = ft.dwLowDateTime;
    value.HighPart = ft.dwHighDateTime;
    constexpr uint64_t kEpochDiff = 116444736000000000ULL;
    return value.QuadPart > kEpochDiff ? (value.QuadPart - kEpochDiff) / 10000ULL : 0;
}

struct WindowTitleSearch
{
    DWORD pid = 0;
    std::wstring title;
};

BOOL CALLBACK EnumProcWindowTitle(HWND hwnd, LPARAM lparam)
{
    auto* search = reinterpret_cast<WindowTitleSearch*>(lparam);
    DWORD owner = 0;
    GetWindowThreadProcessId(hwnd, &owner);
    if (owner != search->pid || !IsWindowVisible(hwnd))
        return TRUE;
    wchar_t title[256]{};
    if (GetWindowTextW(hwnd, title, 256) > 0)
    {
        search->title = title;
        return FALSE;
    }
    return TRUE;
}

bool ProcessAlive(DWORD pid)
{
    if (!pid)
        return false;
    HANDLE process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pid);
    if (!process)
        return false;
    DWORD exitCode = 0;
    const bool alive = GetExitCodeProcess(process, &exitCode) && exitCode == STILL_ACTIVE;
    CloseHandle(process);
    return alive;
}

// Finds the newest live %LOCALAPPDATA%\Orion\bridge-<pid>.json registration.
bool FindBridgeRegistration(json& out)
{
    std::error_code ec;
    const fs::path folder = LocalAppData() / L"Orion";
    if (!fs::is_directory(folder, ec))
        return false;

    fs::path bestPath;
    fs::file_time_type bestTime{};
    for (const auto& entry : fs::directory_iterator(folder, ec))
    {
        if (ec)
            break;
        if (!entry.is_regular_file())
            continue;
        const std::wstring name = entry.path().filename().wstring();
        if (name.rfind(L"bridge-", 0) != 0 || entry.path().extension() != L".json")
            continue;
        const auto writeTime = entry.last_write_time(ec);
        if (bestPath.empty() || writeTime > bestTime)
        {
            bestPath = entry.path();
            bestTime = writeTime;
        }
    }
    if (bestPath.empty())
        return false;

    // Iterate newest-first candidates until one has a live PID.
    std::vector<std::pair<fs::file_time_type, fs::path>> candidates;
    for (const auto& entry : fs::directory_iterator(folder, ec))
    {
        if (ec)
            break;
        if (!entry.is_regular_file())
            continue;
        const std::wstring name = entry.path().filename().wstring();
        if (name.rfind(L"bridge-", 0) == 0 && entry.path().extension() == L".json")
            candidates.emplace_back(entry.last_write_time(ec), entry.path());
    }
    std::sort(candidates.begin(), candidates.end(), [](const auto& a, const auto& b) { return a.first > b.first; });
    for (const auto& [time, path] : candidates)
    {
        std::string raw;
        if (!ReadFileText(path, raw) || raw.empty())
            continue;
        json reg = json::parse(raw, nullptr, false);
        if (reg.is_discarded() || !reg.is_object())
            continue;
        const DWORD pid = reg.value("pid", 0u);
        const int port = reg.value("port", 0);
        const std::string token = reg.value("token", std::string{});
        if (!ProcessAlive(pid) || port <= 0 || port > 65535 || token.empty())
            continue;
        out = reg;
        return true;
    }
    return false;
}

bool EmulatorReadyForAttach();

bool BridgeRequest(const std::string& method, const json& params, json& result, std::string& error)
{
    if (!EmulatorReadyForAttach())
    {
        error = "Attach is blocked: place Module.dll and the emulator DLL next to OrionUI.exe and wait for the emulator to be installed (close Roblox if it is running).";
        return false;
    }
    json reg;
    if (!FindBridgeRegistration(reg))
    {
        error = "Orion bridge is not available (launch Roblox through the emulator)";
        return false;
    }
    const int port = reg.value("port", 0);
    const std::string token = reg.value("token", std::string{});

    HINTERNET session = WinHttpOpen(L"OrionUI/1.0", WINHTTP_ACCESS_TYPE_NO_PROXY, WINHTTP_NO_PROXY_NAME,
                                    WINHTTP_NO_PROXY_BYPASS, 0);
    if (!session)
    {
        error = "WinHttpOpen failed";
        return false;
    }
    WinHttpSetTimeouts(session, 5000, 5000, 15000, 60000);
    HINTERNET connect = WinHttpConnect(session, L"127.0.0.1", static_cast<INTERNET_PORT>(port), 0);
    if (!connect)
    {
        WinHttpCloseHandle(session);
        error = "WinHttpConnect failed";
        return false;
    }
    HINTERNET request = WinHttpOpenRequest(connect, L"POST", L"/bridge", nullptr, WINHTTP_NO_REFERER,
                                           WINHTTP_DEFAULT_ACCEPT_TYPES, 0);
    if (!request)
    {
        WinHttpCloseHandle(connect);
        WinHttpCloseHandle(session);
        error = "WinHttpOpenRequest failed";
        return false;
    }
    const std::wstring headers = L"Content-Type: application/json\r\nAuthorization: Bearer " + Utf8ToWide(token) + L"\r\n";
    const std::string body = json{{"method", method}, {"params", params}}.dump();
    BOOL ok = WinHttpSendRequest(request, headers.c_str(), static_cast<DWORD>(headers.size()),
                                 const_cast<char*>(body.data()), static_cast<DWORD>(body.size()),
                                 static_cast<DWORD>(body.size()), 0);
    if (ok)
        ok = WinHttpReceiveResponse(request, nullptr);
    std::string response;
    DWORD status = 0;
    DWORD statusSize = sizeof(status);
    if (ok)
        WinHttpQueryHeaders(request, WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER, WINHTTP_HEADER_NAME_BY_INDEX,
                            &status, &statusSize, WINHTTP_NO_HEADER_INDEX);
    while (ok)
    {
        DWORD available = 0;
        if (!WinHttpQueryDataAvailable(request, &available))
        {
            ok = FALSE;
            break;
        }
        if (available == 0)
            break;
        std::string chunk(available, '\0');
        DWORD read = 0;
        if (!WinHttpReadData(request, chunk.data(), available, &read) || read == 0)
            break;
        response.append(chunk.data(), read);
        if (response.size() > 64u * 1024u * 1024u)
            break;
    }
    WinHttpCloseHandle(request);
    WinHttpCloseHandle(connect);
    WinHttpCloseHandle(session);

    if (!ok)
    {
        error = "Bridge request failed";
        return false;
    }
    json parsed = json::parse(response, nullptr, false);
    if (parsed.is_discarded() || !parsed.is_object())
    {
        error = "Bridge returned malformed JSON (HTTP " + std::to_string(status) + ")";
        return false;
    }
    if (!parsed.value("ok", false))
    {
        error = parsed.value("error", std::string("Bridge error"));
        return false;
    }
    result = parsed.contains("result") ? parsed["result"] : json::object();
    return true;
}

bool SafeFileName(const std::string& name, std::wstring& out)
{
    if (name.empty() || name.size() > 200)
        return false;
    for (char c : name)
    {
        if (c == '/' || c == '\\' || c == ':' || c == '*' || c == '?' || c == '"' || c == '<' || c == '>' || c == '|' ||
            c == '\0')
            return false;
    }
    if (name == "." || name == "..")
        return false;
    out = Utf8ToWide(name);
    return !out.empty();
}

fs::path FolderForKind(const std::string& kind)
{
    if (kind == "scripts")
        return ScriptsFolder();
    if (kind == "autoexec")
        return OrionDataRoot() / L"autoexec";
    if (kind == "orion")
        return OrionDataRoot();
    return WorkspaceFolder();
}

json ListFolderFiles(const fs::path& folder)
{
    json files = json::array();
    std::error_code ec;
    if (!fs::is_directory(folder, ec))
        return files;
    for (const auto& entry : fs::directory_iterator(folder, ec))
    {
        if (ec)
            break;
        if (!entry.is_regular_file())
            continue;
        const std::wstring ext = entry.path().extension().wstring();
        std::wstring lower = ext;
        std::transform(lower.begin(), lower.end(), lower.begin(), ::towlower);
        if (lower != L".lua" && lower != L".luau" && lower != L".txt")
            continue;
        files.push_back(json{{"name", WideToUtf8(entry.path().filename().wstring())},
                             {"size", fs::file_size(entry.path(), ec)}});
    }
    std::sort(files.begin(), files.end(), [](const json& a, const json& b) {
        return a.value("name", std::string{}) < b.value("name", std::string{});
    });
    return files;
}

std::string UrlEncodeComponent(const std::string& value)
{
    static const char* const hex = "0123456789ABCDEF";
    std::string out;
    out.reserve(value.size() * 3);
    for (const unsigned char c : value)
    {
        if ((c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '-' || c == '_' || c == '.' || c == '~')
            out.push_back(static_cast<char>(c));
        else
        {
            out.push_back('%');
            out.push_back(hex[c >> 4]);
            out.push_back(hex[c & 0x0F]);
        }
    }
    return out;
}

// HTTPS GET through WinHTTP (used for ScriptBlox so the browser works without
// injecting the module into Roblox).
bool WinHttpHttpsRequest(const wchar_t* method, const std::wstring& hostName, const std::wstring& path,
                         const std::string& body, const wchar_t* extraHeaders, std::string& response, std::string& error)
{
    HINTERNET session = WinHttpOpen(L"OrionUI/1.0", WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY, WINHTTP_NO_PROXY_NAME,
                                    WINHTTP_NO_PROXY_BYPASS, 0);
    if (!session)
        session = WinHttpOpen(L"OrionUI/1.0", WINHTTP_ACCESS_TYPE_DEFAULT_PROXY, WINHTTP_NO_PROXY_NAME,
                              WINHTTP_NO_PROXY_BYPASS, 0);
    if (!session)
    {
        error = "WinHttpOpen failed";
        return false;
    }
    WinHttpSetTimeouts(session, 8000, 8000, 15000, 60000);
    HINTERNET connect = WinHttpConnect(session, hostName.c_str(), INTERNET_DEFAULT_HTTPS_PORT, 0);
    if (!connect)
    {
        WinHttpCloseHandle(session);
        error = "Could not reach " + WideToUtf8(hostName);
        return false;
    }
    HINTERNET request = WinHttpOpenRequest(connect, method, path.c_str(), nullptr, WINHTTP_NO_REFERER,
                                           WINHTTP_DEFAULT_ACCEPT_TYPES, WINHTTP_FLAG_SECURE);
    if (!request)
    {
        WinHttpCloseHandle(connect);
        WinHttpCloseHandle(session);
        error = "WinHttpOpenRequest failed";
        return false;
    }
    DWORD redirectPolicy = WINHTTP_OPTION_REDIRECT_POLICY_ALWAYS;
    WinHttpSetOption(request, WINHTTP_OPTION_REDIRECT_POLICY, &redirectPolicy, sizeof(redirectPolicy));
    std::wstring headers =
        L"Accept: application/json,text/html;q=0.9,*/*;q=0.8\r\n"
        L"Accept-Language: en-US,en;q=0.9\r\n"
        L"User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36\r\n";
    if (extraHeaders)
        headers += extraHeaders;
    BOOL ok = WinHttpSendRequest(request, headers.c_str(), static_cast<DWORD>(-1),
                                 body.empty() ? WINHTTP_NO_REQUEST_DATA : const_cast<char*>(body.data()),
                                 static_cast<DWORD>(body.size()), static_cast<DWORD>(body.size()), 0);
    if (ok)
        ok = WinHttpReceiveResponse(request, nullptr);
    DWORD status = 0;
    DWORD statusSize = sizeof(status);
    if (ok)
        WinHttpQueryHeaders(request, WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER, WINHTTP_HEADER_NAME_BY_INDEX,
                            &status, &statusSize, WINHTTP_NO_HEADER_INDEX);
    while (ok)
    {
        DWORD available = 0;
        if (!WinHttpQueryDataAvailable(request, &available))
        {
            ok = FALSE;
            break;
        }
        if (available == 0)
            break;
        std::string chunk(available, '\0');
        DWORD read = 0;
        if (!WinHttpReadData(request, chunk.data(), available, &read) || read == 0)
            break;
        response.append(chunk.data(), read);
        if (response.size() > 128u * 1024u * 1024u)
            break;
    }
    WinHttpCloseHandle(request);
    WinHttpCloseHandle(connect);
    WinHttpCloseHandle(session);
    if (!ok)
    {
        error = "Request to " + WideToUtf8(hostName) + " failed";
        return false;
    }
    if (status != 200)
    {
        error = "HTTP " + std::to_string(status) + " from " + WideToUtf8(hostName);
        return false;
    }
    return true;
}

bool WinHttpGetHttps(const std::wstring& hostName, const std::wstring& path, std::string& response, std::string& error)
{
    return WinHttpHttpsRequest(L"GET", hostName, path, {}, nullptr, response, error);
}

bool WinHttpPostJsonHttps(const std::wstring& hostName, const std::wstring& path, const std::string& body,
                          std::string& response, std::string& error)
{
    return WinHttpHttpsRequest(L"POST", hostName, path, body, L"Content-Type: application/json\r\n", response, error);
}

// ---------------------------------------------------------------------------
// External LocalPlayer finder (reads Roblox memory using Orion offsets)
// ---------------------------------------------------------------------------
struct ExternalClientIdentity
{
    std::string username;
    std::string displayName;
    uint64_t userId = 0;
    uint64_t placeId = 0;
};

bool ReadProcMem(HANDLE process, uintptr_t address, void* out, size_t size)
{
    if (!process || !address || !out || !size)
        return false;
    SIZE_T got = 0;
    return ReadProcessMemory(process, reinterpret_cast<LPCVOID>(address), out, size, &got) && got == size;
}

template <typename T> bool ReadProcVal(HANDLE process, uintptr_t address, T& out)
{
    return ReadProcMem(process, address, &out, sizeof(T));
}

uintptr_t GetRemoteMainModuleBase(DWORD pid)
{
    uintptr_t base = 0;
    HANDLE snap = CreateToolhelp32Snapshot(TH32CS_SNAPMODULE | TH32CS_SNAPMODULE32, pid);
    if (snap == INVALID_HANDLE_VALUE)
        return 0;
    MODULEENTRY32W entry{};
    entry.dwSize = sizeof(entry);
    if (Module32FirstW(snap, &entry))
        base = reinterpret_cast<uintptr_t>(entry.modBaseAddr);
    CloseHandle(snap);
    return base;
}

// MSVC std::string (SSO): size at +0x10, capacity at +0x18, heap pointer at +0
// when capacity >= 16, otherwise inline chars at +0.
bool TryReadSsoString(HANDLE process, uintptr_t address, std::string& out)
{
    if (!process || !address)
        return false;
    unsigned char buf[0x20]{};
    if (!ReadProcMem(process, address, buf, sizeof(buf)))
        return false;
    uint64_t length = 0;
    uint64_t capacity = 0;
    std::memcpy(&length, buf + 0x10, sizeof(length));
    std::memcpy(&capacity, buf + 0x18, sizeof(capacity));
    if (length == 0 || length > 96 || capacity < length || capacity > 0x2000)
        return false;
    char text[97]{};
    if (capacity >= 16)
    {
        uintptr_t data = 0;
        std::memcpy(&data, buf, sizeof(data));
        if (!data || !ReadProcMem(process, data, text, static_cast<size_t>(length)))
            return false;
    }
    else
    {
        std::memcpy(text, buf, static_cast<size_t>(length));
    }
    for (uint64_t i = 0; i < length; ++i)
    {
        const unsigned char c = static_cast<unsigned char>(text[i]);
        if (c < 0x20 || c == 0x7F)
            return false;
    }
    out.assign(text, static_cast<size_t>(length));
    return true;
}

bool ReadInstanceClassName(HANDLE process, uintptr_t instance, std::string& out)
{
    uintptr_t descriptor = 0;
    if (!ReadProcVal(process, instance + OrionOffsets::Instance::ClassDescriptor, descriptor) || !descriptor)
        return false;
    uintptr_t nameObject = 0;
    if (ReadProcVal(process, descriptor + OrionOffsets::Instance::ClassName, nameObject) && nameObject &&
        TryReadSsoString(process, nameObject, out))
        return true;
    return TryReadSsoString(process, descriptor + OrionOffsets::Instance::ClassName, out);
}

bool ReadInstanceName(HANDLE process, uintptr_t instance, std::string& out)
{
    uintptr_t container = 0;
    if (ReadProcVal(process, instance + OrionOffsets::Instance::NameContainer, container) && container)
    {
        if (TryReadSsoString(process, container + OrionOffsets::Instance::Name, out))
            return true;
        if (TryReadSsoString(process, container + 0x8, out))
            return true;
    }
    return false;
}

bool ReadInstanceChildren(HANDLE process, uintptr_t instance, std::vector<uintptr_t>& out)
{
    uintptr_t container = 0;
    if (!ReadProcVal(process, instance + OrionOffsets::Instance::ChildrenStart, container) || !container)
        return false;
    uintptr_t first = 0;
    uintptr_t last = 0;
    if (!ReadProcVal(process, container, first) || !first)
        return false;
    if (!ReadProcVal(process, container + OrionOffsets::Instance::ChildrenEnd, last))
        return false;
    if (last <= first)
        return false;
    const uintptr_t stride = OrionOffsets::Instance::ChildrenStride;
    uint64_t bytes = static_cast<uint64_t>(last - first);
    if (bytes > stride * 4096ULL)
        bytes = stride * 4096ULL;
    const size_t count = static_cast<size_t>(bytes / stride);
    out.reserve(count);
    for (size_t i = 0; i < count; ++i)
    {
        uintptr_t child = 0;
        if (!ReadProcVal(process, first + i * stride, child) || !child)
            break;
        out.push_back(child);
    }
    return !out.empty();
}

bool ReadExternalClientIdentity(DWORD pid, ExternalClientIdentity& out)
{
    HANDLE process = OpenProcess(PROCESS_VM_READ | PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pid);
    if (!process)
        return false;
    bool ok = false;
    const uintptr_t base = GetRemoteMainModuleBase(pid);
    if (base)
    {
        uintptr_t fake = 0;
        uintptr_t dataModel = 0;
        if (ReadProcVal(process, base + OrionOffsets::FakeDataModelPointer, fake) && fake &&
            ReadProcVal(process, fake + OrionOffsets::FakeDataModelToDataModel, dataModel) && dataModel)
        {
            uint64_t placeId = 0;
            if (ReadProcVal(process, dataModel + OrionOffsets::DataModel::PlaceId, placeId))
                out.placeId = placeId;
            std::vector<uintptr_t> children;
            if (ReadInstanceChildren(process, dataModel, children))
            {
                uintptr_t players = 0;
                for (uintptr_t child : children)
                {
                    std::string className;
                    if (ReadInstanceClassName(process, child, className) && className == "Players")
                    {
                        players = child;
                        break;
                    }
                }
                if (players)
                {
                    uintptr_t localPlayer = 0;
                    if (ReadProcVal(process, players + OrionOffsets::Player::LocalPlayer, localPlayer) && localPlayer)
                    {
                        std::string name;
                        if (ReadInstanceName(process, localPlayer, name))
                        {
                            out.username = name;
                            ok = true;
                        }
                        uint64_t userId = 0;
                        if (ReadProcVal(process, localPlayer + OrionOffsets::Player::UserId, userId))
                            out.userId = userId;
                        std::string displayName;
                        if (TryReadSsoString(process, localPlayer + OrionOffsets::Player::DisplayName, displayName))
                            out.displayName = displayName;
                        else
                        {
                            uintptr_t displayPtr = 0;
                            if (ReadProcVal(process, localPlayer + OrionOffsets::Player::DisplayName, displayPtr) &&
                                displayPtr && TryReadSsoString(process, displayPtr, displayName))
                                out.displayName = displayName;
                        }
                    }
                }
            }
        }
    }
    CloseHandle(process);
    if (ok && out.displayName.empty())
        out.displayName = out.username;
    return ok;
}

std::string ResolveAvatarUrl(const std::string& username, uint64_t& userId)
{
    std::string error;
    if (userId == 0 && !username.empty())
    {
        const std::string body = "{\"usernames\":[" + json(username).dump() + "],\"excludeBannedUsers\":false}";
        std::string response;
        if (WinHttpPostJsonHttps(L"users.roblox.com", L"/v1/usernames/users", body, response, error))
        {
            json parsed = json::parse(response, nullptr, false);
            if (!parsed.is_discarded() && parsed.contains("data") && parsed["data"].is_array() && !parsed["data"].empty() &&
                parsed["data"][0].contains("id") && parsed["data"][0]["id"].is_number())
                userId = parsed["data"][0]["id"].get<uint64_t>();
        }
    }
    if (userId == 0)
        return {};
    const std::wstring path = L"/v1/users/avatar-headshot?userIds=" + std::to_wstring(userId) +
                              L"&size=150x150&format=Png&isCircular=false";
    std::string response;
    if (!WinHttpGetHttps(L"thumbnails.roblox.com", path, response, error))
        return {};
    json parsed = json::parse(response, nullptr, false);
    if (!parsed.is_discarded() && parsed.contains("data") && parsed["data"].is_array() && !parsed["data"].empty() &&
        parsed["data"][0].contains("imageUrl") && parsed["data"][0]["imageUrl"].is_string())
        return parsed["data"][0]["imageUrl"].get<std::string>();
    return {};
}

struct CachedClientIdentity
{
    std::string username;
    std::string displayName;
    std::string avatarUrl;
    std::string avatarKey;
    uint64_t userId = 0;
    uint64_t placeId = 0;
    uint64_t lastAttempt = 0;
    uint64_t lastGood = 0;
    bool resolving = false;
    bool hasIdentity = false;
};

std::mutex g_clientIdentityMutex;
std::unordered_map<DWORD, CachedClientIdentity> g_clientIdentity;

// Fallback for the Roblox home/menu screen (no LocalPlayer yet): the logged-in
// account name/id are stored in Roblox's appStorage.json.
bool ReadAppStorageAccount(std::string& username, std::string& displayName, uint64_t& userId)
{
    std::error_code ec;
    const fs::path path = LocalAppData() / L"Roblox" / L"LocalStorage" / L"appStorage.json";
    std::string raw;
    if (!ReadFileText(path, raw) || raw.empty())
        return false;
    const json parsed = json::parse(raw, nullptr, false);
    if (parsed.is_discarded() || !parsed.is_object())
        return false;
    bool ok = false;
    const auto nameIt = parsed.find("Username");
    if (nameIt != parsed.end() && nameIt->is_string() && !nameIt->get<std::string>().empty())
    {
        username = nameIt->get<std::string>();
        ok = true;
    }
    const auto displayIt = parsed.find("DisplayName");
    if (displayIt != parsed.end() && displayIt->is_string())
        displayName = displayIt->get<std::string>();
    const auto idIt = parsed.find("UserId");
    if (idIt != parsed.end())
    {
        if (idIt->is_number_unsigned())
            userId = idIt->get<uint64_t>();
        else if (idIt->is_number_integer())
            userId = static_cast<uint64_t>(idIt->get<long long>());
        else if (idIt->is_number_float())
            userId = static_cast<uint64_t>(idIt->get<double>());
        else if (idIt->is_string())
        {
            try
            {
                userId = std::stoull(idIt->get<std::string>());
            }
            catch (...)
            {
            }
        }
    }
    if (ok && displayName.empty())
        displayName = username;
    return ok;
}

void RefreshClientIdentityAsync(DWORD pid)
{
    ExternalClientIdentity identity;
    bool has = ReadExternalClientIdentity(pid, identity);
    // Guard against a mis-read UserId pointer; Roblox user ids are well below 1e12.
    if (has && (identity.userId == 0 || identity.userId > 1000000000000ULL))
        identity.userId = 0;
    ExternalClientIdentity account;
    const bool hasAccount = ReadAppStorageAccount(account.username, account.displayName, account.userId);
    if (!has || identity.username.empty())
    {
        if (hasAccount)
        {
            identity = account;
            has = true;
        }
    }
    else if (hasAccount && account.username == identity.username)
    {
        // Same logged-in account: appStorage has the authoritative UserId/DisplayName.
        if (account.userId)
            identity.userId = account.userId;
        if (identity.displayName.empty() && !account.displayName.empty())
            identity.displayName = account.displayName;
    }
    if (has && identity.displayName.empty())
        identity.displayName = identity.username;
    std::string username;
    uint64_t userId = 0;
    std::string avatarKey;
    {
        std::lock_guard<std::mutex> lock(g_clientIdentityMutex);
        CachedClientIdentity& cached = g_clientIdentity[pid];
        if (has)
        {
            if (!identity.username.empty())
                cached.username = identity.username;
            if (!identity.displayName.empty())
                cached.displayName = identity.displayName;
            if (identity.userId)
                cached.userId = identity.userId;
            if (identity.placeId)
                cached.placeId = identity.placeId;
            cached.hasIdentity = true;
            cached.lastGood = GetTickCount64();
        }
        username = cached.username;
        userId = cached.userId;
        avatarKey = cached.avatarKey;
    }
    if (has && (!username.empty() || userId != 0))
    {
        std::string wantKey = username + "#" + std::to_string(userId);
        if (avatarKey != wantKey)
        {
            uint64_t resolvedId = userId;
            const std::string url = ResolveAvatarUrl(username, resolvedId);
            if (resolvedId != 0)
                wantKey = username + "#" + std::to_string(resolvedId);
            std::lock_guard<std::mutex> lock(g_clientIdentityMutex);
            CachedClientIdentity& cached = g_clientIdentity[pid];
            cached.avatarKey = wantKey;
            if (!url.empty())
                cached.avatarUrl = url;
            if (resolvedId != 0)
                cached.userId = resolvedId;
        }
    }
    std::lock_guard<std::mutex> lock(g_clientIdentityMutex);
    auto it = g_clientIdentity.find(pid);
    if (it != g_clientIdentity.end())
    {
        it->second.resolving = false;
        it->second.lastAttempt = GetTickCount64();
    }
}

json ClientIdentityForPid(DWORD pid)
{
    json out{{"username", ""}, {"displayName", ""}, {"userId", 0}, {"placeId", 0}, {"avatarUrl", ""}};
    const uint64_t now = GetTickCount64();
    bool spawn = false;
    {
        std::lock_guard<std::mutex> lock(g_clientIdentityMutex);
        CachedClientIdentity& cached = g_clientIdentity[pid];
        if (!cached.resolving && now - cached.lastAttempt >= 900 &&
            (!cached.hasIdentity || now - cached.lastGood >= 1800))
        {
            cached.resolving = true;
            cached.lastAttempt = now;
            spawn = true;
        }
        out["username"] = cached.username;
        out["displayName"] = cached.displayName;
        out["userId"] = cached.userId;
        out["placeId"] = cached.placeId;
        out["avatarUrl"] = cached.avatarUrl;
    }
    if (spawn)
        std::thread([pid]() { RefreshClientIdentityAsync(pid); }).detach();
    return out;
}

// ---------------------------------------------------------------------------
// Saved accounts (cookie jars copied from RobloxCookies.dat)
// ---------------------------------------------------------------------------
fs::path AccountsFolder()
{
    return LocalAppData() / L"Orion" / L"accounts";
}

fs::path RobloxCookieFile()
{
    return LocalAppData() / L"Roblox" / L"LocalStorage" / L"RobloxCookies.dat";
}

bool SafeAccountId(const std::string& id)
{
    if (id.empty() || id.size() > 80)
        return false;
    for (const char c : id)
    {
        if (!((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '_' || c == '-'))
            return false;
    }
    return true;
}

std::string MakeAccountId(const std::string& username, uint64_t userId)
{
    std::string base = userId ? ("u" + std::to_string(userId)) : username;
    std::string safe;
    for (const char c : base)
    {
        if ((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '_' || c == '-')
            safe.push_back(c);
    }
    if (safe.empty())
        safe = "account";
    if (safe.size() > 70)
        safe.resize(70);
    return safe;
}

bool CopyFileBinary(const fs::path& from, const fs::path& to)
{
    std::ifstream in(from, std::ios::binary);
    if (!in)
        return false;
    if (to.has_parent_path())
    {
        std::error_code ec;
        fs::create_directories(to.parent_path(), ec);
    }
    std::ofstream out(to, std::ios::binary | std::ios::trunc);
    if (!out)
        return false;
    out << in.rdbuf();
    return out.good();
}

json LoadSavedAccounts()
{
    json list = json::array();
    std::error_code ec;
    const fs::path folder = AccountsFolder();
    if (!fs::is_directory(folder, ec))
        return list;
    for (const auto& entry : fs::directory_iterator(folder, ec))
    {
        if (ec)
            break;
        if (!entry.is_regular_file() || entry.path().extension() != L".json")
            continue;
        std::string raw;
        if (!ReadFileText(entry.path(), raw) || raw.empty())
            continue;
        json item = json::parse(raw, nullptr, false);
        if (item.is_discarded() || !item.is_object())
            continue;
        const std::string id = item.value("id", std::string{});
        if (!SafeAccountId(id))
            continue;
        const fs::path cookie = folder / (Utf8ToWide(id) + L".dat");
        item["hasCookie"] = fs::is_regular_file(cookie, ec);
        list.push_back(std::move(item));
    }
    std::sort(list.begin(), list.end(), [](const json& a, const json& b) {
        return a.value("savedAt", 0.0) > b.value("savedAt", 0.0);
    });
    return list;
}

bool SaveAccountFromCookie(const json& msg, std::string& error)
{
    const std::string username = msg.value("username", std::string{});
    if (username.empty())
    {
        error = "Account username is not known yet";
        return false;
    }
    uint64_t userId = 0;
    if (msg.contains("userId"))
    {
        if (msg["userId"].is_number_unsigned())
            userId = msg["userId"].get<uint64_t>();
        else if (msg["userId"].is_number_integer())
            userId = static_cast<uint64_t>(msg["userId"].get<long long>());
        else if (msg["userId"].is_string())
        {
            try
            {
                userId = std::stoull(msg["userId"].get<std::string>());
            }
            catch (...)
            {
            }
        }
    }
    uint64_t placeId = 0;
    if (msg.contains("placeId") && msg["placeId"].is_number())
        placeId = static_cast<uint64_t>(msg["placeId"].get<double>());
    std::string displayName = msg.value("displayName", std::string{});
    if (displayName.empty())
        displayName = username;
    const std::string avatarUrl = msg.value("avatarUrl", std::string{});
    std::error_code ec;
    const fs::path cookieSrc = RobloxCookieFile();
    if (!fs::is_regular_file(cookieSrc, ec))
    {
        error = "RobloxCookies.dat was not found (log into Roblox first)";
        return false;
    }
    const fs::path folder = AccountsFolder();
    fs::create_directories(folder, ec);
    const std::string id = MakeAccountId(username, userId);
    const fs::path cookieDst = folder / (Utf8ToWide(id) + L".dat");
    if (!CopyFileBinary(cookieSrc, cookieDst))
    {
        error = "Could not copy Roblox cookies";
        return false;
    }
    const double savedAt = static_cast<double>(
        std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::system_clock::now().time_since_epoch()).count());
    const json record{{"id", id}, {"username", username}, {"displayName", displayName}, {"userId", userId},
                      {"avatarUrl", avatarUrl}, {"placeId", placeId}, {"savedAt", savedAt}};
    WriteFileText(folder / (Utf8ToWide(id) + L".json"), record.dump());
    return true;
}

bool DeleteSavedAccount(const std::string& id)
{
    if (!SafeAccountId(id))
        return false;
    std::error_code ec;
    const fs::path folder = AccountsFolder();
    bool removed = fs::remove(folder / (Utf8ToWide(id) + L".json"), ec) && !ec;
    fs::remove(folder / (Utf8ToWide(id) + L".dat"), ec);
    return removed;
}

std::string SanitizeRobloxCookie(const std::string& raw)
{
    std::string c = raw;
    auto trim = [](std::string& s) {
        size_t a = 0, b = s.size();
        while (a < b && (unsigned char)s[a] <= ' ') ++a;
        while (b > a && (unsigned char)s[b - 1] <= ' ') --b;
        s = s.substr(a, b - a);
    };
    trim(c);
    if (c.size() >= 15 && _strnicmp(c.c_str(), ".ROBLOSECURITY=", 15) == 0)
        c = c.substr(15);
    trim(c);
    if (c.size() >= 2 && ((c.front() == '"' && c.back() == '"') || (c.front() == '\'' && c.back() == '\'')))
        c = c.substr(1, c.size() - 2);
    trim(c);
    return c;
}

// Validate a .ROBLOSECURITY cookie against Roblox and save it as a launchable
// account (SUQUI AccountManager flow: users/authenticated + avatar headshot).
bool AddAccountFromCookie(const std::string& rawCookie, json& outAccount, std::string& error)
{
    const std::string cookie = SanitizeRobloxCookie(rawCookie);
    if (cookie.empty() || cookie.size() > 4096)
    {
        error = "Paste a valid .ROBLOSECURITY cookie";
        return false;
    }
    const std::wstring cookieHeader = L"Cookie: .ROBLOSECURITY=" + Utf8ToWide(cookie) + L"\r\n";
    std::string body;
    std::string reqError;
    if (!WinHttpHttpsRequest(L"GET", L"users.roblox.com", L"/v1/users/authenticated", {}, cookieHeader.c_str(), body, reqError))
    {
        error = "Cookie validation failed (" + reqError + ")";
        return false;
    }
    json info = json::parse(body, nullptr, false);
    if (info.is_discarded() || !info.is_object() || !info.contains("id"))
    {
        error = "Roblox rejected this cookie (check that it is not expired)";
        return false;
    }
    uint64_t userId = 0;
    if (info["id"].is_number_unsigned()) userId = info["id"].get<uint64_t>();
    else if (info["id"].is_number_integer()) userId = static_cast<uint64_t>(info["id"].get<long long>());
    const std::string username = info.value("name", std::string{});
    std::string displayName = info.value("displayName", std::string{});
    if (displayName.empty()) displayName = username;
    if (username.empty() || !userId)
    {
        error = "Roblox returned an incomplete account";
        return false;
    }
    std::string avatarUrl;
    std::string thumbError;
    std::string thumbBody;
    if (WinHttpGetHttps(L"thumbnails.roblox.com",
                        L"/v1/users/avatar-headshot?userIds=" + std::to_wstring(userId) +
                            L"&size=150x150&format=Png&isCircular=false",
                        thumbBody, thumbError))
    {
        json thumbs = json::parse(thumbBody, nullptr, false);
        if (!thumbs.is_discarded() && thumbs.is_object() && thumbs.contains("data") &&
            thumbs["data"].is_array() && !thumbs["data"].empty())
            avatarUrl = thumbs["data"][0].value("imageUrl", std::string{});
    }
    const std::string id = MakeAccountId(username, userId);
    if (!SafeAccountId(id))
    {
        error = "Could not create a safe account id";
        return false;
    }
    std::error_code ec;
    const fs::path folder = AccountsFolder();
    fs::create_directories(folder, ec);
    if (ec)
    {
        error = "Could not create the accounts folder";
        return false;
    }
    if (!WriteFileText(folder / (Utf8ToWide(id) + L".dat"), cookie))
    {
        error = "Could not save the account cookie";
        return false;
    }
    const double savedAt = static_cast<double>(
        std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::system_clock::now().time_since_epoch()).count());
    const json record{{"id", id}, {"username", username}, {"displayName", displayName}, {"userId", userId},
                      {"avatarUrl", avatarUrl}, {"placeId", 0}, {"savedAt", savedAt}, {"hasCookie", true}};
    WriteFileText(folder / (Utf8ToWide(id) + L".json"), record.dump());
    outAccount = record;
    return true;
}

std::string ReadAccountCookie(const std::string& id, std::string& error)
{
    if (!SafeAccountId(id))
    {
        error = "Invalid account id";
        return {};
    }
    std::string raw;
    const fs::path cookie = AccountsFolder() / (Utf8ToWide(id) + L".dat");
    if (!ReadFileText(cookie, raw) || raw.empty())
    {
        error = "Cookie missing for this account";
        return {};
    }
    return SanitizeRobloxCookie(raw);
}

struct RobloxVersionFolder
{
    fs::path folder;
    fs::path exe;
    fs::file_time_type time{};
    std::wstring launcher;
};

std::wstring LauncherLabelForVersionsRoot(const fs::path& versionsRoot)
{
    const fs::path base = versionsRoot.parent_path();
    const std::wstring name = base.filename().wstring();
    if (!name.empty() && _wcsicmp(name.c_str(), L"Roblox") != 0)
        return name;
    // Standard %LOCALAPPDATA%\Roblox\Versions sits directly under AppData\Local
    // (or Roaming); anything deeper like <launcher>\roblox\Versions belongs to
    // that launcher folder.
    const std::wstring parent = base.parent_path().filename().wstring();
    if (parent.empty() || _wcsicmp(parent.c_str(), L"Local") == 0 || _wcsicmp(parent.c_str(), L"Roaming") == 0 ||
        _wcsicmp(parent.c_str(), L"LocalLow") == 0)
        return name.empty() ? std::wstring(L"Roblox") : name;
    return parent;
}

// Auto-detects Roblox version folders installed by the official bootstrapper and
// popular launchers (Bloxstrap, Fishstrap, Froststrap, Voidstrap, Corestrap,
// Exploitstrap, ...). Launchers keep their own <Launcher>\Versions folder under
// %LOCALAPPDATA%, or nest it one level deeper (<Launcher>\roblox\Versions), so
// both layouts are scanned.
std::vector<RobloxVersionFolder> DetectRobloxVersionFolders()
{
    std::vector<RobloxVersionFolder> out;
    std::vector<fs::path> roots;
    auto addRoot = [&](const fs::path& root) {
        std::error_code ec;
        if (!fs::is_directory(root, ec))
            return;
        for (const auto& existing : roots)
        {
            std::error_code cmpEc;
            if (fs::equivalent(existing, root, cmpEc))
                return;
        }
        roots.push_back(root);
    };
    const fs::path local = LocalAppData();
    addRoot(local / L"Roblox" / L"Versions");
    static const wchar_t* const kKnownLaunchers[] = {
        L"Bloxstrap", L"Fishstrap", L"Froststrap", L"Voidstrap", L"Corestrap", L"Exploitstrap",
        L"BloxstrapDev", L"Voltstrap", L"Hydrogen", L"Wave", L"Swiftstrap",
    };
    for (const wchar_t* name : kKnownLaunchers)
        addRoot(local / name / L"Versions");
    // Generic discovery: any %LOCALAPPDATA%\<name>\Versions,
    // %LOCALAPPDATA%\<name>\roblox\Versions or %APPDATA%\<name>\Versions.
    std::vector<fs::path> bases{local};
    wchar_t appDataBuf[MAX_PATH]{};
    const DWORD appDataLen = GetEnvironmentVariableW(L"APPDATA", appDataBuf, MAX_PATH);
    if (appDataLen > 0 && appDataLen < MAX_PATH)
        bases.emplace_back(appDataBuf);
    for (const fs::path& base : bases)
    {
        std::error_code ec;
        if (!fs::is_directory(base, ec))
            continue;
        for (const auto& entry : fs::directory_iterator(base, ec))
        {
            if (ec)
                break;
            std::error_code dirEc;
            if (!entry.is_directory(dirEc))
                continue;
            addRoot(entry.path() / L"Versions");
            std::error_code subEc;
            for (const auto& sub : fs::directory_iterator(entry.path(), subEc))
            {
                if (subEc)
                    break;
                std::error_code subDirEc;
                if (!sub.is_directory(subDirEc))
                    continue;
                const std::wstring subName = sub.path().filename().wstring();
                if (_wcsicmp(subName.c_str(), L"roblox") != 0)
                    continue;
                addRoot(sub.path() / L"Versions");
            }
        }
    }
    for (const fs::path& root : roots)
    {
        const std::wstring launcher = LauncherLabelForVersionsRoot(root);
        std::error_code ec;
        for (const auto& entry : fs::directory_iterator(root, ec))
        {
            if (ec)
                break;
            std::error_code dirEc;
            if (!entry.is_directory(dirEc))
                continue;
            const fs::path exe = entry.path() / L"RobloxPlayerBeta.exe";
            std::error_code exeEc;
            if (!fs::is_regular_file(exe, exeEc))
                continue;
            const auto time = fs::last_write_time(exe, exeEc);
            if (exeEc)
                continue;
            out.push_back(RobloxVersionFolder{entry.path(), exe, time, launcher});
        }
    }
    return out;
}

std::wstring FindRobloxPlayerExecutable()
{
    const auto pids = OrionUI::FindRobloxProcesses();
    for (DWORD pid : pids)
    {
        HANDLE process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pid);
        if (!process)
            continue;
        wchar_t image[MAX_PATH]{};
        DWORD length = MAX_PATH;
        if (QueryFullProcessImageNameW(process, 0, image, &length))
        {
            CloseHandle(process);
            return image;
        }
        CloseHandle(process);
    }
    fs::path best;
    fs::file_time_type bestTime{};
    for (const auto& version : DetectRobloxVersionFolders())
    {
        if (best.empty() || version.time > bestTime)
        {
            best = version.exe;
            bestTime = version.time;
        }
    }
    return best.empty() ? std::wstring{} : best.wstring();
}

bool LaunchSavedAccounts(const std::vector<std::string>& ids, std::vector<std::string>& launched, std::string& error)
{
    const std::wstring exe = FindRobloxPlayerExecutable();
    if (exe.empty())
    {
        error = "RobloxPlayerBeta.exe was not found";
        return false;
    }
    const fs::path cookiePath = RobloxCookieFile();
    std::string originalCookie;
    const bool hadOriginal = ReadFileText(cookiePath, originalCookie) && !originalCookie.empty();
    const fs::path folder = AccountsFolder();
    bool any = false;
    for (const auto& id : ids)
    {
        if (!SafeAccountId(id))
            continue;
        const fs::path savedCookie = folder / (Utf8ToWide(id) + L".dat");
        if (!CopyFileBinary(savedCookie, cookiePath))
            continue;
        HINSTANCE launchedExe = ShellExecuteW(nullptr, L"open", exe.c_str(), nullptr, nullptr, SW_SHOWNORMAL);
        if (reinterpret_cast<intptr_t>(launchedExe) <= 32)
            continue;
        launched.push_back(id);
        any = true;
        Sleep(1600);
    }
    if (hadOriginal)
        WriteFileText(cookiePath, originalCookie);
    if (!any)
        error = "No saved account with cookies could be launched";
    return any;
}

json BrowserFetchScriptBlox(const std::string& query, int page, std::string& error)
{
    std::string pathUtf8;
    if (query.empty())
        pathUtf8 = "/api/script/fetch?page=" + std::to_string(page);
    else
        pathUtf8 = "/api/script/search?q=" + UrlEncodeComponent(query) + "&page=" + std::to_string(page) + "&mode=free";
    std::string body;
    if (!WinHttpGetHttps(L"scriptblox.com", Utf8ToWide(pathUtf8), body, error))
        return json();
    const json root = json::parse(body, nullptr, false);
    if (root.is_discarded() || !root.is_object())
    {
        error = "Invalid ScriptBlox response";
        return json();
    }
    const auto resultIt = root.find("result");
    if (resultIt == root.end() || !resultIt->is_object() || !resultIt->contains("scripts") ||
        !(*resultIt)["scripts"].is_array())
    {
        error = "ScriptBlox returned no results";
        return json();
    }
    const json& result = *resultIt;
    int totalPages = 1;
    if (result.contains("totalPages") && result["totalPages"].is_number())
        totalPages = std::max(1, result["totalPages"].get<int>());

    auto getString = [](const json& object, const char* key) -> std::string {
        auto it = object.find(key);
        if (it == object.end() || it->is_null())
            return {};
        if (it->is_string())
            return it->get<std::string>();
        if (it->is_number() || it->is_boolean())
            return it->dump();
        return {};
    };
    auto getInt = [](const json& object, const char* key) -> int {
        auto it = object.find(key);
        if (it == object.end())
            return 0;
        if (it->is_number())
            return it->get<int>();
        if (it->is_string())
        {
            try
            {
                return std::stoi(it->get<std::string>());
            }
            catch (...)
            {
            }
        }
        return 0;
    };
    auto getBool = [](const json& object, const char* key) -> bool {
        auto it = object.find(key);
        if (it == object.end())
            return false;
        if (it->is_boolean())
            return it->get<bool>();
        if (it->is_number())
            return it->get<double>() != 0;
        return false;
    };

    json items = json::array();
    for (const auto& item : result["scripts"])
    {
        if (!item.is_object())
            continue;
        std::string title = getString(item, "title");
        if (title.empty())
            title = "Untitled";
        const std::string slug = getString(item, "slug");
        const auto gameIt = item.find("game");
        std::string gameName;
        if (gameIt != item.end() && gameIt->is_object())
            gameName = getString(*gameIt, "name");
        const bool isKey = getBool(item, "key");
        const bool keyless = getBool(item, "keyless") || !isKey;
        std::string source = getString(item, "script");
        std::string image = getString(item, "image");
        if (image.empty() && gameIt != item.end() && gameIt->is_object())
            image = getString(*gameIt, "imageUrl");
        if (!image.empty() && image.rfind("http", 0) != 0)
            image = image[0] == '/' ? ("https://scriptblox.com" + image) : ("https://scriptblox.com/" + image);
        std::string author;
        const auto creditsIt = item.find("credits");
        if (creditsIt != item.end() && creditsIt->is_array() && !creditsIt->empty() && (*creditsIt)[0].is_string())
            author = (*creditsIt)[0].get<std::string>();
        if (source.empty() && !slug.empty())
            source = "loadstring(game:HttpGet(\"https://scriptblox.com/raw/" + slug + "\"))()";
        items.push_back(json{{"title", title},
                             {"game", gameName},
                             {"author", author},
                             {"slug", slug},
                             {"source", source},
                             {"image", image},
                             {"views", getInt(item, "views")},
                             {"likes", getInt(item, "likeCount")},
                             {"verified", getBool(item, "verified")},
                             {"key", isKey},
                             {"keyless", keyless},
                             {"patched", getBool(item, "isPatched")}});
    }
    return json{{"page", page}, {"totalPages", totalPages}, {"items", items}};
}

// ---------------------------------------------------------------------------
// Emulator integration (RobloxPlayerBeta.dll emulator in Roblox\Versions\*)
//
// The emulator loads Module.dll next to itself. We keep the embedded module
// extracted in Versions\Orion and write emu.ini beside the emulator DLL with
// an absolute module_dll path, so every Roblox launch through the emulator
// boots the Orion module (and its bridge) automatically. The same emu.ini is
// the persistent store for the Emulator settings page.
// ---------------------------------------------------------------------------
struct EmuFlagDef
{
    const char* name;
    const char* effect;
    const char* note;
    bool defaultOn;
    const wchar_t* section;
};

const EmuFlagDef kEmuFlags[] = {
    {"debug_log", "live", "boot.log traces and detlog JSONL (memory-only in stealth)", false, L"general"},
    {"debug_console", "live", "status console window", false, L"general"},
    {"status_file", "live", "emu_status.txt snapshots (off in stealth)", false, L"general"},
    {"rotate_hwid", "next launch", "rotate stored profile seed once per launch", false, L"hwid"},
    {"rand_hwid", "next launch", "spoof hardware identifiers", true, L"hwid"},
    {"rand_id", "next launch", "spoof session identifiers", true, L"hwid"},
    {"tls_enable", "next launch", "TLS callback", true, L"general"},
    {"mux_write", "next launch", "multiplex write path", false, L"general"},
    {"violation_enable", "next launch", "violation monitor", true, L"general"},
    {"stealth", "next launch", "hide from PEB and wipe headers", true, L"general"},
    {"multi_instance", "next launch", "isolate ROBLOX_singleton", true, L"general"},
    {"iat_clean", "next launch", "keep sensitive IAT slots original", true, L"general"},
    {"load_module", "next launch", "load Module.dll at boot", true, L"module"},
    {"win_crash_dialog", "next launch", "let Windows show its crash dialog", false, L"general"},
};

std::recursive_mutex g_emulatorMutex;
std::mutex g_emulatorDllCacheMutex;
fs::path g_emulatorFolder;
fs::path g_emulatorIniPath;
fs::path g_emulatorModulePath;
std::unordered_map<std::wstring, std::pair<int64_t, bool>> g_emulatorDllCache;

// State of the embedded emulator deployment (RobloxPlayerBeta.dll in the
// active Roblox version folder). Attach/inject/bridge are only allowed while
// the installed DLL matches the emulator embedded in OrionUI.exe.
struct EmuInstallInfo
{
    bool foundTarget = false;
    bool installed = false;
    bool blocked = false;
    fs::path folder;
    fs::path dllPath;
    int64_t dllStamp = 0;
    std::wstring launcher;
    std::string message;
};
EmuInstallInfo g_emuInstall;
std::wstring g_emulatorFolderOverride;
bool g_emulatorFolderOverrideLoaded = false;

fs::path EmulatorFolderOverrideFile()
{
    return LocalAppData() / L"Orion" / L"emulator-folder.txt";
}

void LoadEmulatorFolderOverride()
{
    if (g_emulatorFolderOverrideLoaded)
        return;
    g_emulatorFolderOverrideLoaded = true;
    std::string text;
    if (!ReadFileText(EmulatorFolderOverrideFile(), text) || text.empty())
        return;
    while (!text.empty() && (text.back() == '\n' || text.back() == '\r'))
        text.pop_back();
    if (text.empty())
        return;
    const std::wstring wide = Utf8ToWide(text);
    std::error_code ec;
    if (fs::is_regular_file(fs::path(wide) / L"RobloxPlayerBeta.exe", ec))
        g_emulatorFolderOverride = wide;
}

void SaveEmulatorFolderOverride(const std::wstring& folder)
{
    g_emulatorFolderOverrideLoaded = true;
    g_emulatorFolderOverride = folder;
    WriteFileText(EmulatorFolderOverrideFile(), WideToUtf8(folder));
}

std::string TrimAsciiCopy(const std::string& value)
{
    size_t begin = 0;
    size_t end = value.size();
    while (begin < end && (value[begin] == ' ' || value[begin] == '\t' || value[begin] == '\r' || value[begin] == '\n'))
        ++begin;
    while (end > begin && (value[end - 1] == ' ' || value[end - 1] == '\t' || value[end - 1] == '\r' || value[end - 1] == '\n'))
        --end;
    return value.substr(begin, end - begin);
}

std::string LowerAsciiCopy(std::string value)
{
    for (char& c : value)
    {
        if (c >= 'A' && c <= 'Z')
            c = static_cast<char>(c - 'A' + 'a');
    }
    return value;
}

bool EmuIniParseBool(const std::string& value, bool& out)
{
    const std::string v = LowerAsciiCopy(TrimAsciiCopy(value));
    if (v == "1" || v == "true" || v == "on" || v == "yes")
    {
        out = true;
        return true;
    }
    if (v == "0" || v == "false" || v == "off" || v == "no")
    {
        out = false;
        return true;
    }
    return false;
}

bool IsEmulatorDllFile(const fs::path& dllPath)
{
    std::error_code ec;
    if (!fs::is_regular_file(dllPath, ec))
        return false;
    const std::wstring key = dllPath.wstring();
    const int64_t stamp = static_cast<int64_t>(fs::last_write_time(dllPath, ec).time_since_epoch().count());
    {
        std::lock_guard<std::mutex> lock(g_emulatorDllCacheMutex);
        const auto it = g_emulatorDllCache.find(key);
        if (it != g_emulatorDllCache.end() && it->second.first == stamp)
            return it->second.second;
    }
    bool result = false;
    std::ifstream in(dllPath, std::ios::binary);
    if (in)
    {
        const std::string marker = "RobloxPlayerBeta Emulator Status";
        std::string window;
        std::vector<char> buffer(1u << 20);
        while (in)
        {
            in.read(buffer.data(), static_cast<std::streamsize>(buffer.size()));
            const std::streamsize got = in.gcount();
            if (got <= 0)
                break;
            window.append(buffer.data(), static_cast<size_t>(got));
            if (window.find(marker) != std::string::npos)
            {
                result = true;
                break;
            }
            if (window.size() > marker.size())
                window.erase(0, window.size() - marker.size());
        }
    }
    {
        std::lock_guard<std::mutex> lock(g_emulatorDllCacheMutex);
        g_emulatorDllCache[key] = {stamp, result};
    }
    return result;
}

std::wstring RunningRobloxImageDir()
{
    for (DWORD pid : OrionUI::FindRobloxProcesses())
    {
        HANDLE process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pid);
        if (!process)
            continue;
        wchar_t image[MAX_PATH]{};
        DWORD length = MAX_PATH;
        const bool ok = QueryFullProcessImageNameW(process, 0, image, &length) != FALSE;
        CloseHandle(process);
        if (ok && length > 0)
            return fs::path(image).parent_path().wstring();
    }
    return {};
}

// Must be called with g_emulatorMutex held.
fs::path FindEmulatorFolderUncached()
{
    const std::wstring runningDir = RunningRobloxImageDir();
    if (!runningDir.empty())
    {
        const fs::path dir(runningDir);
        if (IsEmulatorDllFile(dir / L"RobloxPlayerBeta.dll"))
            return dir;
    }
    fs::path best;
    fs::file_time_type bestTime{};
    for (const auto& version : DetectRobloxVersionFolders())
    {
        const fs::path dll = version.folder / L"RobloxPlayerBeta.dll";
        if (!IsEmulatorDllFile(dll))
            continue;
        if (best.empty() || version.time > bestTime)
        {
            best = version.folder;
            bestTime = version.time;
        }
    }
    return best;
}

bool ReadFileBinary(const fs::path& path, std::vector<uint8_t>& out)
{
    std::ifstream in(path, std::ios::binary | std::ios::ate);
    if (!in)
        return false;
    const std::streamoff size = in.tellg();
    if (size <= 0 || size > 512ll * 1024 * 1024)
        return false;
    out.resize(static_cast<size_t>(size));
    in.seekg(0, std::ios::beg);
    in.read(reinterpret_cast<char*>(out.data()), static_cast<std::streamsize>(out.size()));
    return in.good() && static_cast<size_t>(in.gcount()) == out.size();
}

bool FilesEqual(const fs::path& a, const fs::path& b)
{
    std::error_code ec;
    if (!fs::is_regular_file(a, ec) || !fs::is_regular_file(b, ec))
        return false;
    if (fs::file_size(a, ec) != fs::file_size(b, ec) || ec)
        return false;
    std::ifstream inA(a, std::ios::binary);
    std::ifstream inB(b, std::ios::binary);
    if (!inA || !inB)
        return false;
    constexpr size_t kChunk = 1u << 20;
    std::vector<char> bufA(kChunk);
    std::vector<char> bufB(kChunk);
    while (inA && inB)
    {
        inA.read(bufA.data(), static_cast<std::streamsize>(kChunk));
        inB.read(bufB.data(), static_cast<std::streamsize>(kChunk));
        const std::streamsize gotA = inA.gcount();
        const std::streamsize gotB = inB.gcount();
        if (gotA != gotB)
            return false;
        if (gotA == 0)
            break;
        if (std::memcmp(bufA.data(), bufB.data(), static_cast<size_t>(gotA)) != 0)
            return false;
    }
    return true;
}

bool CopyFileIfDifferent(const fs::path& source, const fs::path& dest)
{
    std::error_code ec;
    if (!fs::is_regular_file(source, ec))
        return false;
    if (fs::is_regular_file(dest, ec) && FilesEqual(source, dest))
        return true;
    return CopyFileBinary(source, dest);
}

// Deploys the side-by-side Module.dll from next
// to OrionUI.exe into Versions\Orion (Orion2..Orion6 fallback when locked).
fs::path ExtractOrionModuleFiles()
{
    const fs::path uiDir = UiDirectory();
    std::error_code ec;
    const fs::path moduleSrc = uiDir / L"Module.dll";
    if (!fs::is_regular_file(moduleSrc, ec))
        return {};
    static const wchar_t* const kModuleFolders[] = {L"Orion", L"Orion2", L"Orion3", L"Orion4", L"Orion5", L"Orion6"};
    const fs::path versionsRoot = LocalAppData() / L"Roblox" / L"Versions";
    for (const wchar_t* folderName : kModuleFolders)
    {
        const fs::path folder = versionsRoot / folderName;
        fs::create_directories(folder, ec);
        const fs::path candidate = folder / L"Module.dll";
        if (!CopyFileIfDifferent(moduleSrc, candidate))
            continue;
        return candidate;
    }
    return {};
}

fs::path OrionModulePath()
{
    static std::mutex mutex;
    static fs::path cached;
    std::lock_guard<std::mutex> lock(mutex);
    std::error_code ec;
    if (!cached.empty() && fs::is_regular_file(cached, ec))
        return cached;
    cached = ExtractOrionModuleFiles();
    return cached;
}

// ---------------------------------------------------------------------------
// Host-side module updater: checks GitHub releases and installs the latest
// Module.dll without requiring Orion to be injected into Roblox.
// ---------------------------------------------------------------------------
struct ModuleReleaseInfo
{
    bool ok = false;
    bool available = false;
    bool missing = false;
    std::string currentVersion;
    std::string latestVersion;
    std::string tagName;
    std::string dllUrl;
    std::string sumsUrl;
    std::string sigUrl;
    std::string message;
    std::string error;
};

ModuleReleaseInfo g_moduleRelease;
std::mutex g_moduleReleaseMutex;

std::string NormalizeVersionString(std::string value)
{
    value = TrimAsciiCopy(value);
    while (!value.empty() && (value.front() == 'v' || value.front() == 'V' || value.front() == ' '))
        value.erase(value.begin());
    return TrimAsciiCopy(value);
}

bool ParseVersionTriple(const std::string& raw, int& major, int& minor, int& patch)
{
    const std::string s = NormalizeVersionString(raw);
    int parts[3] = {0, 0, 0};
    int idx = 0;
    size_t i = 0;
    while (i < s.size() && idx < 3)
    {
        if (s[i] < '0' || s[i] > '9')
            return false;
        int v = 0;
        while (i < s.size() && s[i] >= '0' && s[i] <= '9')
        {
            v = v * 10 + (s[i] - '0');
            ++i;
        }
        parts[idx++] = v;
        if (idx < 3)
        {
            if (i >= s.size() || s[i] != '.')
                return false;
            ++i;
        }
    }
    if (idx < 3)
        return false;
    major = parts[0];
    minor = parts[1];
    patch = parts[2];
    return true;
}

int CompareVersionStrings(const std::string& a, const std::string& b)
{
    int amaj = 0, amin = 0, apat = 0, bmaj = 0, bmin = 0, bpat = 0;
    if (!ParseVersionTriple(a, amaj, amin, apat) || !ParseVersionTriple(b, bmaj, bmin, bpat))
        return 0;
    if (amaj != bmaj)
        return amaj < bmaj ? -1 : 1;
    if (amin != bmin)
        return amin < bmin ? -1 : 1;
    if (apat != bpat)
        return apat < bpat ? -1 : 1;
    return 0;
}

std::string Sha256HexString(const void* data, size_t size)
{
    BCRYPT_ALG_HANDLE alg = nullptr;
    BCRYPT_HASH_HANDLE hash = nullptr;
    DWORD hashLen = 0;
    DWORD cbData = 0;
    if (BCryptOpenAlgorithmProvider(&alg, BCRYPT_SHA256_ALGORITHM, nullptr, 0) != 0)
        return {};
    std::string result;
    if (BCryptGetProperty(alg, BCRYPT_HASH_LENGTH, reinterpret_cast<PUCHAR>(&hashLen), sizeof(hashLen), &cbData, 0) == 0 &&
        hashLen == 32 && BCryptCreateHash(alg, &hash, nullptr, 0, nullptr, 0, 0) == 0)
    {
        if (BCryptHashData(hash, reinterpret_cast<PUCHAR>(const_cast<void*>(data)), static_cast<ULONG>(size), 0) == 0)
        {
            std::array<unsigned char, 32> digest{};
            if (BCryptFinishHash(hash, digest.data(), hashLen, 0) == 0)
            {
                static constexpr char kHex[] = "0123456789abcdef";
                result.reserve(64);
                for (unsigned char b : digest)
                {
                    result.push_back(kHex[(b >> 4) & 0xF]);
                    result.push_back(kHex[b & 0xF]);
                }
            }
        }
        BCryptDestroyHash(hash);
    }
    BCryptCloseAlgorithmProvider(alg, 0);
    return result;
}

bool SplitHttpsUrl(const std::string& url, std::wstring& host, std::wstring& path)
{
    const std::string prefix = "https://";
    if (url.compare(0, prefix.size(), prefix) != 0)
        return false;
    const size_t slash = url.find('/', prefix.size());
    const std::string hostPart =
        slash == std::string::npos ? url.substr(prefix.size()) : url.substr(prefix.size(), slash - prefix.size());
    const std::string pathPart = slash == std::string::npos ? "/" : url.substr(slash);
    if (hostPart.empty())
        return false;
    host = Utf8ToWide(hostPart);
    path = Utf8ToWide(pathPart);
    return true;
}

// Module.dll embeds its VersionLabel ("v1.6.1") as a null-terminated string;
// read it straight from the file so update checks work while Roblox is closed.
std::string ReadModuleDllVersionFromFile(const fs::path& path)
{
    std::vector<uint8_t> bytes;
    if (!ReadFileBinary(path, bytes) || bytes.size() < 8)
        return {};
    const char* data = reinterpret_cast<const char*>(bytes.data());
    const size_t n = bytes.size();
    for (size_t i = 0; i + 8 < n; ++i)
    {
        if (data[i] != '\0' || data[i + 1] != 'v')
            continue;
        size_t j = i + 2;
        std::string ver;
        int dots = 0;
        while (j < n)
        {
            const char c = data[j];
            if (c >= '0' && c <= '9')
            {
                ver.push_back(c);
                ++j;
                continue;
            }
            if (c == '.' && dots < 2 && !ver.empty() && ver.back() != '.')
            {
                ver.push_back(c);
                ++dots;
                ++j;
                continue;
            }
            break;
        }
        if (dots == 2 && j < n && data[j] == '\0' && !ver.empty())
            return ver;
    }
    return {};
}

std::string CurrentLocalModuleVersion(fs::path* pathOut = nullptr)
{
    std::error_code ec;
    const fs::path sidecar = UiDirectory() / L"Module.dll";
    if (fs::is_regular_file(sidecar, ec))
    {
        if (pathOut)
            *pathOut = sidecar;
        return ReadModuleDllVersionFromFile(sidecar);
    }
    const fs::path installed = LocalAppData() / L"Roblox" / L"Versions" / L"Orion" / L"Module.dll";
    if (fs::is_regular_file(installed, ec))
    {
        if (pathOut)
            *pathOut = installed;
        return ReadModuleDllVersionFromFile(installed);
    }
    return {};
}

ModuleReleaseInfo CheckModuleUpdate()
{
    ModuleReleaseInfo info;
    info.currentVersion = CurrentLocalModuleVersion();
    info.missing = info.currentVersion.empty();
    std::string body;
    std::string error;
    if (!WinHttpHttpsRequest(L"GET", L"api.github.com", L"/repos/Orion-Executor/Module/releases/latest", {},
                             L"Accept: application/vnd.github+json\r\n", body, error))
    {
        info.error = error.empty() ? "Release check failed" : error;
        info.message = "Update check failed";
        return info;
    }
    json release;
    try
    {
        release = json::parse(body);
    }
    catch (...)
    {
        info.error = "Invalid release response";
        info.message = "Update check failed";
        return info;
    }
    info.tagName = release.value("tag_name", std::string{});
    info.latestVersion = NormalizeVersionString(info.tagName);
    if (release.contains("assets") && release["assets"].is_array())
    {
        for (const auto& asset : release["assets"])
        {
            const std::string name = asset.value("name", std::string{});
            const std::string url = asset.value("browser_download_url", std::string{});
            if (name == "Module.dll")
                info.dllUrl = url;
            else if (name == "SHA256SUMS.txt")
                info.sumsUrl = url;
            else if (name == "Module.dll.sig")
                info.sigUrl = url;
        }
    }
    if (info.latestVersion.empty() || info.dllUrl.empty())
    {
        info.error = "Latest release has no Module.dll asset";
        info.message = "Update check failed";
        return info;
    }
    info.ok = true;
    if (info.currentVersion.empty())
    {
        info.available = true;
        info.message = "Module missing, latest is v" + info.latestVersion;
    }
    else if (CompareVersionStrings(info.latestVersion, info.currentVersion) > 0)
    {
        info.available = true;
        info.message = "Update v" + info.latestVersion + " available";
    }
    else
    {
        info.available = false;
        info.message = "Up to date (v" + info.currentVersion + ")";
    }
    return info;
}

bool InstallModuleUpdate(std::string& message, std::string& error)
{
    ModuleReleaseInfo pending;
    {
        std::lock_guard<std::mutex> lock(g_moduleReleaseMutex);
        pending = g_moduleRelease;
    }
    if (pending.dllUrl.empty())
        pending = CheckModuleUpdate();
    if (pending.dllUrl.empty())
    {
        error = pending.error.empty() ? "No Module.dll asset to install" : pending.error;
        return false;
    }
    std::string dllBytes;
    std::string reqError;
    std::wstring host;
    std::wstring path;
    if (!SplitHttpsUrl(pending.dllUrl, host, path) ||
        !WinHttpHttpsRequest(L"GET", host, path, {}, nullptr, dllBytes, reqError))
    {
        error = reqError.empty() ? "Could not download Module.dll" : reqError;
        return false;
    }
    if (dllBytes.size() < 4096)
    {
        error = "Downloaded Module.dll is invalid";
        return false;
    }
    if (!pending.sumsUrl.empty())
    {
        std::string sumsBody;
        std::wstring sumsHost;
        std::wstring sumsPath;
        if (SplitHttpsUrl(pending.sumsUrl, sumsHost, sumsPath) &&
            WinHttpHttpsRequest(L"GET", sumsHost, sumsPath, {}, nullptr, sumsBody, reqError))
        {
            std::string expected;
            size_t pos = 0;
            while (pos < sumsBody.size())
            {
                size_t nl = sumsBody.find('\n', pos);
                if (nl == std::string::npos)
                    nl = sumsBody.size();
                const std::string line = TrimAsciiCopy(sumsBody.substr(pos, nl - pos));
                pos = nl + 1;
                if (line.size() > 64 && line.find("Module.dll") != std::string::npos)
                {
                    expected = LowerAsciiCopy(line.substr(0, line.find_first_of(" \t")));
                    break;
                }
            }
            if (!expected.empty())
            {
                const std::string actual = Sha256HexString(dllBytes.data(), dllBytes.size());
                if (actual != expected)
                {
                    error = "SHA-256 mismatch for downloaded Module.dll";
                    return false;
                }
            }
        }
    }
    auto writeTarget = [&](const fs::path& target) -> bool {
        std::error_code ec;
        fs::create_directories(target.parent_path(), ec);
        const fs::path tmp = target.wstring() + L".orion-tmp";
        if (!WriteFileBytes(tmp, dllBytes.data(), dllBytes.size()))
            return false;
        if (!MoveFileExW(tmp.c_str(), target.c_str(), MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH))
        {
            fs::remove(tmp, ec);
            return false;
        }
        return true;
    };
    const fs::path sidecar = UiDirectory() / L"Module.dll";
    const fs::path installed = LocalAppData() / L"Roblox" / L"Versions" / L"Orion" / L"Module.dll";
    const bool sidecarOk = writeTarget(sidecar);
    bool installedOk = false;
    if (installed != sidecar)
        installedOk = writeTarget(installed);
    if (!sidecarOk && !installedOk)
    {
        error = "Could not replace Module.dll (close Roblox and try again)";
        return false;
    }
    message = installedOk ? ("Updated to v" + pending.latestVersion + " (restart Roblox)")
                          : ("Updated to v" + pending.latestVersion + " (restart Roblox to finish)");
    {
        std::lock_guard<std::mutex> lock(g_moduleReleaseMutex);
        g_moduleRelease.available = false;
        g_moduleRelease.missing = false;
        g_moduleRelease.currentVersion = pending.latestVersion;
        g_moduleRelease.message = message;
    }
    return true;
}

// The emulator DLL is accepted next to OrionUI.exe as RobloxPlayerBeta.dll or
// Emulator.dll (the build output names).
const std::vector<uint8_t>& EmulatorDllBytes()
{
    static std::mutex mutex;
    static std::vector<uint8_t> bytes;
    static fs::path cachedPath;
    static fs::file_time_type cachedTime{};
    std::lock_guard<std::mutex> lock(mutex);
    const fs::path uiDir = UiDirectory();
    static const wchar_t* const kNames[] = {L"RobloxPlayerBeta.dll", L"Emulator.dll"};
    for (const wchar_t* name : kNames)
    {
        const fs::path candidate = uiDir / name;
        std::error_code ec;
        if (!fs::is_regular_file(candidate, ec) || !IsEmulatorDllFile(candidate))
            continue;
        const fs::file_time_type writeTime = fs::last_write_time(candidate, ec);
        if (candidate == cachedPath && !bytes.empty() && !ec && writeTime == cachedTime)
            return bytes;
        std::vector<uint8_t> loaded;
        if (ReadFileBinary(candidate, loaded))
        {
            bytes = std::move(loaded);
            cachedPath = candidate;
            cachedTime = writeTime;
            return bytes;
        }
    }
    bytes.clear();
    cachedPath.clear();
    cachedTime = fs::file_time_type{};
    return bytes;
}

// Decodes Roblox's RobloxCookies.dat (JSON with a DPAPI-protected base64 blob
// holding Netscape-style cookie lines) and returns the .ROBLOSECURITY value.
std::string DecodeBase64ToString(const std::string& b64)
{
    DWORD needed = 0;
    if (!CryptStringToBinaryA(b64.c_str(), static_cast<DWORD>(b64.size()), CRYPT_STRING_BASE64, nullptr, &needed,
                              nullptr, nullptr) ||
        needed == 0)
        return {};
    std::vector<uint8_t> buf(needed);
    if (!CryptStringToBinaryA(b64.c_str(), static_cast<DWORD>(b64.size()), CRYPT_STRING_BASE64, buf.data(), &needed,
                              nullptr, nullptr))
        return {};
    return std::string(reinterpret_cast<const char*>(buf.data()), needed);
}

std::string ReadRobloxCookieFromDat(const fs::path& path)
{
    std::string raw;
    if (!ReadFileText(path, raw) || raw.empty())
        return {};
    const json doc = json::parse(raw, nullptr, false);
    if (doc.is_discarded() || !doc.is_object() || !doc.contains("CookiesData") || !doc["CookiesData"].is_string())
        return {};
    std::string blob = DecodeBase64ToString(doc["CookiesData"].get<std::string>());
    if (blob.size() < 16)
        return {};
    DATA_BLOB inBlob{};
    inBlob.pbData = reinterpret_cast<BYTE*>(blob.data());
    inBlob.cbData = static_cast<DWORD>(blob.size());
    DATA_BLOB outBlob{};
    if (!CryptUnprotectData(&inBlob, nullptr, nullptr, nullptr, nullptr, 0, &outBlob))
        return {};
    std::string text(reinterpret_cast<const char*>(outBlob.pbData), outBlob.cbData);
    LocalFree(outBlob.pbData);
    const std::string key = ".ROBLOSECURITY\t";
    const size_t at = text.find(key);
    if (at == std::string::npos)
        return {};
    size_t start = at + key.size();
    size_t end = start;
    while (end < text.size() && text[end] != '\r' && text[end] != '\n' && text[end] != '\t')
        ++end;
    return SanitizeRobloxCookie(text.substr(start, end - start));
}

// Current user's Roblox session cookie (cached for 5 minutes). Used only for
// host-side read-only lookups such as recently played game names.
std::string LocalRobloxCookie()
{
    static std::mutex mutex;
    static std::string cached;
    static uint64_t cachedAt = 0;
    std::lock_guard<std::mutex> lock(mutex);
    const uint64_t now = GetTickCount64();
    if (!cached.empty() && now - cachedAt < 5 * 60 * 1000)
        return cached;
    std::string value = ReadRobloxCookieFromDat(RobloxCookieFile());
    if (value.empty())
    {
        std::error_code ec;
        const fs::path folder = AccountsFolder();
        if (fs::is_directory(folder, ec))
        {
            for (const auto& entry : fs::directory_iterator(folder, ec))
            {
                if (ec)
                    break;
                if (entry.path().extension() != L".dat")
                    continue;
                value = ReadRobloxCookieFromDat(entry.path());
                if (!value.empty())
                    break;
            }
        }
    }
    cached = value;
    cachedAt = now;
    return cached;
}

struct EmulatorReleaseInfo
{
    bool ok = false;
    std::string tagName;
    std::string releaseName;
    std::string dllUrl;
    std::string sumsUrl;
    std::string error;
};

// Picks the Orion-Executor/Emulator release that matches the target Roblox
// version folder (release title carries "version-xxxx"); falls back to the
// newest release with a RobloxPlayerBeta.dll asset.
EmulatorReleaseInfo SelectEmulatorRelease(const fs::path& targetFolder)
{
    EmulatorReleaseInfo info;
    std::string body;
    std::string error;
    if (!WinHttpHttpsRequest(L"GET", L"api.github.com", L"/repos/Orion-Executor/Emulator/releases?per_page=30", {},
                             L"Accept: application/vnd.github+json\r\n", body, error))
    {
        info.error = error.empty() ? "Emulator release check failed" : error;
        return info;
    }
    json releases;
    try
    {
        releases = json::parse(body);
    }
    catch (...)
    {
        info.error = "Invalid emulator release response";
        return info;
    }
    if (!releases.is_array() || releases.empty())
    {
        info.error = "No emulator releases published";
        return info;
    }
    auto findAsset = [](const json& rel, const char* name) -> std::string {
        if (!rel.contains("assets") || !rel["assets"].is_array())
            return {};
        for (const auto& asset : rel["assets"])
        {
            if (asset.value("name", std::string{}) == name)
                return asset.value("browser_download_url", std::string{});
        }
        return {};
    };
    auto pick = [&](const json& rel) {
        info.tagName = rel.value("tag_name", std::string{});
        info.releaseName = rel.value("name", std::string{});
        info.dllUrl = findAsset(rel, "RobloxPlayerBeta.dll");
        info.sumsUrl = findAsset(rel, "artifacts.sha256");
    };
    const std::string targetName = WideToUtf8(targetFolder.filename().wstring());
    if (!targetName.empty())
    {
        for (const auto& rel : releases)
        {
            const std::string hay = rel.value("name", std::string{}) + " " + rel.value("body", std::string{}) + " " +
                                    rel.value("tag_name", std::string{});
            if (hay.find(targetName) == std::string::npos)
                continue;
            pick(rel);
            if (!info.dllUrl.empty())
            {
                info.ok = true;
                return info;
            }
        }
    }
    for (const auto& rel : releases)
    {
        pick(rel);
        if (!info.dllUrl.empty())
        {
            info.ok = true;
            return info;
        }
    }
    info.error = "Emulator release has no RobloxPlayerBeta.dll asset";
    return info;
}

// Tracks which GitHub release the sidecar emulator DLL came from so the
// updater can report the installed version and detect newer builds.
fs::path EmulatorReleaseMarkerFile()
{
    return UiDirectory() / L"emulator-release.json";
}

std::string ReadEmulatorReleaseTag()
{
    std::string raw;
    if (!ReadFileText(EmulatorReleaseMarkerFile(), raw) || raw.empty())
        return {};
    const json doc = json::parse(raw, nullptr, false);
    if (doc.is_discarded() || !doc.is_object())
        return {};
    return doc.value("tagName", std::string{});
}

void SaveEmulatorReleaseMarker(const EmulatorReleaseInfo& rel)
{
    if (rel.tagName.empty())
        return;
    const json doc{{"tagName", rel.tagName}, {"releaseName", rel.releaseName}};
    WriteFileText(EmulatorReleaseMarkerFile(), doc.dump(2));
}

// Downloads the emulator DLL from Orion-Executor/Emulator releases into
// UiDirectory()/RobloxPlayerBeta.dll (next to OrionUI.exe) and verifies it
// against the release's artifacts.sha256 when available. When force is true an
// existing sidecar is replaced by the latest release (updater install).
bool DownloadEmulatorDllForFolder(const fs::path& targetFolder, std::string& message, std::string& error, bool force = false)
{
    const fs::path sidecar = UiDirectory() / L"RobloxPlayerBeta.dll";
    if (!force)
    {
        std::error_code ec;
        if (fs::is_regular_file(sidecar, ec) && IsEmulatorDllFile(sidecar))
            return true;
    }
    const EmulatorReleaseInfo rel = SelectEmulatorRelease(targetFolder);
    if (!rel.ok)
    {
        error = rel.error.empty() ? "Could not find emulator release" : rel.error;
        return false;
    }
    std::string dll;
    std::string reqError;
    std::wstring host;
    std::wstring path;
    if (!SplitHttpsUrl(rel.dllUrl, host, path) || !WinHttpHttpsRequest(L"GET", host, path, {}, nullptr, dll, reqError))
    {
        error = reqError.empty() ? "Could not download emulator DLL" : reqError;
        return false;
    }
    if (dll.size() < 4096)
    {
        error = "Downloaded emulator DLL is invalid";
        return false;
    }
    if (!rel.sumsUrl.empty())
    {
        std::string sums;
        std::string sumsError;
        std::wstring sumsHost;
        std::wstring sumsPath;
        if (SplitHttpsUrl(rel.sumsUrl, sumsHost, sumsPath) &&
            WinHttpHttpsRequest(L"GET", sumsHost, sumsPath, {}, nullptr, sums, sumsError))
        {
            std::string expected;
            std::istringstream iss(sums);
            std::string line;
            while (std::getline(iss, line))
            {
                const std::string trimmed = TrimAsciiCopy(line);
                if (trimmed.size() < 66 || trimmed.find("RobloxPlayerBeta.dll") == std::string::npos)
                    continue;
                expected = LowerAsciiCopy(trimmed.substr(0, 64));
                break;
            }
            if (!expected.empty())
            {
                const std::string actual = Sha256HexString(dll.data(), dll.size());
                if (actual != expected)
                {
                    error = "Emulator DLL checksum mismatch";
                    return false;
                }
            }
        }
    }
    const fs::path tmp = fs::path(sidecar.wstring() + L".orion-tmp");
    if (!WriteFileBytes(tmp, dll.data(), dll.size()))
    {
        error = "Could not write emulator DLL";
        return false;
    }
    if (!MoveFileExW(tmp.c_str(), sidecar.c_str(), MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH))
    {
        std::error_code ec;
        fs::remove(tmp, ec);
        error = "Could not place emulator DLL next to OrionUI.exe";
        return false;
    }
    SaveEmulatorReleaseMarker(rel);
    message = "Downloaded emulator " + rel.tagName;
    return true;
}

bool FileEqualsBytes(const fs::path& path, const std::vector<uint8_t>& bytes)
{
    std::error_code ec;
    if (bytes.empty() || !fs::is_regular_file(path, ec))
        return false;
    if (fs::file_size(path, ec) != bytes.size() || ec)
        return false;
    std::ifstream in(path, std::ios::binary);
    if (!in)
        return false;
    constexpr size_t kChunk = 1u << 20;
    std::vector<char> buffer(kChunk);
    size_t offset = 0;
    while (offset < bytes.size())
    {
        const size_t want = std::min(kChunk, bytes.size() - offset);
        in.read(buffer.data(), static_cast<std::streamsize>(want));
        if (static_cast<size_t>(in.gcount()) != want)
            return false;
        if (std::memcmp(buffer.data(), bytes.data() + offset, want) != 0)
            return false;
        offset += want;
    }
    return true;
}

bool HasRunningRobloxProcess()
{
    return !OrionUI::FindRobloxProcesses().empty();
}

// The version folder the emulator should be installed into: the folder of a
// running client, otherwise the newest Roblox version folder with a player exe.
fs::path FindRobloxInstallTargetFolder()
{
    LoadEmulatorFolderOverride();
    if (!g_emulatorFolderOverride.empty())
    {
        std::error_code overrideEc;
        if (fs::is_directory(g_emulatorFolderOverride, overrideEc))
            return fs::path(g_emulatorFolderOverride);
    }
    const std::wstring runningDir = RunningRobloxImageDir();
    if (!runningDir.empty())
        return fs::path(runningDir);
    fs::path best;
    fs::file_time_type bestTime{};
    for (const auto& version : DetectRobloxVersionFolders())
    {
        if (best.empty() || version.time > bestTime)
        {
            best = version.folder;
            bestTime = version.time;
        }
    }
    return best;
}

// Must be called with g_emulatorMutex held. Installs the embedded emulator DLL
// over the target Roblox version folder when needed. If Roblox is already
// running and the DLL differs, the install is blocked with a warning message.
void EnsureEmulatorInstalledLocked()
{
    EmuInstallInfo info;
    info.folder = FindRobloxInstallTargetFolder();
    if (info.folder.empty())
    {
        info.blocked = true;
        info.message = "Roblox installation was not found. Install Roblox first; attach is disabled until the emulator is installed.";
        g_emuInstall = info;
        return;
    }
    info.foundTarget = true;
    info.launcher = LauncherLabelForVersionsRoot(info.folder.parent_path());
    info.dllPath = info.folder / L"RobloxPlayerBeta.dll";
    const auto& bytes = EmulatorDllBytes();
    if (bytes.empty())
    {
        // Not an error state: the installer downloads RobloxPlayerBeta.dll from
        // Orion-Executor/Emulator releases before deploying it.
        info.installed = false;
        info.blocked = false;
        info.message = "Emulator will be downloaded from GitHub when installing";
        g_emuInstall = info;
        return;
    }
    std::error_code ec;
    const bool exists = fs::is_regular_file(info.dllPath, ec);
    const int64_t stamp = exists
                              ? static_cast<int64_t>(fs::last_write_time(info.dllPath, ec).time_since_epoch().count())
                              : 0;
    // Fast path: the target is still the emulator we already verified.
    if (g_emuInstall.installed && g_emuInstall.dllPath == info.dllPath && g_emuInstall.dllStamp == stamp && exists)
    {
        info.installed = true;
        info.dllStamp = stamp;
        info.message = "Emulator installed";
        g_emuInstall = info;
        return;
    }
    if (FileEqualsBytes(info.dllPath, bytes))
    {
        info.installed = true;
        info.dllStamp = stamp;
        info.message = "Emulator installed";
        g_emuInstall = info;
        return;
    }
    if (HasRunningRobloxProcess())
    {
        info.blocked = true;
        info.message = "Roblox is already running, so RobloxPlayerBeta.dll could not be replaced. Close Roblox completely and restart OrionUI; attach is disabled until the emulator is installed.";
        g_emuInstall = info;
        return;
    }
    // Preserve the stock Roblox DLL once before the first replacement.
    if (exists && !IsEmulatorDllFile(info.dllPath))
    {
        const fs::path backupDir = LocalAppData() / L"Orion" / L"emulator-backup" / info.folder.filename();
        const fs::path backupFile = backupDir / L"RobloxPlayerBeta.dll";
        if (!fs::is_regular_file(backupFile, ec))
            CopyFileBinary(info.dllPath, backupFile);
    }
    const fs::path temp = info.folder / L"RobloxPlayerBeta.dll.orion-tmp";
    if (!WriteFileBytes(temp, bytes.data(), bytes.size()))
    {
        info.blocked = true;
        info.message = "Could not write the emulator DLL into the Roblox version folder. Attach is disabled until the emulator is installed.";
        g_emuInstall = info;
        return;
    }
    if (!MoveFileExW(temp.c_str(), info.dllPath.c_str(), MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH))
    {
        const DWORD error = GetLastError();
        std::error_code removeEc;
        fs::remove(temp, removeEc);
        info.blocked = true;
        info.message = "RobloxPlayerBeta.dll could not be replaced (error " + std::to_string(error) +
                       "). Close Roblox completely and restart OrionUI; attach is disabled until the emulator is installed.";
        g_emuInstall = info;
        return;
    }
    info.installed = FileEqualsBytes(info.dllPath, bytes);
    if (!info.installed)
    {
        info.blocked = true;
        info.message = "Emulator DLL verification failed after installation. Attach is disabled.";
        g_emuInstall = info;
        return;
    }
    info.dllStamp = static_cast<int64_t>(fs::last_write_time(info.dllPath, ec).time_since_epoch().count());
    info.message = "Emulator installed";
    g_emuInstall = info;
}

json EmulatorInstallJsonLocked()
{
    std::string emulatorVersion = ReadEmulatorReleaseTag();
    if (!emulatorVersion.empty() && (emulatorVersion[0] == 'v' || emulatorVersion[0] == 'V'))
        emulatorVersion.erase(0, 1);
    if (emulatorVersion.empty())
        emulatorVersion = "1.1.6";
    return json{{"installed", g_emuInstall.installed},
                {"blocked", g_emuInstall.blocked},
                {"foundTarget", g_emuInstall.foundTarget},
                {"moduleAvailable", !OrionModulePath().empty()},
                {"folder", g_emuInstall.folder.empty() ? std::string() : WideToUtf8(g_emuInstall.folder.wstring())},
                {"folderName", g_emuInstall.folder.empty() ? std::string() : WideToUtf8(g_emuInstall.folder.filename().wstring())},
                {"dllPath", g_emuInstall.dllPath.empty() ? std::string() : WideToUtf8(g_emuInstall.dllPath.wstring())},
                {"emulatorVersion", emulatorVersion},
                {"launcher", g_emuInstall.launcher.empty() ? std::string() : WideToUtf8(g_emuInstall.launcher)},
                {"robloxRunning", HasRunningRobloxProcess()},
                {"message", g_emuInstall.message}};
}

struct EmulatorUpdateInfo
{
    bool ok = false;
    bool available = false;
    bool missing = false;
    std::string currentVersion;
    std::string latestVersion;
    std::string tagName;
    std::string message;
    std::string error;
};

// Compares the local emulator DLL against the release selected for the active
// Roblox version folder (prefers the release matching version-xxxx). Falls back
// to a SHA-256 comparison when the release marker file is missing or stale.
EmulatorUpdateInfo CheckEmulatorUpdate()
{
    EmulatorUpdateInfo info;
    const fs::path target = FindRobloxInstallTargetFolder();
    if (target.empty())
    {
        info.error = "Roblox installation was not found";
        return info;
    }
    const EmulatorReleaseInfo rel = SelectEmulatorRelease(target);
    if (!rel.ok)
    {
        info.error = rel.error.empty() ? "Emulator release check failed" : rel.error;
        return info;
    }
    info.ok = true;
    info.tagName = rel.tagName;
    info.latestVersion = rel.tagName;
    const std::string markerTag = ReadEmulatorReleaseTag();
    std::error_code ec;
    const fs::path sidecar = UiDirectory() / L"RobloxPlayerBeta.dll";
    const fs::path targetDll = target / L"RobloxPlayerBeta.dll";
    const bool targetInstalled = IsEmulatorDllFile(targetDll);
    const bool haveSidecar = fs::is_regular_file(sidecar, ec) && IsEmulatorDllFile(sidecar);
    if (!haveSidecar)
    {
        info.missing = true;
        info.available = true;
        info.message = "Emulator is not installed";
        return info;
    }
    bool same = !markerTag.empty() && markerTag == rel.tagName;
    if (!same && !rel.sumsUrl.empty())
    {
        std::vector<uint8_t> localBytes;
        if (ReadFileBinary(sidecar, localBytes) && !localBytes.empty())
        {
            std::string sums;
            std::string sumsError;
            std::wstring sumsHost;
            std::wstring sumsPath;
            if (SplitHttpsUrl(rel.sumsUrl, sumsHost, sumsPath) &&
                WinHttpHttpsRequest(L"GET", sumsHost, sumsPath, {}, nullptr, sums, sumsError))
            {
                std::string expected;
                std::istringstream iss(sums);
                std::string line;
                while (std::getline(iss, line))
                {
                    const std::string trimmed = TrimAsciiCopy(line);
                    if (trimmed.size() < 66 || trimmed.find("RobloxPlayerBeta.dll") == std::string::npos)
                        continue;
                    expected = LowerAsciiCopy(trimmed.substr(0, 64));
                    break;
                }
                if (!expected.empty())
                    same = Sha256HexString(localBytes.data(), localBytes.size()) == expected;
            }
        }
    }
    if (!same)
    {
        info.available = true;
        info.currentVersion = markerTag;
        info.message = "Update " + rel.tagName + " available";
        return info;
    }
    if (markerTag != rel.tagName)
        SaveEmulatorReleaseMarker(rel);
    info.currentVersion = rel.tagName;
    if (!targetInstalled)
    {
        info.missing = true;
        info.available = true;
        info.message = "Emulator is not installed into the Roblox folder";
        return info;
    }
    info.message = "Up to date (" + rel.tagName + ")";
    return info;
}

struct EmuIniFile
{
    std::vector<std::string> lines;
    bool existed = false;
};

std::string EmuIniKeyOfLine(const std::string& line)
{
    const std::string t = TrimAsciiCopy(line);
    if (t.empty() || t[0] == '#' || t[0] == ';' || t[0] == '[')
        return {};
    const size_t eq = t.find('=');
    if (eq == std::string::npos)
        return {};
    return LowerAsciiCopy(TrimAsciiCopy(t.substr(0, eq)));
}

std::string EmuIniValueOfLine(const std::string& line)
{
    const size_t eq = line.find('=');
    if (eq == std::string::npos)
        return {};
    std::string value = TrimAsciiCopy(line.substr(eq + 1));
    if (value.size() >= 2 && ((value.front() == '"' && value.back() == '"') || (value.front() == '\'' && value.back() == '\'')))
        value = value.substr(1, value.size() - 2);
    return value;
}

bool LoadEmuIniLines(const fs::path& path, EmuIniFile& out)
{
    out = EmuIniFile{};
    std::string raw;
    if (!ReadFileText(path, raw))
        return false;
    out.existed = true;
    if (raw.size() >= 3 && static_cast<uint8_t>(raw[0]) == 0xEF && static_cast<uint8_t>(raw[1]) == 0xBB &&
        static_cast<uint8_t>(raw[2]) == 0xBF)
        raw.erase(0, 3);
    size_t start = 0;
    while (start <= raw.size())
    {
        const size_t nl = raw.find('\n', start);
        std::string line = raw.substr(start, nl == std::string::npos ? std::string::npos : nl - start);
        if (!line.empty() && line.back() == '\r')
            line.pop_back();
        out.lines.push_back(std::move(line));
        if (nl == std::string::npos)
            break;
        start = nl + 1;
    }
    while (!out.lines.empty() && out.lines.back().empty())
        out.lines.pop_back();
    return true;
}

bool GetEmuIniValue(const EmuIniFile& ini, const std::string& key, std::string& out)
{
    const std::string lower = LowerAsciiCopy(key);
    for (const auto& line : ini.lines)
    {
        if (EmuIniKeyOfLine(line) == lower)
        {
            out = EmuIniValueOfLine(line);
            return true;
        }
    }
    return false;
}

void SetEmuIniValue(EmuIniFile& ini, const std::string& key, const std::string& value)
{
    const std::string lower = LowerAsciiCopy(key);
    for (auto& line : ini.lines)
    {
        if (EmuIniKeyOfLine(line) == lower)
        {
            line = key + " = " + value;
            return;
        }
    }
    ini.lines.push_back(key + " = " + value);
}

bool SaveEmuIniLines(const fs::path& path, const EmuIniFile& ini)
{
    std::string body;
    for (const auto& line : ini.lines)
    {
        body += line;
        body += "\r\n";
    }
    std::string existing;
    if (ReadFileText(path, existing) && existing == body)
        return true;
    return WriteFileText(path, body);
}

void BuildDefaultEmuIni(EmuIniFile& ini, const std::string& moduleUtf8)
{
    ini.lines.clear();
    ini.lines.push_back("# RobloxPlayerBeta Emulator configuration (managed by OrionUI)");
    ini.lines.push_back("[general]");
    for (const auto& def : kEmuFlags)
    {
        if (std::wcscmp(def.section, L"general") != 0)
            continue;
        ini.lines.push_back(std::string(def.name) + " = " + (def.defaultOn ? "true" : "false"));
    }
    ini.lines.push_back("[hwid]");
    for (const auto& def : kEmuFlags)
    {
        if (std::wcscmp(def.section, L"hwid") != 0)
            continue;
        ini.lines.push_back(std::string(def.name) + " = " + (def.defaultOn ? "true" : "false"));
    }
    ini.lines.push_back("hwid_seed = auto");
    ini.lines.push_back("[module]");
    for (const auto& def : kEmuFlags)
    {
        if (std::wcscmp(def.section, L"module") != 0)
            continue;
        ini.lines.push_back(std::string(def.name) + " = " + (def.defaultOn ? "true" : "false"));
    }
    ini.lines.push_back("module_dll = " + moduleUtf8);
}

void EnsureEmuIniDefaults(EmuIniFile& ini)
{
    for (const auto& def : kEmuFlags)
    {
        std::string existing;
        if (!GetEmuIniValue(ini, def.name, existing))
            SetEmuIniValue(ini, def.name, def.defaultOn ? "true" : "false");
    }
    std::string seed;
    if (!GetEmuIniValue(ini, "hwid_seed", seed))
        SetEmuIniValue(ini, "hwid_seed", "auto");
}

// Must be called with g_emulatorMutex held. Installs/updates the emulator in
// the Roblox version folder, deploys the module if needed and keeps emu.ini wired.
void SyncEmulatorConfigLocked()
{
    EnsureEmulatorInstalledLocked();
    const fs::path folder = g_emuInstall.foundTarget ? g_emuInstall.folder : FindEmulatorFolderUncached();
    g_emulatorFolder = folder;
    if (folder.empty())
    {
        g_emulatorIniPath.clear();
        g_emulatorModulePath.clear();
        return;
    }
    const fs::path modulePath = OrionModulePath();
    g_emulatorModulePath = modulePath;
    g_emulatorIniPath = folder / L"emu.ini";
    const std::string moduleUtf8 = modulePath.empty() ? std::string() : WideToUtf8(modulePath.wstring());

    EmuIniFile ini;
    const bool existed = LoadEmuIniLines(g_emulatorIniPath, ini);
    if (!existed)
    {
        BuildDefaultEmuIni(ini, moduleUtf8);
    }
    else
    {
        EnsureEmuIniDefaults(ini);
        if (!moduleUtf8.empty())
            SetEmuIniValue(ini, "module_dll", moduleUtf8);
    }
    SaveEmuIniLines(g_emulatorIniPath, ini);
}

void EmulatorTick()
{
    static std::atomic<uint64_t> lastTick{0};
    const uint64_t now = GetTickCount64();
    uint64_t previous = lastTick.load(std::memory_order_relaxed);
    if (previous != 0 && now - previous < 2000)
        return;
    if (!lastTick.compare_exchange_strong(previous, now, std::memory_order_relaxed))
        return;
    std::lock_guard<std::recursive_mutex> lock(g_emulatorMutex);
    SyncEmulatorConfigLocked();
}

// Attach/inject/bridge are only permitted while the embedded emulator is the
// DLL installed in the active Roblox version folder.
bool EmulatorReadyForAttach()
{
    std::lock_guard<std::recursive_mutex> lock(g_emulatorMutex);
    EnsureEmulatorInstalledLocked();
    if (!g_emuInstall.installed || g_emuInstall.blocked)
        return false;
    return !OrionModulePath().empty();
}

json BuildEmulatorHostJson()
{
    std::lock_guard<std::recursive_mutex> lock(g_emulatorMutex);
    SyncEmulatorConfigLocked();

    EmuIniFile ini;
    const bool hasIni = !g_emulatorIniPath.empty() && LoadEmuIniLines(g_emulatorIniPath, ini);
    json flags = json::array();
    for (const auto& def : kEmuFlags)
    {
        bool on = def.defaultOn;
        std::string raw;
        bool parsed = false;
        if (hasIni && GetEmuIniValue(ini, def.name, raw) && EmuIniParseBool(raw, parsed))
            on = parsed;
        flags.push_back(json{{"name", def.name}, {"note", def.note}, {"effect", def.effect}, {"on", on}});
    }
    std::string seed = "auto";
    if (hasIni)
    {
        std::string value;
        if (GetEmuIniValue(ini, "hwid_seed", value) && !value.empty())
            seed = value;
    }
    json out = EmulatorInstallJsonLocked();
    out["flags"] = flags;
    out["seed"] = seed;
    out["folder"] = g_emulatorFolder.empty() ? std::string() : WideToUtf8(g_emulatorFolder.wstring());
    out["iniPath"] = g_emulatorIniPath.empty() ? std::string() : WideToUtf8(g_emulatorIniPath.wstring());
    out["modulePath"] = g_emulatorModulePath.empty() ? std::string() : WideToUtf8(g_emulatorModulePath.wstring());
    return out;
}

bool IsKnownEmuFlag(const std::string& name)
{
    const std::string lower = LowerAsciiCopy(name);
    for (const auto& def : kEmuFlags)
    {
        if (lower == def.name)
            return true;
    }
    return false;
}

bool ValidEmuSeedValue(const std::string& value)
{
    if (value.empty() || value.size() > 40)
        return false;
    const std::string lower = LowerAsciiCopy(value);
    if (lower == "auto" || lower == "random")
        return true;
    if (value.size() >= 3 && value[0] == '0' && (value[1] == 'x' || value[1] == 'X'))
    {
        if (value.size() > 10)
            return false;
        for (size_t i = 2; i < value.size(); ++i)
        {
            const char c = value[i];
            if (!((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F')))
                return false;
        }
        return true;
    }
    if (value.size() > 32)
        return false;
    for (const char c : value)
    {
        if (!((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '.' || c == '_' ||
              c == '+' || c == '-'))
            return false;
    }
    return true;
}

bool SetEmulatorIniSetting(const std::string& key, const std::string& value)
{
    std::lock_guard<std::recursive_mutex> lock(g_emulatorMutex);
    SyncEmulatorConfigLocked();
    if (g_emulatorIniPath.empty())
        return false;
    EmuIniFile ini;
    if (!LoadEmuIniLines(g_emulatorIniPath, ini))
        BuildDefaultEmuIni(ini, g_emulatorModulePath.empty() ? std::string() : WideToUtf8(g_emulatorModulePath.wstring()));
    SetEmuIniValue(ini, key, value);
    return SaveEmuIniLines(g_emulatorIniPath, ini);
}

bool HasBridgeRegistrationForPid(DWORD pid)
{
    if (!pid)
        return false;
    const fs::path path = LocalAppData() / L"Orion" / (L"bridge-" + std::to_wstring(pid) + L".json");
    std::error_code ec;
    if (!fs::is_regular_file(path, ec))
        return false;
    std::string raw;
    if (!ReadFileText(path, raw) || raw.empty())
        return false;
    json reg = json::parse(raw, nullptr, false);
    if (reg.is_discarded() || !reg.is_object())
        return false;
    return reg.value("pid", 0u) == pid && ProcessAlive(pid);
}

void HandleWebMessage(const std::string& raw)
{
    json msg;
    try
    {
        msg = json::parse(raw);
    }
    catch (...)
    {
        return;
    }
    if (!msg.is_object())
        return;
    const std::string type = msg.value("type", std::string{});

    if (type == "window:minimize")
    {
        ShowWindow(App().hwnd, SW_MINIMIZE);
    }
    else if (type == "window:maximize")
    {
        ShowWindow(App().hwnd, IsZoomed(App().hwnd) ? SW_RESTORE : SW_MAXIMIZE);
    }
    else if (type == "window:resize")
    {
        // Web edge handles forward to the native sizing loop (frameless window
        // has no non-client border of its own).
        const std::string edge = msg.value("edge", std::string{});
        UINT hit = 0;
        if (edge == "n") hit = HTTOP;
        else if (edge == "s") hit = HTBOTTOM;
        else if (edge == "e") hit = HTRIGHT;
        else if (edge == "w") hit = HTLEFT;
        else if (edge == "ne") hit = HTTOPRIGHT;
        else if (edge == "nw") hit = HTTOPLEFT;
        else if (edge == "se") hit = HTBOTTOMRIGHT;
        else if (edge == "sw") hit = HTBOTTOMLEFT;
        HWND hwnd = App().hwnd;
        if (hit && hwnd && !IsZoomed(hwnd) && !IsIconic(hwnd))
        {
            ReleaseCapture();
            SendMessageW(hwnd, WM_NCLBUTTONDOWN, hit, 0);
        }
    }
    else if (type == "window:close")
    {
        PostMessageW(App().hwnd, WM_CLOSE, 0, 0);
    }
    else if (type == "window:drag")
    {
        HWND hwnd = App().hwnd;
        if (!hwnd || IsZoomed(hwnd) || IsIconic(hwnd))
            return;
        POINT cursor{};
        if (!GetCursorPos(&cursor))
            return;
        RECT rc{};
        GetWindowRect(hwnd, &rc);
        App().drag.active = true;
        App().drag.startCursor = cursor;
        App().drag.startWindow = {rc.left, rc.top};
        App().drag.x = rc.left;
        App().drag.y = rc.top;
        SetTimer(hwnd, kSmoothDragTimer, kSmoothDragIntervalMs, nullptr);
    }
    else if (type == "clipboard:write")
    {
        SetClipboardText(msg.value("text", std::string{}));
    }
    else if (type == "clipboard:read")
    {
        PostJsonToWeb(json{{"type", "clipboard"}, {"text", GetClipboardText()}});
    }
    else if (type == "file:open")
    {
        wchar_t file[MAX_PATH]{};
        std::error_code openEc;
        fs::create_directories(WorkspaceFolder(), openEc);
        const std::wstring initialDir = WorkspaceFolder().wstring();
        OPENFILENAMEW ofn{};
        ofn.lStructSize = sizeof(ofn);
        ofn.hwndOwner = App().hwnd;
        ofn.lpstrInitialDir = initialDir.c_str();
        ofn.lpstrFilter = L"Lua scripts (*.lua;*.luau)\0*.lua;*.luau\0All files (*.*)\0*.*\0";
        ofn.lpstrFile = file;
        ofn.nMaxFile = MAX_PATH;
        ofn.Flags = OFN_FILEMUSTEXIST | OFN_PATHMUSTEXIST | OFN_NOCHANGEDIR;
        if (GetOpenFileNameW(&ofn))
        {
            std::string content;
            if (ReadFileText(file, content))
                PostJsonToWeb(json{{"type", "fileOpened"},
                                   {"name", WideToUtf8(fs::path(file).filename().wstring())},
                                   {"content", content}});
        }
    }
    else if (type == "file:save")
    {
        wchar_t file[MAX_PATH]{};
        const std::wstring defaultName = Utf8ToWide(msg.value("name", std::string("script.lua")));
        wcsncpy_s(file, defaultName.c_str(), _TRUNCATE);
        std::error_code saveEc;
        fs::create_directories(WorkspaceFolder(), saveEc);
        const std::wstring initialDir = WorkspaceFolder().wstring();
        OPENFILENAMEW ofn{};
        ofn.lStructSize = sizeof(ofn);
        ofn.hwndOwner = App().hwnd;
        ofn.lpstrInitialDir = initialDir.c_str();
        ofn.lpstrFilter = L"All files (*.*)\0*.*\0Lua scripts (*.lua;*.luau)\0*.lua;*.luau\0";
        ofn.lpstrFile = file;
        ofn.nMaxFile = MAX_PATH;
        ofn.Flags = OFN_OVERWRITEPROMPT | OFN_PATHMUSTEXIST | OFN_NOCHANGEDIR;
        if (GetSaveFileNameW(&ofn))
        {
            const std::string content = msg.value("content", std::string{});
            if (WriteFileText(file, content))
                PostJsonToWeb(json{{"type", "fileSaved"}, {"name", WideToUtf8(fs::path(file).filename().wstring())}});
        }
    }
    else if (type == "openFolder")
    {
        const std::string which = msg.value("which", std::string("orion"));
        std::error_code ec;
        fs::path folder;
        if (which == "workspace")
            folder = WorkspaceFolder();
        else if (which == "scripts")
            folder = ScriptsFolder();
        else if (which == "autoexec")
            folder = OrionDataRoot() / L"autoexec";
        else
            folder = LocalAppData() / L"Orion";
        fs::create_directories(folder, ec);
        ShellExecuteW(App().hwnd, L"open", folder.c_str(), nullptr, nullptr, SW_SHOWNORMAL);
    }
    else if (type == "procs")
    {
        EmulatorTick();
        const bool emulatorReady = EmulatorReadyForAttach();
        json emulatorInstall;
        {
            std::lock_guard<std::recursive_mutex> lock(g_emulatorMutex);
            emulatorInstall = EmulatorInstallJsonLocked();
        }
        json processes = json::array();
        const auto pids = OrionUI::FindRobloxProcesses();
        for (DWORD pid : pids)
        {
            const bool injected = emulatorReady &&
                                  (OrionUI::IsModuleLoaded(pid, L"Module.dll") || HasBridgeRegistrationForPid(pid));
            json proc{{"pid", pid}, {"injected", injected}};
            HANDLE process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pid);
            if (process)
            {
                FILETIME created{}, exited{}, kernel{}, user{};
                if (GetProcessTimes(process, &created, &exited, &kernel, &user))
                    proc["startTime"] = FileTimeToUnixMs(created);
                CloseHandle(process);
            }
            WindowTitleSearch search;
            search.pid = pid;
            EnumWindows(EnumProcWindowTitle, reinterpret_cast<LPARAM>(&search));
            if (!search.title.empty())
                proc["title"] = WideToUtf8(search.title);
            const json identity = ClientIdentityForPid(pid);
            for (auto it = identity.begin(); it != identity.end(); ++it)
                proc[it.key()] = it.value();
            processes.push_back(std::move(proc));
        }
        {
            std::lock_guard<std::mutex> lock(g_clientIdentityMutex);
            for (auto it = g_clientIdentity.begin(); it != g_clientIdentity.end();)
            {
                if (std::find(pids.begin(), pids.end(), it->first) == pids.end())
                    it = g_clientIdentity.erase(it);
                else
                    ++it;
            }
        }
        json reg;
        const bool bridge = emulatorReady && FindBridgeRegistration(reg);
        PostJsonToWeb(json{{"type", "procs"},
                           {"id", msg.value("id", 0)},
                           {"processes", processes},
                           {"bridge", bridge},
                           {"emulator", emulatorInstall}});
    }
    else if (type == "inject")
    {
        const DWORD wantedPid = msg.value("pid", 0u);
        std::thread([wantedPid]() {
            DWORD pid = wantedPid;
            if (!pid)
            {
                const auto pids = OrionUI::FindRobloxProcesses();
                if (pids.empty())
                {
                    PostEventFromAnyThread(
                        json{{"type", "injectResult"}, {"ok", false}, {"message", "RobloxPlayerBeta.exe is not running"}});
                    return;
                }
                pid = pids.front();
            }
            EmulatorTick();
            if (!EmulatorReadyForAttach())
            {
                std::string message;
                {
                    std::lock_guard<std::recursive_mutex> lock(g_emulatorMutex);
                    message = g_emuInstall.message;
                }
                if (OrionModulePath().empty())
                    message = "Module.dll was not found next to OrionUI.exe. Place Module.dll beside the UI, then restart.";
                else if (message.empty() || message == "Emulator installed")
                    message = "Attach is blocked. Close Roblox, restart OrionUI and launch Roblox again.";
                PostEventFromAnyThread(json{{"type", "injectResult"}, {"ok", false}, {"pid", pid}, {"message", message}});
                return;
            }
            if (OrionUI::IsModuleLoaded(pid, L"Module.dll") || HasBridgeRegistrationForPid(pid))
            {
                PostEventFromAnyThread(json{{"type", "injectResult"},
                                            {"ok", true},
                                            {"already", true},
                                            {"pid", pid},
                                            {"message", "Orion is already injected in this process"}});
                return;
            }
            // Module.dll is normally loaded from Versions\Orion; when another
            // Roblox process already has that file mapped the overwrite fails,
            // so the helper falls back to sibling folders. MainThread derives
            // the shared data root as <parent of module dir>\Orion, so every
            // sibling folder under Versions still resolves to Versions\Orion.
            const fs::path modulePath = OrionModulePath();
            if (modulePath.empty())
            {
                PostEventFromAnyThread(
                    json{{"type", "injectResult"}, {"ok", false}, {"message", "Could not extract embedded module files"}});
                return;
            }
            // Tell the module it was injected by the external UI: it keeps the
            // internal main panel hidden but still renders notifications and
            // explorer gizmos. The module consumes and deletes this marker.
            {
                std::error_code flagEc;
                const fs::path flagDir = LocalAppData() / L"Orion";
                fs::create_directories(flagDir, flagEc);
                const fs::path flagPath = flagDir / (L"external-" + std::to_wstring(pid) + L".flag");
                WriteFileText(flagPath, "external");
            }
            const OrionUI::InjectResult result = OrionUI::InjectModule(pid, modulePath);
            PostEventFromAnyThread(json{{"type", "injectResult"},
                                        {"ok", result.ok},
                                        {"pid", result.pid},
                                        {"message", WideToUtf8(result.message)}});
        }).detach();
    }
    else if (type == "bridge")
    {
        const int id = msg.value("id", 0);
        const std::string method = msg.value("method", std::string{});
        const json params = msg.contains("params") && msg["params"].is_object() ? msg["params"] : json::object();
        std::thread([id, method, params]() {
            json result;
            std::string error;
            const bool ok = BridgeRequest(method, params, result, error);
            if (ok)
                PostEventFromAnyThread(json{{"type", "bridgeResult"}, {"id", id}, {"ok", true}, {"result", result}});
            else
                PostEventFromAnyThread(json{{"type", "bridgeResult"}, {"id", id}, {"ok", false}, {"error", error}});
        }).detach();
    }
    else if (type == "module:update-check")
    {
        const int id = msg.value("id", 0);
        std::thread([id]() {
            const ModuleReleaseInfo info = CheckModuleUpdate();
            {
                std::lock_guard<std::mutex> lock(g_moduleReleaseMutex);
                g_moduleRelease = info;
            }
            PostEventFromAnyThread(json{{"type", "moduleUpdate"},
                                        {"id", id},
                                        {"action", "check"},
                                        {"ok", info.ok},
                                        {"available", info.available},
                                        {"missing", info.missing},
                                        {"currentVersion", info.currentVersion},
                                        {"latestVersion", info.latestVersion},
                                        {"tagName", info.tagName},
                                        {"message", info.message},
                                        {"error", info.error}});
        }).detach();
    }
    else if (type == "module:update-install")
    {
        const int id = msg.value("id", 0);
        std::thread([id]() {
            std::string message;
            std::string error;
            const bool ok = InstallModuleUpdate(message, error);
            ModuleReleaseInfo info;
            {
                std::lock_guard<std::mutex> lock(g_moduleReleaseMutex);
                info = g_moduleRelease;
            }
            PostEventFromAnyThread(json{{"type", "moduleUpdate"},
                                        {"id", id},
                                        {"action", "install"},
                                        {"ok", ok},
                                        {"available", info.available},
                                        {"missing", info.missing},
                                        {"currentVersion", info.currentVersion},
                                        {"latestVersion", info.latestVersion},
                                        {"tagName", info.tagName},
                                        {"message", ok ? message : (error.empty() ? info.message : error)},
                                        {"error", error}});
        }).detach();
    }
    else if (type == "emulator:update-check")
    {
        const int id = msg.value("id", 0);
        std::thread([id]() {
            const EmulatorUpdateInfo info = CheckEmulatorUpdate();
            PostEventFromAnyThread(json{{"type", "emulatorUpdate"},
                                        {"id", id},
                                        {"action", "check"},
                                        {"ok", info.ok},
                                        {"available", info.available},
                                        {"missing", info.missing},
                                        {"currentVersion", info.currentVersion},
                                        {"latestVersion", info.latestVersion},
                                        {"tagName", info.tagName},
                                        {"message", info.message},
                                        {"error", info.error}});
        }).detach();
    }
    else if (type == "emulator:update-install")
    {
        const int id = msg.value("id", 0);
        std::thread([id]() {
            std::string message;
            std::string error;
            bool ok = false;
            const fs::path target = FindRobloxInstallTargetFolder();
            if (target.empty())
                error = "Roblox installation was not found";
            else if (DownloadEmulatorDllForFolder(target, message, error, true))
            {
                std::lock_guard<std::recursive_mutex> lock(g_emulatorMutex);
                // Force a fresh install pass so the updated sidecar DLL is deployed.
                g_emuInstall = EmuInstallInfo{};
                EnsureEmulatorInstalledLocked();
                ok = g_emuInstall.installed && !g_emuInstall.blocked;
                if (!ok && error.empty())
                    error = g_emuInstall.message.empty() ? "Could not install the emulator DLL into the Roblox folder" : g_emuInstall.message;
            }
            std::string currentVersion = ReadEmulatorReleaseTag();
            std::string latestVersion = currentVersion;
            std::string msg = ok ? (message.empty() ? "Emulator updated" : message) : (error.empty() ? "Emulator update failed" : error);
            PostEventFromAnyThread(json{{"type", "emulatorUpdate"},
                                        {"id", id},
                                        {"action", "install"},
                                        {"ok", ok},
                                        {"available", false},
                                        {"missing", false},
                                        {"currentVersion", currentVersion},
                                        {"latestVersion", latestVersion},
                                        {"tagName", latestVersion},
                                        {"message", msg},
                                        {"error", error}});
        }).detach();
    }
    else if (type == "emulator:folders")
    {
        const int id = msg.value("id", 0);
        const auto versions = DetectRobloxVersionFolders();
        const fs::path selected = FindRobloxInstallTargetFolder();
        json list = json::array();
        for (const auto& version : versions)
        {
            const fs::path dll = version.folder / L"RobloxPlayerBeta.dll";
            list.push_back(json{{"launcher", WideToUtf8(version.launcher)},
                                {"folderName", WideToUtf8(version.folder.filename().wstring())},
                                {"folder", WideToUtf8(version.folder.wstring())},
                                {"emulatorInstalled", IsEmulatorDllFile(dll)},
                                {"selected", version.folder == selected}});
        }
        PostJsonToWeb(json{{"type", "emulatorFolders"},
                           {"id", id},
                           {"ok", true},
                           {"folders", list},
                           {"selectedFolder", selected.empty() ? std::string() : WideToUtf8(selected.wstring())}});
    }
    else if (type == "emulator:state")
    {
        const int id = msg.value("id", 0);
        json out = BuildEmulatorHostJson();
        out["type"] = "emulatorConfig";
        out["id"] = id;
        out["ok"] = true;
        PostJsonToWeb(out);
    }
    else if (type == "emulator:install")
    {
        const int id = msg.value("id", 0);
        const std::string requestedFolder = msg.value("folder", std::string{});
        std::thread([id, requestedFolder]() {
            std::string folderError;
            std::string downloadMessage;
            if (!requestedFolder.empty())
            {
                const fs::path pickedPath = fs::path(Utf8ToWide(requestedFolder));
                std::error_code folderEc;
                if (fs::is_regular_file(pickedPath / L"RobloxPlayerBeta.exe", folderEc))
                {
                    SaveEmulatorFolderOverride(pickedPath.wstring());
                    if (EmulatorDllBytes().empty())
                    {
                        std::string dlError;
                        if (!DownloadEmulatorDllForFolder(pickedPath, downloadMessage, dlError))
                            folderError = dlError;
                    }
                }
                else
                    folderError = "RobloxPlayerBeta.exe was not found in that folder";
            }
            else if (EmulatorDllBytes().empty())
            {
                const fs::path target = FindRobloxInstallTargetFolder();
                if (!target.empty())
                {
                    std::string dlError;
                    if (!DownloadEmulatorDllForFolder(target, downloadMessage, dlError))
                        folderError = dlError;
                }
            }
            json out;
            {
                std::lock_guard<std::recursive_mutex> lock(g_emulatorMutex);
                // Force a fresh install pass over the target version folder.
                g_emuInstall = EmuInstallInfo{};
                EnsureEmulatorInstalledLocked();
                out = BuildEmulatorHostJson();
            }
            out["type"] = "emulatorConfig";
            out["id"] = id;
            out["ok"] = folderError.empty();
            out["error"] = folderError;
            if (!folderError.empty())
                out["message"] = folderError;
            (void)downloadMessage;
            PostEventFromAnyThread(out);
        }).detach();
    }
    else if (type == "emulator:choose-folder")
    {
        const int id = msg.value("id", 0);
        const std::string requestedFolder = msg.value("folder", std::string{});
        std::wstring picked;
        std::string error;
        if (!requestedFolder.empty())
        {
            const fs::path requestedPath = fs::path(Utf8ToWide(requestedFolder));
            std::error_code requestedEc;
            if (fs::is_regular_file(requestedPath / L"RobloxPlayerBeta.exe", requestedEc))
                picked = requestedPath.wstring();
            else
                error = "RobloxPlayerBeta.exe was not found in that folder";
        }
        else
        {
            BROWSEINFOW bi{};
            bi.hwndOwner = App().hwnd;
            bi.lpszTitle = L"Choose the Roblox version folder (contains RobloxPlayerBeta.exe)";
            bi.ulFlags = BIF_RETURNONLYFSDIRS | BIF_NEWDIALOGSTYLE;
            PIDLIST_ABSOLUTE pidl = SHBrowseForFolderW(&bi);
            if (pidl)
            {
                wchar_t path[MAX_PATH]{};
                if (SHGetPathFromIDListW(pidl, path))
                    picked = path;
                CoTaskMemFree(pidl);
            }
        }
        if (!picked.empty())
        {
            std::error_code ec;
            if (fs::is_regular_file(fs::path(picked) / L"RobloxPlayerBeta.exe", ec))
                SaveEmulatorFolderOverride(picked);
            else
                error = "RobloxPlayerBeta.exe was not found in that folder";
        }
        json out;
        {
            std::lock_guard<std::recursive_mutex> lock(g_emulatorMutex);
            SyncEmulatorConfigLocked();
            out = BuildEmulatorHostJson();
        }
        out["type"] = "emulatorConfig";
        out["id"] = id;
        out["ok"] = error.empty();
        out["error"] = error;
        PostJsonToWeb(out);
    }
    else if (type == "emulator:launch-roblox")
    {
        const int id = msg.value("id", 0);
        const std::wstring exe = FindRobloxPlayerExecutable();
        bool ok = false;
        std::string error;
        if (exe.empty())
            error = "RobloxPlayerBeta.exe was not found";
        else
        {
            HINSTANCE launchedExe = ShellExecuteW(nullptr, L"open", exe.c_str(), nullptr, nullptr, SW_SHOWNORMAL);
            ok = reinterpret_cast<intptr_t>(launchedExe) > 32;
            if (!ok)
                error = "Could not launch Roblox";
        }
        PostJsonToWeb(json{{"type", "emulatorLaunched"}, {"id", id}, {"ok", ok}, {"error", error}});
    }
    else if (type == "emulator:setflag")
    {
        const int id = msg.value("id", 0);
        std::string name = msg.value("name", std::string{});
        const std::string lower = LowerAsciiCopy(name);
        bool value = false;
        const auto valueIt = msg.find("value");
        if (valueIt != msg.end())
        {
            if (valueIt->is_boolean())
                value = valueIt->get<bool>();
            else if (valueIt->is_number())
                value = valueIt->get<double>() != 0;
        }
        bool ok = false;
        std::string error;
        if (IsKnownEmuFlag(lower))
            ok = SetEmulatorIniSetting(lower, value ? "true" : "false");
        if (!ok)
            error = "Emulator is not installed in Roblox\\Versions";
        json out = BuildEmulatorHostJson();
        out["type"] = "emulatorConfig";
        out["id"] = id;
        out["ok"] = ok;
        out["error"] = error;
        PostJsonToWeb(out);
    }
    else if (type == "emulator:setseed")
    {
        const int id = msg.value("id", 0);
        const std::string seed = TrimAsciiCopy(msg.value("seed", std::string("auto")));
        bool ok = false;
        std::string error;
        if (!ValidEmuSeedValue(seed))
            error = "Invalid HWID profile (use auto, 0xHEX or up to 32 name characters)";
        else
            ok = SetEmulatorIniSetting("hwid_seed", seed);
        if (!ok && error.empty())
            error = "Emulator is not installed in Roblox\\Versions";
        json out = BuildEmulatorHostJson();
        out["type"] = "emulatorConfig";
        out["id"] = id;
        out["ok"] = ok;
        out["error"] = error;
        PostJsonToWeb(out);
    }
    else if (type == "accounts:list")
    {
        const int id = msg.value("id", 0);
        PostJsonToWeb(json{{"type", "accounts"}, {"id", id}, {"accounts", LoadSavedAccounts()}});
    }
    else if (type == "accounts:save")
    {
        const int id = msg.value("id", 0);
        std::string error;
        SaveAccountFromCookie(msg, error);
        PostJsonToWeb(json{{"type", "accountOp"},
                           {"id", id},
                           {"op", "save"},
                           {"ok", error.empty()},
                           {"error", error},
                           {"accounts", LoadSavedAccounts()}});
    }
    else if (type == "accounts:delete")
    {
        const int id = msg.value("id", 0);
        const std::string accountId = msg.value("accountId", std::string{});
        const bool ok = DeleteSavedAccount(accountId);
        PostJsonToWeb(json{{"type", "accountOp"},
                           {"id", id},
                           {"op", "delete"},
                           {"ok", ok},
                           {"error", ok ? std::string{} : std::string("Could not delete saved account")},
                           {"accounts", LoadSavedAccounts()}});
    }
    else if (type == "accounts:add-cookie")
    {
        const int id = msg.value("id", 0);
        const std::string cookie = msg.value("cookie", std::string{});
        std::thread([id, cookie]() {
            std::string err;
            json created;
            const bool ok = AddAccountFromCookie(cookie, created, err);
            PostEventFromAnyThread(json{{"type", "accountOp"},
                                        {"id", id},
                                        {"op", "add-cookie"},
                                        {"ok", ok},
                                        {"error", err},
                                        {"username", ok ? created.value("username", std::string{}) : std::string{}},
                                        {"accounts", LoadSavedAccounts()}});
        }).detach();
    }
    else if (type == "accounts:copy-cookie")
    {
        const int id = msg.value("id", 0);
        const std::string accountId = msg.value("accountId", std::string{});
        std::string error;
        const std::string cookie = ReadAccountCookie(accountId, error);
        PostJsonToWeb(json{{"type", "accountCookie"},
                           {"id", id},
                           {"accountId", accountId},
                           {"ok", !cookie.empty()},
                           {"error", error},
                           {"cookie", cookie}});
    }
    else if (type == "browser:open")
    {
        const std::wstring url = Utf8ToWide(msg.value("url", std::string{}));
        if (!url.empty())
            ShellExecuteW(nullptr, L"open", url.c_str(), nullptr, nullptr, SW_SHOWNORMAL);
    }
    else if (type == "thumb:gameicon")
    {
        // Resolve a Roblox place icon URL host-side: thumbnails.roblox.com does
        // not send CORS headers, so the WebView cannot fetch it directly.
        const int id = msg.value("id", 0);
        const long long placeId = msg.value("placeId", 0LL);
        std::string url;
        std::string error;
        if (placeId > 0)
        {
            const std::wstring path = L"/v1/places/gameicons?placeIds=" + std::to_wstring(placeId) +
                                      L"&returnPolicy=PlaceHolder&size=512x512&format=Png&isCircular=false";
            std::string body;
            if (WinHttpHttpsRequest(L"GET", L"thumbnails.roblox.com", path, {}, nullptr, body, error))
            {
                try
                {
                    const json parsed = json::parse(body);
                    if (parsed.contains("data") && parsed["data"].is_array() && !parsed["data"].empty())
                    {
                        const auto& item = parsed["data"][0];
                        if (item.contains("imageUrl") && item["imageUrl"].is_string())
                            url = item["imageUrl"].get<std::string>();
                    }
                }
                catch (...)
                {
                }
            }
        }
        PostJsonToWeb(json{{"type", "thumbResult"}, {"id", id}, {"ok", !url.empty()},
                           {"url", url}, {"error", url.empty() ? (error.empty() ? "No thumbnail" : error) : std::string()}});
    }
    else if (type == "game:info")
    {
        // Resolves a place's name/creator/icon host-side (Roblox APIs do not
        // send CORS headers, so the WebView cannot call them directly).
        const int id = msg.value("id", 0);
        const long long placeId = msg.value("placeId", 0LL);
        std::thread([id, placeId]() {
            json out{{"type", "gameInfo"},
                     {"id", id},
                     {"placeId", placeId},
                     {"ok", false},
                     {"name", ""},
                     {"creator", ""},
                     {"iconUrl", ""},
                     {"error", ""}};
            if (placeId <= 0)
            {
                out["error"] = "Invalid place id";
                PostEventFromAnyThread(out);
                return;
            }
            std::string name;
            std::string creator;
            std::string icon;
            std::string error;
            // Authenticated endpoint: returns the real place name/creator for
            // the logged-in Roblox session on this machine.
            const std::string cookie = LocalRobloxCookie();
            if (!cookie.empty())
            {
                const std::wstring cookieHeader = L"Cookie: .ROBLOSECURITY=" + Utf8ToWide(cookie) + L"\r\n";
                std::string body;
                std::string reqError;
                const std::wstring path = L"/v1/games/multiget-place-details?placeIds=" + std::to_wstring(placeId);
                if (WinHttpHttpsRequest(L"GET", L"games.roblox.com", path, {}, cookieHeader.c_str(), body, reqError))
                {
                    try
                    {
                        const json parsed = json::parse(body);
                        if (parsed.is_array() && !parsed.empty() && parsed[0].is_object())
                        {
                            const auto& item = parsed[0];
                            if (item.contains("name") && item["name"].is_string())
                                name = item["name"].get<std::string>();
                            if (item.contains("creator") && item["creator"].is_object() &&
                                item["creator"].contains("name") && item["creator"]["name"].is_string())
                                creator = item["creator"]["name"].get<std::string>();
                        }
                    }
                    catch (...)
                    {
                    }
                }
            }
            if (name.empty())
            {
                long long universeId = 0;
                {
                    std::string body;
                    std::string reqError;
                    const std::wstring path = L"/universes/v1/places/" + std::to_wstring(placeId) + L"/universe";
                    if (WinHttpHttpsRequest(L"GET", L"apis.roblox.com", path, {}, nullptr, body, reqError))
                    {
                        try
                        {
                            const json parsed = json::parse(body);
                            if (parsed.contains("universeId") && parsed["universeId"].is_number())
                                universeId = parsed["universeId"].get<long long>();
                        }
                        catch (...)
                        {
                        }
                    }
                }
                if (universeId > 0)
                {
                    std::string body;
                    std::string reqError;
                    const std::wstring path = L"/v1/games?universeIds=" + std::to_wstring(universeId);
                    if (WinHttpHttpsRequest(L"GET", L"games.roblox.com", path, {}, nullptr, body, reqError))
                    {
                        try
                        {
                            const json parsed = json::parse(body);
                            if (parsed.contains("data") && parsed["data"].is_array() && !parsed["data"].empty())
                            {
                                const auto& game = parsed["data"][0];
                                if (game.contains("name") && game["name"].is_string())
                                    name = game["name"].get<std::string>();
                                if (game.contains("creator") && game["creator"].is_object() &&
                                    game["creator"].contains("name") && game["creator"]["name"].is_string())
                                    creator = game["creator"]["name"].get<std::string>();
                            }
                        }
                        catch (...)
                        {
                        }
                    }
                }
            }
            {
                std::string body;
                std::string reqError;
                const std::wstring path = L"/v1/places/gameicons?placeIds=" + std::to_wstring(placeId) +
                                          L"&returnPolicy=PlaceHolder&size=256x256&format=Png&isCircular=false";
                if (WinHttpHttpsRequest(L"GET", L"thumbnails.roblox.com", path, {}, nullptr, body, reqError))
                {
                    try
                    {
                        const json parsed = json::parse(body);
                        if (parsed.contains("data") && parsed["data"].is_array() && !parsed["data"].empty())
                        {
                            const auto& item = parsed["data"][0];
                            if (item.contains("imageUrl") && item["imageUrl"].is_string())
                                icon = item["imageUrl"].get<std::string>();
                        }
                    }
                    catch (...)
                    {
                    }
                }
                else if (error.empty())
                {
                    error = reqError;
                }
            }
            out["name"] = name;
            out["creator"] = creator;
            out["iconUrl"] = icon;
            const bool ok = !name.empty() || !icon.empty();
            out["ok"] = ok;
            out["error"] = ok ? std::string() : (error.empty() ? "Game info not found" : error);
            PostEventFromAnyThread(out);
        }).detach();
    }
    else if (type == "accounts:launch")
    {
        const int id = msg.value("id", 0);
        std::vector<std::string> ids;
        if (msg.contains("ids") && msg["ids"].is_array())
        {
            for (const auto& value : msg["ids"])
                if (value.is_string())
                    ids.push_back(value.get<std::string>());
        }
        std::thread([id, ids]() {
            std::vector<std::string> launched;
            std::string error;
            const bool ok = LaunchSavedAccounts(ids, launched, error);
            PostEventFromAnyThread(json{{"type", "accountOp"},
                                        {"id", id},
                                        {"op", "launch"},
                                        {"ok", ok},
                                        {"error", error},
                                        {"launched", launched},
                                        {"accounts", LoadSavedAccounts()}});
        }).detach();
    }
    else if (type == "browser:fetch")
    {
        const int id = msg.value("id", 0);
        const std::string query = msg.value("query", std::string{});
        const int page = std::max(1, msg.value("page", 1));
        std::thread([id, query, page]() {
            std::string error;
            const json result = BrowserFetchScriptBlox(query, page, error);
            if (result.is_object())
                PostEventFromAnyThread(json{{"type", "browserFetch"}, {"id", id}, {"ok", true}, {"result", result}});
            else
                PostEventFromAnyThread(json{{"type", "browserFetch"},
                                            {"id", id},
                                            {"ok", false},
                                            {"error", error.empty() ? std::string("ScriptBlox request failed") : error}});
        }).detach();
    }
    else if (type == "fs:list")
    {
        const int id = msg.value("id", 0);
        const std::string kind = msg.value("kind", std::string("workspace"));
        PostJsonToWeb(json{{"type", "fsList"}, {"id", id}, {"kind", kind}, {"files", ListFolderFiles(FolderForKind(kind))}});
    }
    else if (type == "fs:read")
    {
        const int id = msg.value("id", 0);
        const std::string kind = msg.value("kind", std::string("workspace"));
        std::wstring name;
        if (!SafeFileName(msg.value("name", std::string{}), name))
        {
            PostJsonToWeb(json{{"type", "fsRead"}, {"id", id}, {"ok", false}, {"error", "Invalid file name"}});
        }
        else
        {
            std::string content;
            const bool ok = ReadFileText(FolderForKind(kind) / name, content);
            PostJsonToWeb(json{{"type", "fsRead"},
                               {"id", id},
                               {"ok", ok},
                               {"kind", kind},
                               {"name", WideToUtf8(name)},
                               {"content", ok ? content : std::string{}},
                               {"error", ok ? std::string{} : std::string("Could not read file")}});
        }
    }
    else if (type == "fs:write")
    {
        const int id = msg.value("id", 0);
        const std::string kind = msg.value("kind", std::string("workspace"));
        std::wstring name;
        const std::string content = msg.value("content", std::string{});
        if (!SafeFileName(msg.value("name", std::string{}), name))
        {
            PostJsonToWeb(json{{"type", "fsWrite"}, {"id", id}, {"ok", false}, {"error", "Invalid file name"}});
        }
        else
        {
            const bool ok = WriteFileText(FolderForKind(kind) / name, content);
            PostJsonToWeb(json{{"type", "fsWrite"},
                               {"id", id},
                               {"ok", ok},
                               {"kind", kind},
                               {"name", WideToUtf8(name)},
                               {"error", ok ? std::string{} : std::string("Could not write file")}});
        }
    }
    else if (type == "fs:delete")
    {
        const int id = msg.value("id", 0);
        const std::string kind = msg.value("kind", std::string("workspace"));
        std::wstring name;
        if (!SafeFileName(msg.value("name", std::string{}), name))
        {
            PostJsonToWeb(json{{"type", "fsDelete"}, {"id", id}, {"ok", false}, {"error", "Invalid file name"}});
        }
        else
        {
            std::error_code ec;
            const bool ok = fs::remove(FolderForKind(kind) / name, ec) && !ec;
            PostJsonToWeb(json{{"type", "fsDelete"},
                               {"id", id},
                               {"ok", ok},
                               {"kind", kind},
                               {"name", WideToUtf8(name)},
                               {"error", ok ? std::string{} : std::string("Could not delete file")}});
        }
    }
    else if (type == "tabs:load")
    {
        const int id = msg.value("id", 0);
        std::string raw;
        json tabs = nullptr;
        if (ReadFileText(OrionDataRoot() / L"tabs.json", raw) && !raw.empty())
        {
            json parsed = json::parse(raw, nullptr, false);
            if (!parsed.is_discarded())
                tabs = parsed;
        }
        PostJsonToWeb(json{{"type", "tabsLoaded"}, {"id", id}, {"tabs", tabs}});
    }
    else if (type == "tabs:save")
    {
        try
        {
            json root{{"active_tab", msg.value("active_tab", 0)}, {"tabs", msg.value("tabs", json::array())}};
            std::error_code ec;
            fs::create_directories(OrionDataRoot(), ec);
            WriteFileText(OrionDataRoot() / L"tabs.json", root.dump());
        }
        catch (...)
        {
        }
    }
}

template <typename Interface> class HandlerBase : public Interface
{
  public:
    ULONG STDMETHODCALLTYPE AddRef() override
    {
        return ++refs_;
    }
    ULONG STDMETHODCALLTYPE Release() override
    {
        const ULONG r = --refs_;
        if (r == 0)
            delete this;
        return r;
    }
    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid, void** ppv) override
    {
        if (!ppv)
            return E_POINTER;
        if (riid == __uuidof(IUnknown) || riid == __uuidof(Interface))
        {
            *ppv = static_cast<Interface*>(this);
            AddRef();
            return S_OK;
        }
        *ppv = nullptr;
        return E_NOINTERFACE;
    }

  protected:
    std::atomic<ULONG> refs_{1};
};

class EnvCreatedHandler final : public HandlerBase<ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler>
{
  public:
    explicit EnvCreatedHandler(std::function<void(HRESULT, ICoreWebView2Environment*)> fn) : fn_(std::move(fn)) {}
    HRESULT STDMETHODCALLTYPE Invoke(HRESULT errorCode, ICoreWebView2Environment* env) override
    {
        fn_(errorCode, env);
        return S_OK;
    }

  private:
    std::function<void(HRESULT, ICoreWebView2Environment*)> fn_;
};

class ControllerCreatedHandler final : public HandlerBase<ICoreWebView2CreateCoreWebView2ControllerCompletedHandler>
{
  public:
    explicit ControllerCreatedHandler(std::function<void(HRESULT, ICoreWebView2Controller*)> fn)
    : fn_(std::move(fn))
    {
    }
    HRESULT STDMETHODCALLTYPE Invoke(HRESULT errorCode, ICoreWebView2Controller* controller) override
    {
        fn_(errorCode, controller);
        return S_OK;
    }

  private:
    std::function<void(HRESULT, ICoreWebView2Controller*)> fn_;
};

class WebMessageHandler final : public HandlerBase<ICoreWebView2WebMessageReceivedEventHandler>
{
  public:
    HRESULT STDMETHODCALLTYPE Invoke(ICoreWebView2*, ICoreWebView2WebMessageReceivedEventArgs* args) override
    {
        LPWSTR raw = nullptr;
        if (args && SUCCEEDED(args->get_WebMessageAsJson(&raw)) && raw)
        {
            HandleWebMessage(WideToUtf8(raw));
            CoTaskMemFree(raw);
        }
        return S_OK;
    }
};

void FailWebView(const std::wstring& message)
{
    MessageBoxW(App().hwnd, message.c_str(), L"OrionUI", MB_ICONERROR | MB_OK);
    PostMessageW(App().hwnd, WM_CLOSE, 0, 0);
}

void InitializeWebView()
{
    AppState& app = App();

    const fs::path loaderPath = LocalAppData() / L"Orion" / L"WebView2Loader.dll";
    ExtractEmbeddedResource(IDR_WEBVIEW2_LOADER, loaderPath);
    HMODULE loader = LoadLibraryW(loaderPath.c_str());
    if (!loader)
        loader = LoadLibraryW(L"WebView2Loader.dll");
    if (!loader)
    {
        FailWebView(L"WebView2Loader.dll could not be loaded.");
        return;
    }

    using CreateEnvFn = HRESULT(STDMETHODCALLTYPE*)(PCWSTR, PCWSTR, ICoreWebView2EnvironmentOptions*,
                                                    ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler*);
    auto createEnv = reinterpret_cast<CreateEnvFn>(GetProcAddress(loader, "CreateCoreWebView2EnvironmentWithOptions"));
    if (!createEnv)
    {
        FailWebView(L"WebView2 runtime entry point is missing.");
        return;
    }

    fs::path webFolder;
    if (!ExtractWebAssets(webFolder))
    {
        FailWebView(L"Embedded web UI files could not be extracted.");
        return;
    }

    const fs::path userData = LocalAppData() / L"Orion" / L"webview2-ui";
    std::error_code ec;
    fs::create_directories(userData, ec);

    Microsoft::WRL::ComPtr<CoreWebView2EnvironmentOptions> options =
        Microsoft::WRL::Make<CoreWebView2EnvironmentOptions>();
    std::wstring browserArgs =
        L"--no-proxy-server --disable-background-networking --disable-extensions --disable-default-apps "
        L"--no-first-run --disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection";
    wchar_t debugPort[16]{};
    const bool debugPortEnabled = GetEnvironmentVariableW(L"ORIONUI_DEBUG_PORT", debugPort, 16) > 0 && debugPort[0] != L'\0';
    if (debugPortEnabled)
    {
        browserArgs += L" --remote-debugging-port=";
        browserArgs += debugPort;
    }
    options->put_AdditionalBrowserArguments(browserArgs.c_str());
    options->put_EnableTrackingPrevention(FALSE);
    options->put_AreBrowserExtensionsEnabled(FALSE);

    const HRESULT hr = createEnv(
        nullptr, userData.c_str(), options.Get(),
        new EnvCreatedHandler(
            [webFolder, debugPortEnabled](HRESULT code, ICoreWebView2Environment* env) {
                if (FAILED(code) || !env)
                {
                    FailWebView(L"WebView2 environment could not be created.");
                    return;
                }
                env->CreateCoreWebView2Controller(
                    App().hwnd, new ControllerCreatedHandler(
                                    [webFolder, debugPortEnabled](HRESULT ccode, ICoreWebView2Controller* controller) {
                                        if (FAILED(ccode) || !controller)
                                        {
                                            FailWebView(L"WebView2 controller could not be created.");
                                            return;
                                        }
                                        controller->AddRef();
                                        App().controller = controller;
                                        // Match WebView2's default background to the Dark shell so
                                        // there is never a white flash before the page paints.
                                        Microsoft::WRL::ComPtr<ICoreWebView2Controller2> controller2;
                                        if (SUCCEEDED(controller->QueryInterface(IID_PPV_ARGS(&controller2))) && controller2)
                                        {
                                            COREWEBVIEW2_COLOR dark{};
                                            dark.A = 255;
                                            dark.R = 8;
                                            dark.G = 8;
                                            dark.B = 8;
                                            controller2->put_DefaultBackgroundColor(dark);
                                        }
                                        UpdateWebBounds();
                                        controller->put_IsVisible(TRUE);

                                        ICoreWebView2* webview = nullptr;
                                        if (FAILED(controller->get_CoreWebView2(&webview)) || !webview)
                                        {
                                            FailWebView(L"WebView2 instance is unavailable.");
                                            return;
                                        }
                                        App().webview = webview;

                                        Microsoft::WRL::ComPtr<ICoreWebView2Settings> settings;
                                        if (SUCCEEDED(webview->get_Settings(&settings)) && settings)
                                        {
                                            settings->put_AreDefaultContextMenusEnabled(FALSE);
                                            settings->put_AreDevToolsEnabled(debugPortEnabled ? TRUE : FALSE);
                                            settings->put_IsStatusBarEnabled(FALSE);
                                            settings->put_IsZoomControlEnabled(FALSE);
                                        }

                                        EventRegistrationToken token{};
                                        webview->add_WebMessageReceived(new WebMessageHandler(), &token);

                                        Microsoft::WRL::ComPtr<ICoreWebView2_3> webview3;
                                        if (SUCCEEDED(webview->QueryInterface(IID_PPV_ARGS(&webview3))) && webview3)
                                            webview3->SetVirtualHostNameToFolderMapping(
                                                L"orion.local", webFolder.c_str(),
                                                COREWEBVIEW2_HOST_RESOURCE_ACCESS_KIND_ALLOW);

                                        webview->Navigate(L"https://orion.local/index.html");
                                    }));
            }));
    if (FAILED(hr))
        FailWebView(L"WebView2 runtime could not be started.");
}

LRESULT CALLBACK WindowProc(HWND hwnd, UINT msg, WPARAM wparam, LPARAM lparam)
{
    switch (msg)
    {
    case WM_NCCALCSIZE:
        if (wparam)
            return 0;
        break;
    case WM_NCHITTEST:
    {
        if (IsZoomed(hwnd))
            return HTCLIENT;
        POINT pt{GET_X_LPARAM(lparam), GET_Y_LPARAM(lparam)};
        RECT rc{};
        GetWindowRect(hwnd, &rc);
        const int border = kResizeBorder;
        const bool left = pt.x >= rc.left && pt.x < rc.left + border;
        const bool right = pt.x <= rc.right && pt.x > rc.right - border;
        const bool top = pt.y >= rc.top && pt.y < rc.top + border;
        const bool bottom = pt.y <= rc.bottom && pt.y > rc.bottom - border;
        if (top && left)
            return HTTOPLEFT;
        if (top && right)
            return HTTOPRIGHT;
        if (bottom && left)
            return HTBOTTOMLEFT;
        if (bottom && right)
            return HTBOTTOMRIGHT;
        if (left)
            return HTLEFT;
        if (right)
            return HTRIGHT;
        if (top)
            return HTTOP;
        if (bottom)
            return HTBOTTOM;
        return HTCLIENT;
    }
    case WM_GETMINMAXINFO:
    {
        auto* info = reinterpret_cast<MINMAXINFO*>(lparam);
        info->ptMinTrackSize.x = 760;
        info->ptMinTrackSize.y = 520;
        return 0;
    }
    case WM_SIZE:
        UpdateWebBounds();
        ApplyWindowRegion(hwnd);
        PostJsonToWeb({{"type", "window:state"}, {"maximized", IsZoomed(hwnd) != FALSE}});
        if (IsIconic(hwnd) && App().drag.active)
        {
            App().drag.active = false;
            KillTimer(hwnd, kSmoothDragTimer);
        }
        return 0;
    case WM_TIMER:
        if (wparam == kSmoothDragTimer)
        {
            SmoothDragState& drag = App().drag;
            if (!drag.active)
            {
                KillTimer(hwnd, kSmoothDragTimer);
                return 0;
            }
            POINT cursor{};
            GetCursorPos(&cursor);
            if ((GetAsyncKeyState(VK_LBUTTON) & 0x8000) == 0)
            {
                drag.active = false;
                KillTimer(hwnd, kSmoothDragTimer);
                return 0;
            }
            const double targetX = static_cast<double>(drag.startWindow.x) + (cursor.x - drag.startCursor.x);
            const double targetY = static_cast<double>(drag.startWindow.y) + (cursor.y - drag.startCursor.y);
            // Slight trailing ease so the window glides after the cursor.
            constexpr double kFollow = 0.2;
            drag.x += (targetX - drag.x) * kFollow;
            drag.y += (targetY - drag.y) * kFollow;
            if (std::abs(targetX - drag.x) < 0.4)
                drag.x = targetX;
            if (std::abs(targetY - drag.y) < 0.4)
                drag.y = targetY;
            SetWindowPos(hwnd, nullptr, static_cast<int>(std::lround(drag.x)), static_cast<int>(std::lround(drag.y)), 0, 0,
                         SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE);
            return 0;
        }
        break;
    case WM_NCACTIVATE:
        // Never let DefWindowProc paint a non-client frame on focus changes.
        return TRUE;
    case WM_ERASEBKGND:
    {
        HDC dc = reinterpret_cast<HDC>(wparam);
        RECT rc{};
        GetClientRect(hwnd, &rc);
        HBRUSH brush = CreateSolidBrush(RGB(8, 8, 8)); // matches the Dark shell colour
        if (brush)
        {
            FillRect(dc, &rc, brush);
            DeleteObject(brush);
        }
        return 1;
    }
    case WM_APP_EVENT:
    {
        std::unique_ptr<std::wstring> message(reinterpret_cast<std::wstring*>(lparam));
        if (message && App().webview)
            App().webview->PostWebMessageAsJson(message->c_str());
        return 0;
    }
    case WM_ACTIVATE:
        if (LOWORD(wparam) != WA_INACTIVE && App().controller)
            App().controller->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
        return 0;
    case WM_DESTROY:
        if (App().webview)
        {
            App().webview->Release();
            App().webview = nullptr;
        }
        if (App().controller)
        {
            App().controller->Close();
            App().controller->Release();
            App().controller = nullptr;
        }
        PostQuitMessage(0);
        return 0;
    default:
        break;
    }
    return DefWindowProcW(hwnd, msg, wparam, lparam);
}
} // namespace

int WINAPI wWinMain(HINSTANCE instance, HINSTANCE, PWSTR, int)
{
    SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
    CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED);

    WNDCLASSEXW wc{};
    wc.cbSize = sizeof(wc);
    wc.style = CS_HREDRAW | CS_VREDRAW;
    wc.lpfnWndProc = WindowProc;
    wc.hInstance = instance;
    wc.hCursor = LoadCursorW(nullptr, IDC_ARROW);
    wc.hIcon = reinterpret_cast<HICON>(LoadImageW(instance, MAKEINTRESOURCEW(IDI_APP_ICON), IMAGE_ICON,
                                                  GetSystemMetrics(SM_CXICON), GetSystemMetrics(SM_CYICON),
                                                  LR_DEFAULTCOLOR));
    wc.hIconSm = reinterpret_cast<HICON>(LoadImageW(instance, MAKEINTRESOURCEW(IDI_APP_ICON), IMAGE_ICON,
                                                    GetSystemMetrics(SM_CXSMICON), GetSystemMetrics(SM_CYSMICON),
                                                    LR_DEFAULTCOLOR));
    wc.hbrBackground = CreateSolidBrush(RGB(8, 8, 8));
    wc.lpszClassName = L"OrionUIWindow";
    if (!RegisterClassExW(&wc))
        return 1;

    RECT work{};
    SystemParametersInfoW(SPI_GETWORKAREA, 0, &work, 0);
    const int width = std::min(1040, static_cast<int>(work.right - work.left) - 60);
    const int height = std::min(760, static_cast<int>(work.bottom - work.top) - 60);
    const int x = work.left + ((work.right - work.left) - width) / 2;
    const int y = work.top + ((work.bottom - work.top) - height) / 2;

    // Frameless window: the web topbar is the title bar and the host paints no
    // non-client frame. WM_NCCALCSIZE / WM_NCHITTEST keep the resize border alive.
    HWND hwnd = CreateWindowExW(0, wc.lpszClassName, L"Orion", WS_POPUP | WS_THICKFRAME | WS_MINIMIZEBOX |
                                                                 WS_MAXIMIZEBOX | WS_SYSMENU | WS_CLIPCHILDREN,
                                x, y, width, height, nullptr, nullptr, instance, nullptr);
    if (!hwnd)
        return 1;
    App().hwnd = hwnd;

    BOOL dark = TRUE;
    DwmSetWindowAttribute(hwnd, 20 /*DWMWA_USE_IMMERSIVE_DARK_MODE*/, &dark, sizeof(dark));
    DWORD cornerPref = 1; // DWMWCP_DONOTROUND — the web shell is flush, keep the frame square
    DwmSetWindowAttribute(hwnd, 33 /*DWMWA_WINDOW_CORNER_PREFERENCE*/, &cornerPref, sizeof(cornerPref));
    DWORD borderColor = 0xFFFFFFFEu; // DWMWA_COLOR_NONE
    DwmSetWindowAttribute(hwnd, 34 /*DWMWA_BORDER_COLOR*/, &borderColor, sizeof(borderColor));
    SetWindowPos(hwnd, nullptr, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_FRAMECHANGED);
    ApplyWindowRegion(hwnd);

    ShowWindow(hwnd, SW_SHOW);
    UpdateWindow(hwnd);
    // Deploy the embedded module and pre-wire emu.ini for any installed
    // RobloxPlayerBeta.dll emulator before the UI starts polling.
    OrionModulePath();
    EmulatorTick();
    InitializeWebView();

    MSG msg{};
    while (GetMessageW(&msg, nullptr, 0, 0) > 0)
    {
        TranslateMessage(&msg);
        DispatchMessageW(&msg);
    }

    CoUninitialize();
    return 0;
}

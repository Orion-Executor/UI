#include "injector.hpp"

#include <TlHelp32.h>

#include <cctype>
#include <cstdint>
#include <cstring>
#include <fstream>
#include <string>
#include <vector>

namespace OrionUI
{
namespace
{
bool EqualsNoCase(const wchar_t* a, const wchar_t* b)
{
    return _wcsicmp(a, b) == 0;
}

uintptr_t GetRemoteModuleBase(DWORD pid, const wchar_t* moduleName)
{
    HANDLE snap = CreateToolhelp32Snapshot(TH32CS_SNAPMODULE | TH32CS_SNAPMODULE32, pid);
    if (snap == INVALID_HANDLE_VALUE)
        return 0;

    MODULEENTRY32W entry{};
    entry.dwSize = sizeof(entry);
    uintptr_t base = 0;
    if (Module32FirstW(snap, &entry))
    {
        do
        {
            if (EqualsNoCase(entry.szModule, moduleName))
            {
                base = reinterpret_cast<uintptr_t>(entry.modBaseAddr);
                break;
            }
        } while (Module32NextW(snap, &entry));
    }
    CloseHandle(snap);
    return base;
}

bool RvaToOffset(const std::vector<uint8_t>& data, uint32_t rva, uint32_t& outOffset)
{
    if (data.size() < 0x40)
        return false;
    const uint32_t peOffset = *reinterpret_cast<const uint32_t*>(data.data() + 0x3C);
    if (peOffset + 0x18 > data.size())
        return false;
    if (std::memcmp(data.data() + peOffset, "PE\0\0", 4) != 0)
        return false;

    const uint16_t sectionCount = *reinterpret_cast<const uint16_t*>(data.data() + peOffset + 6);
    const uint16_t optionalSize = *reinterpret_cast<const uint16_t*>(data.data() + peOffset + 20);
    const uint32_t sectionTable = peOffset + 24 + optionalSize;
    if (sectionTable + static_cast<uint32_t>(sectionCount) * 40 > data.size())
        return false;

    for (uint16_t i = 0; i < sectionCount; ++i)
    {
        const uint8_t* sec = data.data() + sectionTable + static_cast<uint32_t>(i) * 40;
        const uint32_t virtualSize = *reinterpret_cast<const uint32_t*>(sec + 8);
        const uint32_t virtualAddress = *reinterpret_cast<const uint32_t*>(sec + 12);
        const uint32_t rawSize = *reinterpret_cast<const uint32_t*>(sec + 16);
        const uint32_t rawPointer = *reinterpret_cast<const uint32_t*>(sec + 20);
        const uint32_t span = virtualSize ? virtualSize : rawSize;
        if (rva >= virtualAddress && rva < virtualAddress + span)
        {
            const uint32_t delta = rva - virtualAddress;
            if (delta >= rawSize)
                return false;
            outOffset = rawPointer + delta;
            return outOffset < data.size();
        }
    }
    return false;
}

bool FindExportRva(const std::wstring& dllPath, const char* exportName, uint32_t& outRva)
{
    std::ifstream in(dllPath, std::ios::binary);
    if (!in)
        return false;
    std::vector<uint8_t> data((std::istreambuf_iterator<char>(in)), std::istreambuf_iterator<char>());
    if (data.size() < 0x100 || data[0] != 'M' || data[1] != 'Z')
        return false;

    const uint32_t peOffset = *reinterpret_cast<const uint32_t*>(data.data() + 0x3C);
    if (peOffset + 0x18 > data.size())
        return false;
    const uint16_t magic = *reinterpret_cast<const uint16_t*>(data.data() + peOffset + 24);
    if (magic != 0x20B) // PE32+ (x64)
        return false;

    const uint32_t exportDirRva = *reinterpret_cast<const uint32_t*>(data.data() + peOffset + 24 + 112);
    const uint32_t exportDirSize = *reinterpret_cast<const uint32_t*>(data.data() + peOffset + 24 + 116);
    if (!exportDirRva || !exportDirSize)
        return false;

    uint32_t exportOffset = 0;
    if (!RvaToOffset(data, exportDirRva, exportOffset) || exportOffset + 40 > data.size())
        return false;

    const auto* dir = reinterpret_cast<const IMAGE_EXPORT_DIRECTORY*>(data.data() + exportOffset);
    uint32_t namesOffset = 0, ordinalsOffset = 0, functionsOffset = 0;
    if (!RvaToOffset(data, dir->AddressOfNames, namesOffset) ||
        !RvaToOffset(data, dir->AddressOfNameOrdinals, ordinalsOffset) ||
        !RvaToOffset(data, dir->AddressOfFunctions, functionsOffset))
        return false;

    for (DWORD i = 0; i < dir->NumberOfNames; ++i)
    {
        if (namesOffset + (i + 1) * sizeof(uint32_t) > data.size() ||
            ordinalsOffset + (i + 1) * sizeof(uint16_t) > data.size())
            break;
        const uint32_t nameRva = *reinterpret_cast<const uint32_t*>(data.data() + namesOffset + i * sizeof(uint32_t));
        uint32_t nameOffset = 0;
        if (!RvaToOffset(data, nameRva, nameOffset))
            continue;
        if (nameOffset >= data.size())
            continue;
        const char* name = reinterpret_cast<const char*>(data.data() + nameOffset);
        const size_t maxLen = data.size() - nameOffset;
        if (std::strncmp(name, exportName, maxLen) != 0)
            continue;

        const uint16_t ordinal = *reinterpret_cast<const uint16_t*>(data.data() + ordinalsOffset + i * sizeof(uint16_t));
        if (functionsOffset + (static_cast<uint32_t>(ordinal) + 1) * sizeof(uint32_t) > data.size())
            return false;
        outRva = *reinterpret_cast<const uint32_t*>(data.data() + functionsOffset + ordinal * sizeof(uint32_t));
        return outRva != 0;
    }
    return false;
}

bool RunRemoteThread(HANDLE process, uintptr_t startAddress, void* parameter, DWORD* outExitCode)
{
    HANDLE thread = CreateRemoteThread(process, nullptr, 0, reinterpret_cast<LPTHREAD_START_ROUTINE>(startAddress),
                                       parameter, 0, nullptr);
    if (!thread)
        return false;
    const DWORD wait = WaitForSingleObject(thread, 15000);
    DWORD exitCode = 0;
    if (wait == WAIT_OBJECT_0)
        GetExitCodeThread(thread, &exitCode);
    CloseHandle(thread);
    if (outExitCode)
        *outExitCode = exitCode;
    return wait == WAIT_OBJECT_0;
}
} // namespace

std::vector<DWORD> FindRobloxProcesses()
{
    std::vector<DWORD> pids;
    HANDLE snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
    if (snap == INVALID_HANDLE_VALUE)
        return pids;

    PROCESSENTRY32W entry{};
    entry.dwSize = sizeof(entry);
    if (Process32FirstW(snap, &entry))
    {
        do
        {
            if (EqualsNoCase(entry.szExeFile, L"RobloxPlayerBeta.exe") && entry.th32ProcessID != GetCurrentProcessId())
                pids.push_back(entry.th32ProcessID);
        } while (Process32NextW(snap, &entry));
    }
    CloseHandle(snap);
    return pids;
}

bool IsModuleLoaded(DWORD pid, const wchar_t* moduleName)
{
    return GetRemoteModuleBase(pid, moduleName) != 0;
}

InjectResult InjectModule(DWORD pid, const std::wstring& modulePath)
{
    InjectResult result;
    result.pid = pid;
    if (!pid)
    {
        result.message = L"No Roblox process selected";
        return result;
    }

    const DWORD access = PROCESS_CREATE_THREAD | PROCESS_QUERY_INFORMATION | PROCESS_VM_OPERATION | PROCESS_VM_WRITE |
                         PROCESS_VM_READ | SYNCHRONIZE;
    HANDLE process = OpenProcess(access, FALSE, pid);
    if (!process)
    {
        result.message = L"OpenProcess failed (" + std::to_wstring(GetLastError()) + L")";
        return result;
    }

    uintptr_t moduleBase = GetRemoteModuleBase(pid, L"Module.dll");
    if (!moduleBase)
    {
        const SIZE_T pathBytes = (modulePath.size() + 1) * sizeof(wchar_t);
        void* remotePath = VirtualAllocEx(process, nullptr, pathBytes, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE);
        if (!remotePath)
        {
            result.message = L"VirtualAllocEx failed (" + std::to_wstring(GetLastError()) + L")";
            CloseHandle(process);
            return result;
        }
        if (!WriteProcessMemory(process, remotePath, modulePath.c_str(), pathBytes, nullptr))
        {
            result.message = L"WriteProcessMemory failed (" + std::to_wstring(GetLastError()) + L")";
            VirtualFreeEx(process, remotePath, 0, MEM_RELEASE);
            CloseHandle(process);
            return result;
        }

        HMODULE kernel32 = GetModuleHandleW(L"kernel32.dll");
        FARPROC loadLibrary = kernel32 ? GetProcAddress(kernel32, "LoadLibraryW") : nullptr;
        DWORD exitCode = 0;
        const bool waited = loadLibrary && RunRemoteThread(process, reinterpret_cast<uintptr_t>(loadLibrary), remotePath,
                                                           &exitCode);
        VirtualFreeEx(process, remotePath, 0, MEM_RELEASE);
        if (!waited)
        {
            result.message = L"LoadLibraryW remote thread failed (" + std::to_wstring(GetLastError()) + L")";
            CloseHandle(process);
            return result;
        }

        // Give the loader a moment to finish module notifications before
        // enumerating modules and calling the start export.
        moduleBase = GetRemoteModuleBase(pid, L"Module.dll");
        if (!moduleBase)
        {
            result.message = L"LoadLibraryW did not load Module.dll (exit " + std::to_wstring(exitCode) + L")";
            CloseHandle(process);
            return result;
        }
    }

    uint32_t startRva = 0;
    if (FindExportRva(modulePath, "orion_emu_attach", startRva))
    {
        DWORD exitCode = 0;
        if (RunRemoteThread(process, moduleBase + startRva, nullptr, &exitCode))
        {
            result.ok = true;
            result.message = L"Injected Module.dll into pid " + std::to_wstring(pid);
        }
        else
        {
            result.message = L"Module.dll loaded but orion_emu_attach failed (" + std::to_wstring(GetLastError()) + L")";
        }
    }
    else
    {
        result.ok = true;
        result.message = L"Injected Module.dll into pid " + std::to_wstring(pid) + L" (no start export)";
    }

    CloseHandle(process);
    return result;
}
} // namespace OrionUI

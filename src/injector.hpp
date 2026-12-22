#pragma once

#include <Windows.h>

#include <string>
#include <vector>

namespace OrionUI
{
struct InjectResult
{
    bool ok = false;
    DWORD pid = 0;
    std::wstring message;
};

std::vector<DWORD> FindRobloxProcesses();
bool IsModuleLoaded(DWORD pid, const wchar_t* moduleName);
InjectResult InjectModule(DWORD pid, const std::wstring& modulePath);
} // namespace OrionUI

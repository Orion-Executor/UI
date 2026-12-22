#pragma once

// External memory offsets used by OrionUI to read the local player's
// username / UserId / PlaceId directly from RobloxPlayerBeta.exe without
// injecting Orion Module.dll.
//
// Source: OrionModule client offsets + vexor.wtf dump for
// version-c1f9d027352b4852 (0.751.0.7511602) - only the values needed for the
// external LocalPlayer finder are kept here.
#include <cstdint>

namespace OrionOffsets
{
inline constexpr const char* ClientVersion = "version-c1f9d027352b4852";

// FakeDataModel pointer RVA inside RobloxPlayerBeta.exe
inline constexpr uintptr_t FakeDataModelPointer = 0x940D350;
inline constexpr uintptr_t FakeDataModelToDataModel = 0x1F8;

namespace DataModel
{
inline constexpr uintptr_t PlaceId = 0x1A8;
} // namespace DataModel

namespace Instance
{
inline constexpr uintptr_t ClassDescriptor = 0x18;
inline constexpr uintptr_t ClassName = 0x8;
inline constexpr uintptr_t Parent = 0x60;
inline constexpr uintptr_t NameContainer = 0x68;
inline constexpr uintptr_t Name = 0x0;
inline constexpr uintptr_t ChildrenStart = 0x70;
inline constexpr uintptr_t ChildrenEnd = 0x8;
inline constexpr uintptr_t ChildrenStride = 0x10;
} // namespace Instance

namespace Player
{
inline constexpr uintptr_t LocalPlayer = 0x118;
inline constexpr uintptr_t UserId = 0xB8;
inline constexpr uintptr_t DisplayName = 0x120;
} // namespace Player
} // namespace OrionOffsets

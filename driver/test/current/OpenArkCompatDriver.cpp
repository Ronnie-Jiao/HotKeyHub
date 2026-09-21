// HotKeyHub local test driver.
//
// This is intentionally kept separate from the release HotKeyHubDrv contract.
// Windows does not expose global hotkey ownership through a documented
// user-mode API, so this test-only adapter reads the current Win32k session
// table.  The resolver is derived from the current win32kfull.sys image at
// runtime and fails closed when the expected code shape is not present.

#include <ntifs.h>
#include <ntimage.h>
#include <ntstrsafe.h>
#include <windef.h>

extern "C" NTSTATUS NTAPI ZwQuerySystemInformation(
    ULONG systemInformationClass,
    PVOID systemInformation,
    ULONG systemInformationLength,
    PULONG returnLength);

extern "C" UCHAR* NTAPI PsGetProcessImageFileName(PEPROCESS process);
extern "C" PVOID NTAPI RtlFindExportedRoutineByName(
    PVOID imageBase,
    PCHAR routineName);

namespace {

constexpr ULONG kArkDriverType = 41827;
constexpr ULONG kIoctlHotkey =
    CTL_CODE(kArkDriverType, 0x900, METHOD_BUFFERED, FILE_ANY_ACCESS);
constexpr ULONG kHotkeyEnumerate = 0;
constexpr ULONG kHotkeyRemove = 1;
constexpr ULONG kHotkeyDiagnostics = 2;
constexpr ULONG kPlaceholderId = 0x99887766;
constexpr ULONG kMaxVirtualKey = 0x80;
constexpr ULONG kMaxRecords = 1024;
constexpr ULONG kMaxResponseBytes = 4 * 1024 * 1024;
constexpr ULONG kWin32kSystemInformation = 0x0B;
constexpr ULONG kTableSlots = 0x80;

constexpr wchar_t kDeviceName[] = L"\\Device\\OpenArkDrv";
constexpr wchar_t kSymbolicLink[] = L"\\DosDevices\\OpenArkDrv";

#pragma pack(push, 1)
struct HotkeyItem {
    UCHAR name[64];
    ULONG wnd;
    USHORT modifiers1;
    USHORT modifiers2;
    ULONG vk;
    ULONG id;
    ULONG pid;
    ULONG tid;
    ULONGLONG hotkeyObject;
};

struct HotkeyInfo {
    ULONG count;
    HotkeyItem items[1];
};

struct DriverDiagnostics {
    ULONG size;
    ULONG layoutFailureStage;
    ULONG hotkeyTableOffset;
    ULONG reserved;
    ULONGLONG win32kfullBase;
    ULONGLONG win32kbaseBase;
    ULONGLONG sessionStateExport;
    ULONGLONG sessionStateFunction;
};
#pragma pack(pop)

struct ModuleInformation {
    HANDLE section;
    PVOID mappedBase;
    PVOID imageBase;
    ULONG imageSize;
    ULONG flags;
    USHORT loadOrderIndex;
    USHORT initOrderIndex;
    USHORT loadCount;
    USHORT offsetToFileName;
    UCHAR fullPathName[256];
};

struct ModuleInformationList {
    ULONG numberOfModules;
    ModuleInformation modules[1];
};

using GetSessionState = PVOID(NTAPI*)();

PVOID g_win32kBase = nullptr;
ULONG g_win32kSize = 0;
PVOID g_win32kSessionBase = nullptr;
ULONG g_win32kSessionSize = 0;
ULONG g_hotkeyTableOffset = 0;
PVOID g_sessionStateExport = nullptr;
GetSessionState g_getSessionState = nullptr;
volatile ULONG g_layoutFailureStage = 0;

enum LayoutFailureStage : ULONG {
    kLayoutOk = 0,
    kNoWin32kModule = 1,
    kNoEditionIsHotKey = 2,
    kNoIsHotKeyTarget = 3,
    kNoHotkeyTablePattern = 4,
    kNoWin32kSessionModule = 5,
    kNoSessionStateExport = 6,
    kInvalidSessionState = 7,
};

NTSTATUS LayoutFailureStatus(ULONG stage)
{
    // These statuses are intentionally distinct so the user-mode test build
    // can report which resolver stage failed without requiring a kernel
    // debugger.  This driver is not used by the release package.
    switch (stage) {
    case kNoWin32kModule:
        return STATUS_OBJECT_NAME_NOT_FOUND;
    case kNoEditionIsHotKey:
        return STATUS_PROCEDURE_NOT_FOUND;
    case kNoIsHotKeyTarget:
        return STATUS_ENTRYPOINT_NOT_FOUND;
    case kNoHotkeyTablePattern:
        return STATUS_INVALID_IMAGE_FORMAT;
    case kNoWin32kSessionModule:
        return STATUS_DLL_NOT_FOUND;
    case kNoSessionStateExport:
        return STATUS_PROCEDURE_NOT_FOUND;
    case kInvalidSessionState:
        return STATUS_INVALID_ADDRESS;
    default:
        return STATUS_UNSUCCESSFUL;
    }
}

BOOLEAN IsKernelPointer(PVOID value)
{
    return value != nullptr &&
        reinterpret_cast<ULONG_PTR>(value) >=
            reinterpret_cast<ULONG_PTR>(MmSystemRangeStart);
}

BOOLEAN ReadMemory(PVOID address, PVOID destination, SIZE_T size)
{
    if (!IsKernelPointer(address) || destination == nullptr || size == 0) {
        return FALSE;
    }

    __try {
        RtlCopyMemory(destination, address, size);
        return TRUE;
    }
    __except (EXCEPTION_EXECUTE_HANDLER) {
        return FALSE;
    }
}

template <typename T>
BOOLEAN ReadValue(PVOID address, T* value)
{
    return ReadMemory(address, value, sizeof(T));
}

PVOID ImageAddress(PVOID imageBase, ULONG imageSize, ULONG relativeAddress, ULONG length = 1)
{
    if (!IsKernelPointer(imageBase) ||
        relativeAddress > imageSize ||
        length > imageSize - relativeAddress) {
        return nullptr;
    }
    return static_cast<PUCHAR>(imageBase) + relativeAddress;
}

BOOLEAN ExportNameEquals(PVOID address, const char* expected)
{
    if (address == nullptr || expected == nullptr) {
        return FALSE;
    }

    for (ULONG i = 0; i < 128; ++i) {
        CHAR actual = 0;
        if (!ReadValue(static_cast<PUCHAR>(address) + i, &actual) ||
            actual != expected[i]) {
            return FALSE;
        }
        if (actual == '\0') {
            return TRUE;
        }
    }
    return FALSE;
}

PVOID ResolveImageExportByName(PVOID imageBase, ULONG imageSize, const char* name)
{
    IMAGE_DOS_HEADER dos = {};
    if (!ReadValue(imageBase, &dos) ||
        dos.e_magic != IMAGE_DOS_SIGNATURE ||
        dos.e_lfanew < 0 ||
        static_cast<ULONG>(dos.e_lfanew) >= imageSize) {
        return nullptr;
    }

    IMAGE_NT_HEADERS64 nt = {};
    auto* ntAddress = ImageAddress(
        imageBase,
        imageSize,
        static_cast<ULONG>(dos.e_lfanew),
        sizeof(nt));
    if (!ReadValue(ntAddress, &nt) ||
        nt.Signature != IMAGE_NT_SIGNATURE ||
        nt.OptionalHeader.Magic != IMAGE_NT_OPTIONAL_HDR64_MAGIC) {
        return nullptr;
    }

    const auto directory = nt.OptionalHeader.DataDirectory[IMAGE_DIRECTORY_ENTRY_EXPORT];
    if (directory.VirtualAddress == 0 || directory.Size < sizeof(IMAGE_EXPORT_DIRECTORY)) {
        return nullptr;
    }

    IMAGE_EXPORT_DIRECTORY exports = {};
    auto* exportsAddress = ImageAddress(
        imageBase,
        imageSize,
        directory.VirtualAddress,
        sizeof(exports));
    if (!ReadValue(exportsAddress, &exports) ||
        exports.NumberOfNames == 0 ||
        exports.NumberOfNames > 0x10000 ||
        exports.NumberOfFunctions == 0 ||
        exports.NumberOfFunctions > 0x10000) {
        return nullptr;
    }

    for (ULONG index = 0; index < exports.NumberOfNames; ++index) {
        ULONG nameRva = 0;
        auto* nameRvaAddress = ImageAddress(
            imageBase,
            imageSize,
            exports.AddressOfNames + index * sizeof(ULONG),
            sizeof(nameRva));
        if (!ReadValue(nameRvaAddress, &nameRva)) {
            return nullptr;
        }

        if (!ExportNameEquals(ImageAddress(imageBase, imageSize, nameRva), name)) {
            continue;
        }

        USHORT ordinal = 0;
        auto* ordinalAddress = ImageAddress(
            imageBase,
            imageSize,
            exports.AddressOfNameOrdinals + index * sizeof(USHORT),
            sizeof(ordinal));
        if (!ReadValue(ordinalAddress, &ordinal) || ordinal >= exports.NumberOfFunctions) {
            return nullptr;
        }

        ULONG functionRva = 0;
        auto* functionRvaAddress = ImageAddress(
            imageBase,
            imageSize,
            exports.AddressOfFunctions + ordinal * sizeof(ULONG),
            sizeof(functionRva));
        if (!ReadValue(functionRvaAddress, &functionRva) || functionRva == 0) {
            return nullptr;
        }

        // A forwarded export is a string inside the export directory, not a
        // callable function in this loaded image.
        if (functionRva >= directory.VirtualAddress &&
            functionRva < directory.VirtualAddress + directory.Size) {
            return nullptr;
        }
        return ImageAddress(imageBase, imageSize, functionRva);
    }

    return nullptr;
}

BOOLEAN AsciiContainsInsensitive(const UCHAR* haystack, const char* needle)
{
    if (haystack == nullptr || needle == nullptr || *needle == '\0') {
        return FALSE;
    }

    for (const UCHAR* start = haystack; *start != '\0'; ++start) {
        const UCHAR* left = start;
        const char* right = needle;
        while (*left != '\0' && *right != '\0') {
            UCHAR leftValue = *left;
            if (leftValue >= 'A' && leftValue <= 'Z') {
                leftValue = static_cast<UCHAR>(leftValue + ('a' - 'A'));
            }
            char rightValue = *right;
            if (rightValue >= 'A' && rightValue <= 'Z') {
                rightValue = static_cast<char>(rightValue + ('a' - 'A'));
            }
            if (leftValue != static_cast<UCHAR>(rightValue)) {
                break;
            }
            ++left;
            ++right;
        }
        if (*right == '\0') {
            return TRUE;
        }
    }
    return FALSE;
}

PVOID FindSystemModule(const char* moduleName, PULONG imageSize)
{
    ULONG required = 0;
    NTSTATUS status = ZwQuerySystemInformation(
        kWin32kSystemInformation,
        nullptr,
        0,
        &required);
    if (required == 0 ||
        (status != STATUS_INFO_LENGTH_MISMATCH && !NT_SUCCESS(status))) {
        return nullptr;
    }

    auto* modules = static_cast<ModuleInformationList*>(ExAllocatePool2(
        POOL_FLAG_NON_PAGED,
        required,
        'hkhM'));
    if (modules == nullptr) {
        return nullptr;
    }

    status = ZwQuerySystemInformation(
        kWin32kSystemInformation,
        modules,
        required,
        &required);

    PVOID result = nullptr;
    if (NT_SUCCESS(status)) {
        for (ULONG i = 0; i < modules->numberOfModules; ++i) {
            const auto& module = modules->modules[i];
            if (AsciiContainsInsensitive(module.fullPathName, moduleName)) {
                result = module.imageBase;
                if (imageSize != nullptr) {
                    *imageSize = module.imageSize;
                }
                break;
            }
        }
    }

    ExFreePoolWithTag(modules, 'hkhM');
    return result;
}

BOOLEAN IsInsideModule(PVOID address, ULONG length = 1)
{
    const auto begin = reinterpret_cast<ULONG_PTR>(g_win32kBase);
    const auto end = begin + g_win32kSize;
    const auto candidate = reinterpret_cast<ULONG_PTR>(address);
    return candidate >= begin && candidate <= end &&
        length <= end - candidate;
}

PVOID ResolveRelativeCall(PUCHAR instruction)
{
    LONG displacement = 0;
    if (!ReadMemory(instruction + 1, &displacement, sizeof(displacement))) {
        return nullptr;
    }
    auto* target = instruction + 5 + displacement;
    return IsInsideModule(target) ? target : nullptr;
}

BOOLEAN ResolveWin32kHotkeyLayout()
{
    g_layoutFailureStage = kLayoutOk;
    g_win32kBase = nullptr;
    g_win32kSize = 0;
    g_win32kSessionBase = nullptr;
    g_win32kSessionSize = 0;
    g_hotkeyTableOffset = 0;
    g_sessionStateExport = nullptr;
    g_getSessionState = nullptr;
    g_win32kBase = FindSystemModule("win32kfull.sys", &g_win32kSize);
    if (!IsKernelPointer(g_win32kBase) || g_win32kSize == 0) {
        g_layoutFailureStage = kNoWin32kModule;
        return FALSE;
    }

    auto editionIsHotKey = reinterpret_cast<PUCHAR>(
        RtlFindExportedRoutineByName(g_win32kBase, "EditionIsHotKey"));
    if (!IsInsideModule(editionIsHotKey, 8)) {
        g_layoutFailureStage = kNoEditionIsHotKey;
        return FALSE;
    }

    PUCHAR isHotKey = nullptr;
    for (ULONG i = 0; i < 64; ++i) {
        UCHAR opcode = 0;
        if (!ReadMemory(editionIsHotKey + i, &opcode, sizeof(opcode))) {
            g_layoutFailureStage = kNoIsHotKeyTarget;
            return FALSE;
        }
        if (opcode == 0xE8) {
            isHotKey = static_cast<PUCHAR>(
                ResolveRelativeCall(editionIsHotKey + i));
            break;
        }
        if (opcode == 0xC3) {
            break;
        }
    }
    if (!IsInsideModule(isHotKey, 8)) {
        g_layoutFailureStage = kNoIsHotKeyTarget;
        return FALSE;
    }

    // Current Win32k uses the session-state array selected by the function
    // returned from the first RIP-relative import call in IsHotKey:
    //     mov rdi, [rax + r8 * 8 + tableOffset]
    // The offset is intentionally discovered from the image instead of being
    // tied to one Windows build.
    for (ULONG i = 0; i + 8 < 0x180; ++i) {
        UCHAR bytes[8] = {};
        if (!ReadMemory(isHotKey + i, bytes, sizeof(bytes))) {
            g_layoutFailureStage = kNoHotkeyTablePattern;
            return FALSE;
        }

        const bool isRex = (bytes[0] & 0xF0) == 0x40;
        const bool hasW = (bytes[0] & 0x08) != 0;
        const bool hasIndexExtension = (bytes[0] & 0x02) != 0;
        const bool isLoad = bytes[1] == 0x8B;
        const bool usesScaledRax =
            (bytes[2] & 0xC7) == 0x84 && bytes[3] == 0xC0;
        if (!isRex || !hasW || !hasIndexExtension || !isLoad ||
            !usesScaledRax) {
            continue;
        }

        LONG offset = 0;
        RtlCopyMemory(&offset, bytes + 4, sizeof(offset));
        if (offset <= 0 || offset > 0x10000) {
            g_layoutFailureStage = kNoHotkeyTablePattern;
            return FALSE;
        }
        g_hotkeyTableOffset = static_cast<ULONG>(offset);
        break;
    }
    if (g_hotkeyTableOffset == 0) {
        g_layoutFailureStage = kNoHotkeyTablePattern;
        return FALSE;
    }

    // The function called immediately before the table load is the exported
    // win32kbase routine W32GetUserSessionState.  On current Windows builds
    // its win32kfull import slot may live in a session mapping that is not
    // readable through a third-party driver's system-module view, so resolve
    // the documented-in-image export from win32kbase directly instead.
    // On Windows 11 26200 this export lives in win32k.sys.  It is easy to
    // confuse it with the similarly named win32kbase.sys, which does not
    // export W32GetUserSessionState on this build.
    g_win32kSessionBase = FindSystemModule("win32k.sys", &g_win32kSessionSize);
    if (!IsKernelPointer(g_win32kSessionBase) || g_win32kSessionSize == 0) {
        g_layoutFailureStage = kNoWin32kSessionModule;
        return FALSE;
    }

    g_sessionStateExport = RtlFindExportedRoutineByName(
            g_win32kSessionBase,
            "W32GetUserSessionState");
    if (!IsKernelPointer(g_sessionStateExport)) {
        g_sessionStateExport = ResolveImageExportByName(
            g_win32kSessionBase,
            g_win32kSessionSize,
            "W32GetUserSessionState");
    }
    if (!IsKernelPointer(g_sessionStateExport)) {
        g_layoutFailureStage = kNoSessionStateExport;
        return FALSE;
    }
    g_getSessionState = reinterpret_cast<GetSessionState>(g_sessionStateExport);

    if (g_getSessionState == nullptr) {
        g_layoutFailureStage = kNoSessionStateExport;
    }
    return g_getSessionState != nullptr;
}

PVOID CurrentHotkeyTable()
{
    if (g_getSessionState == nullptr || g_hotkeyTableOffset == 0) {
        return nullptr;
    }

    PVOID sessionState = nullptr;
    __try {
        sessionState = g_getSessionState();
    }
    __except (EXCEPTION_EXECUTE_HANDLER) {
        return nullptr;
    }
    if (!IsKernelPointer(sessionState)) {
        return nullptr;
    }

    return static_cast<PUCHAR>(sessionState) + g_hotkeyTableOffset;
}

VOID CopyProcessName(PEPROCESS process, UCHAR destination[64])
{
    RtlZeroMemory(destination, 64);
    if (process == nullptr) {
        return;
    }

    UCHAR* name = PsGetProcessImageFileName(process);
    if (name == nullptr) {
        return;
    }
    for (ULONG i = 0; i < 63 && name[i] != '\0'; ++i) {
        destination[i] = name[i];
    }
}

BOOLEAN ReadHotkeyItem(PVOID node, HotkeyItem* item, PVOID* next)
{
    if (!IsKernelPointer(node) || item == nullptr || next == nullptr) {
        return FALSE;
    }

    PVOID threadInfo = nullptr;
    PVOID windowInfo = nullptr;
    if (!ReadValue(node, &threadInfo) ||
        !ReadValue(static_cast<PUCHAR>(node) + 0x10, &windowInfo) ||
        !ReadValue(static_cast<PUCHAR>(node) + 0x20, &item->modifiers1) ||
        !ReadValue(static_cast<PUCHAR>(node) + 0x22, &item->modifiers2) ||
        !ReadValue(static_cast<PUCHAR>(node) + 0x24, &item->vk) ||
        !ReadValue(static_cast<PUCHAR>(node) + 0x28, &item->id) ||
        !ReadValue(static_cast<PUCHAR>(node) + 0x30, next)) {
        return FALSE;
    }

    RtlZeroMemory(item->name, sizeof(item->name));
    item->wnd = 0;
    item->pid = 0;
    item->tid = 0;
    item->hotkeyObject = reinterpret_cast<ULONGLONG>(node);

    ULONG windowHandle = 0;
    if (IsKernelPointer(windowInfo) &&
        ReadValue(windowInfo, &windowHandle)) {
        item->wnd = windowHandle;
    }

    PETHREAD thread = nullptr;
    if (IsKernelPointer(threadInfo) && ReadValue(threadInfo, &thread) &&
        IsKernelPointer(thread)) {
        PEPROCESS process = IoThreadToProcess(thread);
        if (process != nullptr) {
            item->pid = HandleToULong(PsGetProcessId(process));
            item->tid = HandleToULong(PsGetThreadId(thread));
            CopyProcessName(process, item->name);
        }
    }

    return TRUE;
}

ULONG CollectHotkeys(HotkeyItem* items, PBOOLEAN tableValid)
{
    if (tableValid != nullptr) {
        *tableValid = FALSE;
    }
    if (items == nullptr) {
        return 0;
    }

    PVOID table = CurrentHotkeyTable();
    if (!IsKernelPointer(table)) {
        g_layoutFailureStage = kInvalidSessionState;
        return 0;
    }
    if (tableValid != nullptr) {
        *tableValid = TRUE;
    }

    ULONG count = 0;
    for (ULONG slot = 0; slot < kTableSlots && count < kMaxRecords; ++slot) {
        PVOID node = nullptr;
        if (!ReadValue(static_cast<PUCHAR>(table) + slot * sizeof(PVOID), &node)) {
            continue;
        }

        for (ULONG depth = 0;
             IsKernelPointer(node) && depth < kMaxRecords && count < kMaxRecords;
             ++depth) {
            HotkeyItem item = {};
            PVOID next = nullptr;
            if (!ReadHotkeyItem(node, &item, &next)) {
                break;
            }

            if (item.id < kPlaceholderId ||
                item.id > kPlaceholderId + kMaxVirtualKey) {
                items[count++] = item;
            }
            node = next;
        }
    }
    return count;
}

NTSTATUS EnumerateHotkeys(PIRP irp, PIO_STACK_LOCATION stack)
{
    auto* items = static_cast<HotkeyItem*>(ExAllocatePool2(
        POOL_FLAG_NON_PAGED,
        sizeof(HotkeyItem) * kMaxRecords,
        'hkhH'));
    if (items == nullptr) {
        return STATUS_INSUFFICIENT_RESOURCES;
    }

    RtlZeroMemory(items, sizeof(HotkeyItem) * kMaxRecords);
    BOOLEAN tableValid = FALSE;
    const ULONG count = CollectHotkeys(items, &tableValid);
    const ULONG responseSize = sizeof(ULONG) +
        (count == 0 ? 0 : (count - 1) * sizeof(HotkeyItem) + sizeof(HotkeyItem));
    auto* output = static_cast<UCHAR*>(irp->AssociatedIrp.SystemBuffer);
    const ULONG outputLength = stack->Parameters.DeviceIoControl.OutputBufferLength;
    irp->IoStatus.Information = responseSize;

    if (responseSize > kMaxResponseBytes) {
        ExFreePoolWithTag(items, 'hkhH');
        return STATUS_INVALID_BUFFER_SIZE;
    }
    if (!tableValid) {
        ExFreePoolWithTag(items, 'hkhH');
        return STATUS_UNSUCCESSFUL;
    }
    if (output == nullptr || outputLength < responseSize) {
        ExFreePoolWithTag(items, 'hkhH');
        return STATUS_BUFFER_OVERFLOW;
    }

    RtlZeroMemory(output, responseSize);
    auto* info = reinterpret_cast<HotkeyInfo*>(output);
    info->count = count;
    if (count != 0) {
        RtlCopyMemory(info->items, items, count * sizeof(HotkeyItem));
    }

    ExFreePoolWithTag(items, 'hkhH');
    return STATUS_SUCCESS;
}

NTSTATUS QueryDiagnostics(PIRP irp, PIO_STACK_LOCATION stack)
{
    if (g_getSessionState == nullptr) {
        ResolveWin32kHotkeyLayout();
    }

    const ULONG responseSize = sizeof(DriverDiagnostics);
    auto* output = static_cast<UCHAR*>(irp->AssociatedIrp.SystemBuffer);
    const ULONG outputLength = stack->Parameters.DeviceIoControl.OutputBufferLength;
    irp->IoStatus.Information = responseSize;
    if (output == nullptr || outputLength < responseSize) {
        return STATUS_BUFFER_TOO_SMALL;
    }

    DriverDiagnostics diagnostics = {};
    diagnostics.size = responseSize;
    diagnostics.layoutFailureStage = g_layoutFailureStage;
    diagnostics.hotkeyTableOffset = g_hotkeyTableOffset;
    diagnostics.win32kfullBase = reinterpret_cast<ULONGLONG>(g_win32kBase);
    diagnostics.win32kbaseBase = reinterpret_cast<ULONGLONG>(g_win32kSessionBase);
    diagnostics.sessionStateExport = reinterpret_cast<ULONGLONG>(g_sessionStateExport);
    diagnostics.sessionStateFunction = reinterpret_cast<ULONGLONG>(g_getSessionState);
    RtlCopyMemory(output, &diagnostics, responseSize);
    return STATUS_SUCCESS;
}

NTSTATUS DispatchCreateClose(PDEVICE_OBJECT, PIRP irp)
{
    irp->IoStatus.Status = STATUS_SUCCESS;
    irp->IoStatus.Information = 0;
    IoCompleteRequest(irp, IO_NO_INCREMENT);
    return STATUS_SUCCESS;
}

NTSTATUS DispatchDeviceControl(PDEVICE_OBJECT, PIRP irp)
{
    auto* stack = IoGetCurrentIrpStackLocation(irp);
    const ULONG code = stack->Parameters.DeviceIoControl.IoControlCode;
    NTSTATUS status = STATUS_INVALID_DEVICE_REQUEST;

    if (code == kIoctlHotkey &&
        stack->Parameters.DeviceIoControl.InputBufferLength >= sizeof(ULONG)) {
        const auto* input = static_cast<const ULONG*>(
            irp->AssociatedIrp.SystemBuffer);
        if (input != nullptr) {
            switch (*input) {
            case kHotkeyEnumerate:
                if (g_getSessionState == nullptr && !ResolveWin32kHotkeyLayout()) {
                    status = LayoutFailureStatus(g_layoutFailureStage);
                } else {
                    status = EnumerateHotkeys(irp, stack);
                }
                break;
            case kHotkeyRemove:
                status = STATUS_NOT_SUPPORTED;
                break;
            case kHotkeyDiagnostics:
                status = QueryDiagnostics(irp, stack);
                break;
            default:
                status = STATUS_INVALID_PARAMETER;
                break;
            }
        }
    }

    irp->IoStatus.Status = status;
    IoCompleteRequest(irp, IO_NO_INCREMENT);
    return status;
}

VOID DriverUnload(PDRIVER_OBJECT driverObject)
{
    UNICODE_STRING symbolicLink;
    RtlInitUnicodeString(&symbolicLink, kSymbolicLink);
    IoDeleteSymbolicLink(&symbolicLink);
    if (driverObject->DeviceObject != nullptr) {
        IoDeleteDevice(driverObject->DeviceObject);
    }
}

} // namespace

extern "C" NTSTATUS DriverEntry(
    PDRIVER_OBJECT driverObject,
    PUNICODE_STRING)
{
    UNICODE_STRING deviceName;
    UNICODE_STRING symbolicLink;
    PDEVICE_OBJECT deviceObject = nullptr;

    RtlInitUnicodeString(&deviceName, kDeviceName);
    RtlInitUnicodeString(&symbolicLink, kSymbolicLink);

    NTSTATUS status = IoCreateDevice(
        driverObject,
        0,
        &deviceName,
        FILE_DEVICE_UNKNOWN,
        FILE_DEVICE_SECURE_OPEN,
        FALSE,
        &deviceObject);
    if (!NT_SUCCESS(status)) {
        return status;
    }

    status = IoCreateSymbolicLink(&symbolicLink, &deviceName);
    if (!NT_SUCCESS(status)) {
        IoDeleteDevice(deviceObject);
        return status;
    }

    driverObject->DriverUnload = DriverUnload;
    driverObject->MajorFunction[IRP_MJ_CREATE] = DispatchCreateClose;
    driverObject->MajorFunction[IRP_MJ_CLOSE] = DispatchCreateClose;
    driverObject->MajorFunction[IRP_MJ_DEVICE_CONTROL] = DispatchDeviceControl;
    return STATUS_SUCCESS;
}

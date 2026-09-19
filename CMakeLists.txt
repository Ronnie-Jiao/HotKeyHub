cmake_minimum_required(VERSION 3.24)

project(HotKeyHub
    VERSION 0.1.0
    DESCRIPTION "Lightweight Windows hotkey inspector and manager"
    LANGUAGES CXX
)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

find_package(Qt6 6.5 REQUIRED COMPONENTS Widgets)

qt_standard_project_setup()

qt_add_executable(HotKeyHub WIN32
    src/main.cpp
    src/core/HotkeyItem.h
    src/core/HotkeyService.h
    src/ui/MainWindow.h
    src/ui/MainWindow.cpp
    src/platform/windows/DriverProtocol.h
    src/platform/windows/HotkeyFormatter.h
    src/platform/windows/HotkeyFormatter.cpp
    src/platform/windows/WindowsHotkeyService.h
    src/platform/windows/WindowsHotkeyService.cpp
)

target_include_directories(HotKeyHub PRIVATE src)
target_link_libraries(HotKeyHub PRIVATE Qt6::Widgets)

if(WIN32)
    target_link_libraries(HotKeyHub PRIVATE user32 shell32)
    target_compile_definitions(HotKeyHub PRIVATE UNICODE _UNICODE NOMINMAX)
endif()

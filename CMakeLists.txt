cmake_minimum_required(VERSION 3.24)

project(HotKeyHub
    VERSION 0.1.1
    DESCRIPTION "Lightweight Windows hotkey inspector and manager"
    LANGUAGES CXX
)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

find_package(Qt6 6.5 REQUIRED COMPONENTS Widgets Quick WebChannelQuick WebEngineQuick Network)

qt_standard_project_setup()
set(CMAKE_AUTORCC ON)

qt_add_executable(HotKeyHub WIN32
    src/main.cpp
    src/core/HotkeyItem.h
    src/core/HotkeyService.h
    src/ui/MainWindow.h
    src/ui/MainWindow.cpp
    src/ui/HotkeyBridge.h
    src/ui/HotkeyBridge.cpp
    src/ui/UpdateChecker.h
    src/ui/UpdateChecker.cpp
    src/ui/client_host.qrc
    src/platform/windows/DriverProtocol.h
    src/platform/windows/OpenArkProtocol.h
    src/platform/windows/HotkeyFormatter.h
    src/platform/windows/HotkeyFormatter.cpp
    src/platform/windows/WindowsHotkeyService.h
    src/platform/windows/WindowsHotkeyService.cpp
    src/platform/windows/ProcessResolver.h
    src/platform/windows/ProcessResolver.cpp
)

target_include_directories(HotKeyHub PRIVATE src)
target_compile_definitions(HotKeyHub PRIVATE HOTKEYHUB_VERSION="${PROJECT_VERSION}")
target_link_libraries(HotKeyHub PRIVATE
    Qt6::Widgets
    Qt6::Quick
    Qt6::WebChannelQuick
    Qt6::WebEngineQuick
    Qt6::Network
)

if(WIN32)
    configure_file(
        "${CMAKE_CURRENT_SOURCE_DIR}/src/app_version.rc.in"
        "${CMAKE_CURRENT_BINARY_DIR}/app_version.rc"
        @ONLY
    )
    target_sources(HotKeyHub PRIVATE
        src/app_icon.rc
        "${CMAKE_CURRENT_BINARY_DIR}/app_version.rc"
    )
endif()

add_custom_command(TARGET HotKeyHub POST_BUILD
    COMMAND ${CMAKE_COMMAND} -E make_directory
        "$<TARGET_FILE_DIR:HotKeyHub>/client"
    COMMAND ${CMAKE_COMMAND} -E copy_directory
        "${CMAKE_SOURCE_DIR}/prototype/client"
        "$<TARGET_FILE_DIR:HotKeyHub>/client"
    COMMENT "Copying the HotKeyHub client interface next to the executable"
)

if(WIN32)
    target_link_libraries(HotKeyHub PRIVATE user32 shell32 dwmapi)
    target_compile_definitions(HotKeyHub PRIVATE UNICODE _UNICODE NOMINMAX)
endif()

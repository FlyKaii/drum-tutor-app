/* DrumTutor.exe - starts the bundled Python (no console window) running app\launcher.py.
   Any command-line arguments (--stop, --lan) are passed through. */
#ifndef UNICODE
#define UNICODE
#endif
#define _UNICODE
#include <windows.h>
#include <shlwapi.h>
#include <stdio.h>

int WINAPI wWinMain(HINSTANCE hInst, HINSTANCE hPrev, LPWSTR args, int show) {
    wchar_t dir[MAX_PATH], py[MAX_PATH], script[MAX_PATH], cmd[4096];
    GetModuleFileNameW(NULL, dir, MAX_PATH);
    PathRemoveFileSpecW(dir);
    swprintf(py, MAX_PATH, L"%ls\\python\\pythonw.exe", dir);
    swprintf(script, MAX_PATH, L"%ls\\app\\launcher.py", dir);
    if (GetFileAttributesW(py) == INVALID_FILE_ATTRIBUTES) {
        MessageBoxW(NULL, L"The bundled Python runtime is missing. Please reinstall DrumTutor.", L"DrumTutor", MB_ICONERROR);
        return 1;
    }
    swprintf(cmd, 4096, L"\"%ls\" \"%ls\" %ls", py, script, args ? args : L"");
    STARTUPINFOW si = { sizeof(si) };
    PROCESS_INFORMATION pi;
    if (!CreateProcessW(py, cmd, NULL, NULL, FALSE, CREATE_NO_WINDOW, NULL, dir, &si, &pi)) {
        MessageBoxW(NULL, L"Could not start DrumTutor.", L"DrumTutor", MB_ICONERROR);
        return 1;
    }
    CloseHandle(pi.hThread);
    CloseHandle(pi.hProcess);
    return 0;
}

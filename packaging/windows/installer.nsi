; DrumTutor Windows installer (NSIS 3). Built by build.py:  makensis -DVERSION=x -DSTAGE=dir -DOUTFILE=file installer.nsi
Unicode true
!ifndef NO_AMD64_STUB
Target amd64-unicode  ; the app is 64-bit only (official NSIS builds may lack this stub -> 32-bit setup, same result)
!endif
SetCompressor /SOLID lzma
SetCompressorDictSize 64

!include "MUI2.nsh"
!include "FileFunc.nsh"

Name "DrumTutor"
OutFile "${OUTFILE}"
InstallDir "$LOCALAPPDATA\Programs\DrumTutor"
InstallDirRegKey HKCU "Software\DrumTutor" "InstallDir"
RequestExecutionLevel user
BrandingText "DrumTutor ${VERSION}"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "DrumTutor"
VIAddVersionKey "FileDescription" "DrumTutor installer"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "DrumTutor"

!define MUI_ICON "drumtutor.ico"
!define MUI_UNICON "drumtutor.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "DrumTutor ${VERSION}"
!define MUI_WELCOMEPAGE_TEXT "Turn songs into interactive drum lessons: AI drum isolation, transcription, song parts, a 3D drummer, looping and slow-down.$\r$\n$\r$\nNo administrator rights needed. Click Next to continue."
!define MUI_FINISHPAGE_RUN "$INSTDIR\DrumTutor.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Start DrumTutor now"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_COMPONENTS
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_COMPONENTS
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Section "DrumTutor (required)" SecMain
  SectionIn RO
  ; stop a running copy so files can be replaced
  IfFileExists "$INSTDIR\DrumTutor.exe" 0 +3
    ExecWait '"$INSTDIR\python\pythonw.exe" "$INSTDIR\app\launcher.py" --stop'
    Sleep 1000
  RMDir /r "$INSTDIR\app"
  RMDir /r "$INSTDIR\python"
  SetOutPath "$INSTDIR"
  File /r "${STAGE}\*.*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"

  CreateDirectory "$SMPROGRAMS\DrumTutor"
  CreateShortcut "$SMPROGRAMS\DrumTutor\DrumTutor.lnk" "$INSTDIR\DrumTutor.exe" "" "$INSTDIR\DrumTutor.exe" 0
  CreateShortcut "$SMPROGRAMS\DrumTutor\DrumTutor (allow phone on Wi-Fi).lnk" "$INSTDIR\DrumTutor.exe" "--lan" "$INSTDIR\DrumTutor.exe" 0
  CreateShortcut "$SMPROGRAMS\DrumTutor\Stop DrumTutor.lnk" "$INSTDIR\DrumTutor.exe" "--stop" "$INSTDIR\DrumTutor.exe" 0
  CreateShortcut "$SMPROGRAMS\DrumTutor\Uninstall DrumTutor.lnk" "$INSTDIR\Uninstall.exe"

  WriteRegStr HKCU "Software\DrumTutor" "InstallDir" "$INSTDIR"
  !define UNINST "Software\Microsoft\Windows\CurrentVersion\Uninstall\DrumTutor"
  WriteRegStr HKCU "${UNINST}" "DisplayName" "DrumTutor"
  WriteRegStr HKCU "${UNINST}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNINST}" "Publisher" "DrumTutor"
  WriteRegStr HKCU "${UNINST}" "DisplayIcon" "$INSTDIR\DrumTutor.exe"
  WriteRegStr HKCU "${UNINST}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "${UNINST}" "InstallLocation" "$INSTDIR"
  WriteRegDWORD HKCU "${UNINST}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINST}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  WriteRegDWORD HKCU "${UNINST}" "EstimatedSize" "$0"
SectionEnd

Section "Desktop shortcut" SecDesktop
  CreateShortcut "$DESKTOP\DrumTutor.lnk" "$INSTDIR\DrumTutor.exe" "" "$INSTDIR\DrumTutor.exe" 0
SectionEnd

LangString DESC_Main ${LANG_ENGLISH} "The DrumTutor app, its own Python runtime, ffmpeg and the AI drum-separation models."
LangString DESC_Desktop ${LANG_ENGLISH} "Put a DrumTutor icon on the desktop."
!insertmacro MUI_FUNCTION_DESCRIPTION_BEGIN
  !insertmacro MUI_DESCRIPTION_TEXT ${SecMain} $(DESC_Main)
  !insertmacro MUI_DESCRIPTION_TEXT ${SecDesktop} $(DESC_Desktop)
!insertmacro MUI_FUNCTION_DESCRIPTION_END

Section "un.DrumTutor" UnMain
  SectionIn RO
  ExecWait '"$INSTDIR\python\pythonw.exe" "$INSTDIR\app\launcher.py" --stop'
  Sleep 800
  Delete "$DESKTOP\DrumTutor.lnk"
  RMDir /r "$SMPROGRAMS\DrumTutor"
  RMDir /r "$INSTDIR\app"
  RMDir /r "$INSTDIR\python"
  Delete "$INSTDIR\DrumTutor.exe"
  Delete "$INSTDIR\drumtutor.ico"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\DrumTutor"
  DeleteRegKey HKCU "Software\DrumTutor"
SectionEnd

Section /o "un.Also delete my analyzed songs and edits" UnData
  RMDir /r "$LOCALAPPDATA\DrumTutor"
SectionEnd

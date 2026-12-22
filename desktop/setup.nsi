Unicode true
RequestExecutionLevel user
Name "Mindweave"
OutFile "${OUTPUT}"
InstallDir "$LOCALAPPDATA\Programs\Mindweave"
SetCompressor zlib
ShowInstDetails nevershow
BrandingText "Mindweave"
!define APP_MUTEX "Local\Mindweave-Studio-Desktop"
!include "MUI2.nsh"
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_FUNCTION LaunchApp
!define MUI_FINISHPAGE_RUN_TEXT "Open Mindweave"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_COMPONENTS
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Function LaunchApp
  Exec '"$INSTDIR\engine\runtime\python\pythonw.exe" "$INSTDIR\launch.pyw"'
FunctionEnd

!macro WaitForWorkspace
  StrCpy $1 0
  wait_workspace:
    System::Call 'kernel32::OpenMutexW(i 0x00100000, i 0, w "${APP_MUTEX}") p.r0'
    StrCmp $0 0 workspace_stopped
    System::Call 'kernel32::CloseHandle(p r0)'
    IntOp $1 $1 + 1
    IntCmp $1 120 workspace_timeout 0 workspace_timeout
    Sleep 500
    Goto wait_workspace
  workspace_timeout:
    MessageBox MB_OK|MB_ICONEXCLAMATION "Mindweave is still running. Close the workspace and try again."
    Abort
  workspace_stopped:
!macroend

Section "Mindweave (required)"
  SectionIn RO
  IfFileExists "$INSTDIR\launch.pyw" 0 install
  ExecWait '"$INSTDIR\engine\runtime\python\pythonw.exe" "$INSTDIR\launch.pyw" --quit'
  !insertmacro WaitForWorkspace
  install:
  SetOutPath "$INSTDIR"
  File /r "${PAYLOAD}\*"
  CreateDirectory "$SMPROGRAMS\Mindweave"
  CreateShortcut "$SMPROGRAMS\Mindweave\Mindweave.lnk" "$INSTDIR\engine\runtime\python\pythonw.exe" '"$INSTDIR\launch.pyw"' "$INSTDIR\app.ico"
  CreateShortcut "$SMPROGRAMS\Mindweave\Quit Mindweave.lnk" "$INSTDIR\engine\runtime\python\pythonw.exe" '"$INSTDIR\launch.pyw" --quit' "$INSTDIR\app.ico"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Mindweave" "DisplayName" "Mindweave"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Mindweave" "DisplayVersion" "0.4.0"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Mindweave" "DisplayIcon" "$INSTDIR\app.ico"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Mindweave" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd

Section "Create Mindweave desktop shortcut"
  CreateShortcut "$DESKTOP\Mindweave.lnk" "$INSTDIR\engine\runtime\python\pythonw.exe" '"$INSTDIR\launch.pyw"' "$INSTDIR\app.ico"
SectionEnd

Section "Uninstall"
  ExecWait '"$INSTDIR\engine\runtime\python\pythonw.exe" "$INSTDIR\launch.pyw" --quit'
  !insertmacro WaitForWorkspace
  Delete "$DESKTOP\Mindweave.lnk"
  Delete "$SMPROGRAMS\Mindweave\Mindweave.lnk"
  Delete "$SMPROGRAMS\Mindweave\Quit Mindweave.lnk"
  RMDir "$SMPROGRAMS\Mindweave"
  !include "${FILELIST}"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Mindweave"
SectionEnd

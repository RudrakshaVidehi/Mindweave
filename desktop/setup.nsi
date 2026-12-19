Unicode true
RequestExecutionLevel user
Name "Mindweave"
OutFile "${OUTPUT}"
InstallDir "$LOCALAPPDATA\Programs\Mindweave"
SetCompressor zlib
ShowInstDetails nevershow
BrandingText "Mindweave"
!include "MUI2.nsh"
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_FUNCTION LaunchApp
!define MUI_FINISHPAGE_RUN_TEXT "Open Mindweave"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Function LaunchApp
  Exec '"$INSTDIR\engine\runtime\python\pythonw.exe" "$INSTDIR\launch.pyw"'
FunctionEnd

Section "Mindweave"
  IfFileExists "$INSTDIR\launch.pyw" 0 install
  ExecWait '"$INSTDIR\engine\runtime\python\pythonw.exe" "$INSTDIR\launch.pyw" --quit'
  Sleep 1500
  install:
  SetOutPath "$INSTDIR"
  File /r "${PAYLOAD}\*"
  CreateDirectory "$SMPROGRAMS\Mindweave"
  CreateShortcut "$SMPROGRAMS\Mindweave\Mindweave.lnk" "$INSTDIR\engine\runtime\python\pythonw.exe" '"$INSTDIR\launch.pyw"' "$INSTDIR\app.ico"
  CreateShortcut "$SMPROGRAMS\Mindweave\Quit Mindweave.lnk" "$INSTDIR\engine\runtime\python\pythonw.exe" '"$INSTDIR\launch.pyw" --quit' "$INSTDIR\app.ico"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Mindweave" "DisplayName" "Mindweave"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Mindweave" "DisplayVersion" "0.2.0"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Mindweave" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd

Section "Uninstall"
  ExecWait '"$INSTDIR\engine\runtime\python\pythonw.exe" "$INSTDIR\launch.pyw" --quit'
  Sleep 1500
  Delete "$SMPROGRAMS\Mindweave\Mindweave.lnk"
  Delete "$SMPROGRAMS\Mindweave\Quit Mindweave.lnk"
  RMDir "$SMPROGRAMS\Mindweave"
  !include "${FILELIST}"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Mindweave"
SectionEnd

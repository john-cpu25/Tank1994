; Tankzors Remake - bộ cài chỉ cho người dùng hiện tại (không cần quyền quản trị)
Unicode true
!include "MUI2.nsh"

!define APPNAME "Tankzors Remake"
!define APPKEY  "TankzorsRemake"
!define VERSION "1.0.0"

Name "${APPNAME}"
OutFile "Tankzors_Setup.exe"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\Tankzors"
InstallDirRegKey HKCU "Software\${APPKEY}" "InstallDir"
SetCompressor /SOLID lzma
BrandingText "${APPNAME} ${VERSION}"

!define MUI_ICON "tankzors.ico"
!define MUI_UNICON "tankzors.ico"
!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_FUNCTION RunGame
!define MUI_FINISHPAGE_RUN_TEXT "Chơi Tankzors ngay"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Vietnamese"

VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=${LANG_VIETNAMESE} "ProductName" "${APPNAME}"
VIAddVersionKey /LANG=${LANG_VIETNAMESE} "FileDescription" "Bộ cài ${APPNAME}"
VIAddVersionKey /LANG=${LANG_VIETNAMESE} "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=${LANG_VIETNAMESE} "LegalCopyright" "Bản làm lại cá nhân"

Function RunGame
  Exec '"$SYSDIR\wscript.exe" "$INSTDIR\Tankzors.vbs" Tankzors.html'
FunctionEnd

Section "Cài đặt"
  SetShellVarContext current
  SetOutPath "$INSTDIR"
  File "Tankzors.html"
  File "Tankzors_Full.html"
  File "Tankzors.vbs"
  File "tankzors.ico"
  WriteUninstaller "$INSTDIR\Uninstall.exe"

  CreateDirectory "$SMPROGRAMS\Tankzors"
  CreateShortCut "$SMPROGRAMS\Tankzors\Tankzors.lnk" "$SYSDIR\wscript.exe" '"$INSTDIR\Tankzors.vbs" Tankzors.html' "$INSTDIR\tankzors.ico" 0
  CreateShortCut "$SMPROGRAMS\Tankzors\Tankzors - Bản Full.lnk" "$SYSDIR\wscript.exe" '"$INSTDIR\Tankzors.vbs" Tankzors_Full.html' "$INSTDIR\tankzors.ico" 0
  CreateShortCut "$SMPROGRAMS\Tankzors\Gỡ cài đặt Tankzors.lnk" "$INSTDIR\Uninstall.exe"
  CreateShortCut "$DESKTOP\Tankzors.lnk" "$SYSDIR\wscript.exe" '"$INSTDIR\Tankzors.vbs" Tankzors.html' "$INSTDIR\tankzors.ico" 0
  CreateShortCut "$DESKTOP\Tankzors - Bản Full.lnk" "$SYSDIR\wscript.exe" '"$INSTDIR\Tankzors.vbs" Tankzors_Full.html' "$INSTDIR\tankzors.ico" 0

  WriteRegStr HKCU "Software\${APPKEY}" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPKEY}" "DisplayName" "${APPNAME}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPKEY}" "DisplayIcon" "$INSTDIR\tankzors.ico"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPKEY}" "InstallLocation" "$INSTDIR"
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPKEY}" "NoModify" 1
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPKEY}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  SetShellVarContext current
  Delete "$INSTDIR\Tankzors.html"
  Delete "$INSTDIR\Tankzors_Full.html"
  Delete "$INSTDIR\Tankzors.vbs"
  Delete "$INSTDIR\tankzors.ico"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\Tankzors\Tankzors.lnk"
  Delete "$SMPROGRAMS\Tankzors\Tankzors - Bản Full.lnk"
  Delete "$SMPROGRAMS\Tankzors\Gỡ cài đặt Tankzors.lnk"
  RMDir "$SMPROGRAMS\Tankzors"
  Delete "$DESKTOP\Tankzors.lnk"
  Delete "$DESKTOP\Tankzors - Bản Full.lnk"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPKEY}"
  DeleteRegKey HKCU "Software\${APPKEY}"
  ; Tiến trình chơi (thư mục %LOCALAPPDATA%\Tankzors\profile) được giữ lại để cài lại không mất save.
SectionEnd

; Встановлювач «Майстра гри»: лише для поточного користувача, без прав адміністратора
Unicode true
SetCompressor /SOLID lzma
!include "MUI2.nsh"

Name "Майстер гри"
OutFile "dist\GameMaster-Setup-${VERSION}.exe"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\GameMaster"
BrandingText "Таверна Пригод"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "Майстер гри"
VIAddVersionKey "FileDescription" "Встановлення «Майстер гри»"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Develics"

!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\TavernGameMaster"
!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\GameMaster.exe"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Ukrainian"
!insertmacro MUI_LANGUAGE "Russian"

; Якщо програма відкрита, просимо її закритись звичайно: вона встигає дописати гру у файл
!macro CLOSEAPP
  nsExec::Exec 'taskkill /IM GameMaster.exe'
  Pop $0
  StrCmp $0 "0" 0 +2
  Sleep 3500
!macroend

Section
  !insertmacro CLOSEAPP
  RMDir /r "$INSTDIR"
  SetOutPath "$INSTDIR"
  File /r "dist\pack\win-unpacked\*.*"
  File "icon.ico"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$DESKTOP\Майстер гри.lnk" "$INSTDIR\GameMaster.exe"
  CreateShortcut "$SMPROGRAMS\Майстер гри.lnk" "$INSTDIR\GameMaster.exe"
  ; файли *.tavern відкриваються подвійним клацанням
  WriteRegStr HKCU "Software\Classes\.tavern" "" "TavernGame"
  WriteRegStr HKCU "Software\Classes\TavernGame" "" "Гра «Майстер гри»"
  WriteRegStr HKCU "Software\Classes\TavernGame\DefaultIcon" "" "$INSTDIR\icon.ico"
  WriteRegStr HKCU "Software\Classes\TavernGame\shell\open\command" "" '"$INSTDIR\GameMaster.exe" "%1"'
  WriteRegStr HKCU "${KEY}" "DisplayName" "Майстер гри"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${KEY}" "Publisher" "Develics"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\GameMaster.exe"
  WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd

; Ігри в «Документи\Таверна Пригод» лишаються
Section "Uninstall"
  !insertmacro CLOSEAPP
  Delete "$DESKTOP\Майстер гри.lnk"
  Delete "$SMPROGRAMS\Майстер гри.lnk"
  DeleteRegKey HKCU "Software\Classes\.tavern"
  DeleteRegKey HKCU "Software\Classes\TavernGame"
  DeleteRegKey HKCU "${KEY}"
  SetOutPath "$TEMP"
  RMDir /r "$LOCALAPPDATA\Programs\GameMaster"
SectionEnd

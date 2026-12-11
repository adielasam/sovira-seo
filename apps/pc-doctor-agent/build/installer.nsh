!ifndef BUILD_UNINSTALLER
  !include nsDialogs.nsh
  !include LogicLib.nsh

  Var DialogOptions
  Var CheckboxDesktop
  Var CreateDesktopShortcutState

  !macro customInit
    ; Checked by default: Create a Desktop shortcut
    StrCpy $CreateDesktopShortcutState ${BST_CHECKED}
  !macroend

  !macro customPageAfterChangeDir
    Page custom SoviraOptionsPageCreate SoviraOptionsPageLeave

    Function SoviraOptionsPageCreate
      ${If} ${Silent}
        Abort
      ${EndIf}

      !insertmacro MUI_HEADER_TEXT "Install Options" "Choose shortcut options for Sovira PC Doctor."
      nsDialogs::Create 1018
      Pop $DialogOptions
      ${If} $DialogOptions == error
        Abort
      ${EndIf}

      ${NSD_CreateLabel} 0 8u 100% 24u "Select additional tasks to perform while installing Sovira PC Doctor:"
      Pop $0

      ${NSD_CreateCheckbox} 0 38u 100% 14u "Create a Desktop shortcut (Recommended)"
      Pop $CheckboxDesktop
      ${NSD_SetState} $CheckboxDesktop $CreateDesktopShortcutState

      ${NSD_CreateLabel} 0 64u 100% 28u "Sovira PC Doctor also applies Windows LZX compression automatically to minimize C: drive usage."
      Pop $0

      nsDialogs::Show
    FunctionEnd

    Function SoviraOptionsPageLeave
      ${NSD_GetState} $CheckboxDesktop $CreateDesktopShortcutState
    FunctionEnd
  !macroend

  !macro customInstall
    ${If} $CreateDesktopShortcutState == ${BST_CHECKED}
      CreateShortCut "$DESKTOP\Sovira PC Doctor.lnk" "$INSTDIR\Sovira PC Doctor.exe" "" "$INSTDIR\Sovira PC Doctor.exe" 0
    ${EndIf}

    ; Apply native Windows NTFS LZX compression so installed app uses ~60% less C: disk space
    nsExec::ExecToLog '"$SYSDIR\compact.exe" /c /s:"$INSTDIR" /i /q /exe:lzx'
    ; Allow Phone <-> PC local Wi-Fi transfer ports (47890-47899) across all network profiles
    nsExec::ExecToLog '"$SYSDIR\netsh.exe" advfirewall firewall add rule name="Sovira PC Doctor Wi-Fi Transfer" dir=in action=allow protocol=TCP localport=47890-47899 profile=any'
  !macroend
!endif

!macro customUnInstall
  Delete "$DESKTOP\Sovira PC Doctor.lnk"
!macroend

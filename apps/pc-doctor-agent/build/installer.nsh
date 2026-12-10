; Automatically apply Windows native NTFS LZX executable compression
; right after 1-click install so Sovira PC Doctor uses ~55% less C: disk space
!macro customInstall
  nsExec::ExecToLog '"$SYSDIR\compact.exe" /c /s:"$INSTDIR" /i /q /exe:lzx'
!macroend

; Uninstall removes what the app added by itself: its entries in Claude's settings, its startup entry, the saved logins and the
; truebrainrot:// link type early builds registered for a sign-in link.
; Installing a new version runs the old uninstaller too; skip it then, or every update logs you out.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    ExecWait '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --disconnect'
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Endrot"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "True Brainrot" ; its name before 0.2.0
    RMDir /r "$APPDATA\scroll-companion"
    DeleteRegKey HKCU "Software\Classes\truebrainrot"
  ${endIf}
!macroend

' Tankzors - mo game trong cua so rieng (Edge/Chrome che do ung dung), bat tang toc GPU
Option Explicit
Dim sh, fso, dir, page, url, prof, flags
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
dir = fso.GetParentFolderName(WScript.ScriptFullName)
page = "Tankzors.html"
If WScript.Arguments.Count > 0 Then page = WScript.Arguments(0)
url = "file:///" & Replace(Replace(dir & "\" & page, "\", "/"), " ", "%20")
prof = sh.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\Tankzors\profile"
flags = " --app=""" & url & """ --user-data-dir=""" & prof & """" & _
        " --no-first-run --no-default-browser-check" & _
        " --ignore-gpu-blocklist --enable-gpu-rasterization --enable-zero-copy" & _
        " --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows" & _
        " --autoplay-policy=no-user-gesture-required --start-maximized"
On Error Resume Next
sh.Run "msedge" & flags, 1, False
If Err.Number <> 0 Then
  Err.Clear
  sh.Run "chrome" & flags, 1, False
  If Err.Number <> 0 Then
    MsgBox "Tankzors can Microsoft Edge hoac Google Chrome de chay.", 48, "Tankzors"
  End If
End If

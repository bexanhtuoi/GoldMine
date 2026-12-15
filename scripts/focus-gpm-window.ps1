param([Parameter(Mandatory = $true)][string]$ProfileId)

Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes

$sig = @"
using System;
using System.Text;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public class W5 {
  public delegate bool EnumWindowsProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc f, IntPtr l);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr h);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);

  public static List<IntPtr> All() {
    var list = new List<IntPtr>();
    EnumWindows((h, l) => { list.Add(h); return true; }, IntPtr.Zero);
    return list;
  }
}
"@

Add-Type -TypeDefinition $sig -ReferencedAssemblies System.Drawing

$procs = Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" | Where-Object { $_.CommandLine -like "*$ProfileId*" -and $_.CommandLine -notlike "*--type=*" }

if (-not $procs) { Write-Output "khong thay process chinh cua profile"; exit 1 }

$pids = @($procs | ForEach-Object { $_.ProcessId })
Write-Output ("main pid: " + ($pids -join ','))

$found = 0

foreach ($h in [W5]::All()) {
  $wpid = 0
  [W5]::GetWindowThreadProcessId($h, [ref]$wpid) | Out-Null
  if ($pids -notcontains $wpid) { continue }
  if (-not [W5]::IsWindowVisible($h)) { continue }

  $sb = New-Object System.Text.StringBuilder 512
  [W5]::GetWindowText($h, $sb, 512) | Out-Null
  $title = $sb.ToString()
  if (-not $title) { continue }

  [W5]::ShowWindow($h, 3) | Out-Null
  Start-Sleep -Milliseconds 300
  [W5]::SetForegroundWindow($h) | Out-Null
  Start-Sleep -Milliseconds 400

  Write-Output ("da dua len truoc: hwnd=" + $h + " | " + $title + " | maximized=" + [W5]::IsZoomed($h))
  $found++
}

if ($found -eq 0) { Write-Output "khong tim thay cua so hien cua profile" }

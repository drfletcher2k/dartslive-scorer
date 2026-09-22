<#
  obs-autolaunch.ps1 - opens the OBS darts broadcast screen when a game starts.

  Watches the scorer's live-state relay (read-only) and, on the transition from
  "no game" to "game running", makes sure OBS is up with its fullscreen
  projector in front. It never closes OBS and never writes to the scorer.

  How the broadcast screen is produced, in order of preference:

    1. OBS not running -> launch it. OBS restores the saved fullscreen Preview
       projector by itself (SaveProjectors=true in user.ini plus the
       saved_projectors entry in the scene collection).
    2. A projector window exists but is behind the main OBS window or minimised
       -> raise it. This is the common case: OBS DOES restore the projector, it
       just restores it behind the main window, which looks like it never opened.
    3. No projector window at all (OBS was left running and the projector was
       closed by hand) -> ask OBS to open one over obs-websocket. This needs
       "Enable WebSocket server" ticked in OBS under Tools > WebSocket Server
       Settings. Without it, steps 1 and 2 still work; only this case degrades
       to a logged warning.

  The websocket password is read from OBS's own config at call time and is not
  stored anywhere else.

  Usage:
    -ShowNow            open the broadcast screen immediately and exit (testing)
    -LiveUrl <url>      override the live-state endpoint (testing)
#>
param(
  [switch]$ShowNow,
  [string]$LiveUrl = 'http://127.0.0.1:3181/api/live'
)

$ErrorActionPreference = 'Stop'

$ObsExe               = 'C:\Program Files\obs-studio\bin\64bit\obs64.exe'
$ObsArgs              = @('--collection', 'Untitled', '--scene', 'Darts')
$WsConfig             = Join-Path $env:APPDATA 'obs-studio\plugin_config\obs-websocket\config.json'
$PollSeconds          = 2
$ProjectorWaitSeconds = 60
$LogFile              = Join-Path $env:LOCALAPPDATA 'dartslive-scorer\obs-autolaunch.log'
$SceneFile            = Join-Path $env:APPDATA 'obs-studio\basic\scenes\Untitled.json'
# The fullscreen Preview projector on monitor 0, as OBS itself serialises it.
$ProjectorGeometry    = 'AdnQywADAAAAAAAHAAAAAAAABPgAAALIAAAABwAAAB4AAAUGAAAC2QAAAAAABAAABQAAAAAAAAAAAAAABP8AAALP'

New-Item -ItemType Directory -Force -Path (Split-Path $LogFile) | Out-Null

function Write-Log($msg) {
  $line = '{0}  {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $msg
  # Write-Host, not Write-Output: output would become the caller function's
  # return value, which silently breaks every `if (Some-Function)` below.
  Write-Host $line
  try {
    if ((Test-Path $LogFile) -and ((Get-Item $LogFile).Length -gt 512KB)) {
      Move-Item $LogFile "$LogFile.1" -Force
    }
    Add-Content -Path $LogFile -Value $line
  } catch { }
}

Add-Type @"
using System;
using System.Text;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public class ObsWin {
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowTextW(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr h);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  delegate bool EnumProc(IntPtr h, IntPtr l);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }

  // Top-level windows of the given process, in z-order (front first).
  public static List<IntPtr> Windows(uint pid) {
    var found = new List<IntPtr>();
    EnumWindows(delegate(IntPtr h, IntPtr l) {
      uint wp; GetWindowThreadProcessId(h, out wp);
      if (wp != pid || !IsWindowVisible(h)) return true;
      RECT r; GetWindowRect(h, out r);
      if (r.R - r.L <= 0 || r.B - r.T <= 0) return true;
      found.Add(h);
      return true;
    }, IntPtr.Zero);
    return found;
  }

  public static string Title(IntPtr h) {
    var t = new StringBuilder(512);
    GetWindowTextW(h, t, 512);
    return t.ToString();
  }

  public static void Minimize(IntPtr h) { ShowWindow(h, 6); }      // SW_MINIMIZE

  public static void Raise(IntPtr h) {
    // SW_SHOW does not un-minimise; SW_RESTORE would un-maximise a window that
    // is merely sitting behind another. Pick the right one.
    if (IsIconic(h)) ShowWindow(h, 9); else ShowWindow(h, 5);      // SW_RESTORE / SW_SHOW
    BringWindowToTop(h);
    SetForegroundWindow(h);
  }
}
"@

function Get-ObsProcess {
  Get-Process obs64 -ErrorAction SilentlyContinue | Select-Object -First 1
}

# @{ Projector = <hwnd or $null>; Main = <hwnd or $null> }
function Get-ObsWindows($proc) {
  $result = @{ Projector = $null; Main = $null }
  if (-not $proc) { return $result }
  foreach ($h in [ObsWin]::Windows([uint32]$proc.Id)) {
    $t = [ObsWin]::Title($h)
    if ($t -like 'Projector*' -and -not $result.Projector) { $result.Projector = $h }
    elseif ($t -like 'OBS *'   -and -not $result.Main)      { $result.Main = $h }
  }
  return $result
}

function Wait-Projector($seconds) {
  $deadline = (Get-Date).AddSeconds($seconds)
  do {
    Start-Sleep -Milliseconds 500
    $win = Get-ObsWindows (Get-ObsProcess)
    if ($win.Projector) { return $win }
  } while ((Get-Date) -lt $deadline)
  return $win
}

# --- obs-websocket v5 fallback ------------------------------------------------

function Invoke-WsText($ws, $obj, $ct) {
  $json  = $obj | ConvertTo-Json -Depth 10 -Compress
  $bytes = [Text.Encoding]::UTF8.GetBytes($json)
  $seg   = New-Object System.ArraySegment[byte] -ArgumentList @(, $bytes)
  $ws.SendAsync($seg, [System.Net.WebSockets.WebSocketMessageType]::Text, $true, $ct).Wait(5000) | Out-Null
}

function Receive-WsText($ws, $ct) {
  $buf = New-Object byte[] 65536
  $seg = New-Object System.ArraySegment[byte] -ArgumentList @(, $buf)
  $sb  = ''
  do {
    $task = $ws.ReceiveAsync($seg, $ct)
    if (-not $task.Wait(5000)) { throw 'websocket receive timed out' }
    $res = $task.Result
    $sb += [Text.Encoding]::UTF8.GetString($buf, 0, $res.Count)
  } while (-not $res.EndOfMessage)
  return $sb | ConvertFrom-Json
}

function Get-Sha256Base64([string]$s) {
  $sha = [Security.Cryptography.SHA256]::Create()
  try { return [Convert]::ToBase64String($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($s))) }
  finally { $sha.Dispose() }
}

# Returns $true if OBS accepted the request to open the projector.
function Open-ProjectorViaWebSocket {
  if (-not (Test-Path $WsConfig)) {
    Write-Log 'obs-websocket config not found - cannot open a projector remotely'
    return $false
  }
  $cfg = Get-Content $WsConfig -Raw | ConvertFrom-Json
  if (-not $cfg.server_enabled) {
    Write-Log 'No projector open and obs-websocket is disabled. Tick "Enable WebSocket server" in OBS under Tools > WebSocket Server Settings, or reopen the projector by hand once (right-click the preview > Fullscreen Projector (Preview)).'
    return $false
  }

  $port = if ($cfg.server_port) { [int]$cfg.server_port } else { 4455 }
  $ws   = New-Object System.Net.WebSockets.ClientWebSocket
  $ct   = [Threading.CancellationToken]::None
  try {
    $ws.Options.AddSubProtocol('obswebsocket.json')
    if (-not $ws.ConnectAsync([Uri]"ws://127.0.0.1:$port", $ct).Wait(5000)) {
      throw 'connect timed out'
    }

    $hello    = Receive-WsText $ws $ct                    # op 0 Hello
    $identify = @{ rpcVersion = 1; eventSubscriptions = 0 }
    if ($hello.d.authentication) {
      $secret = Get-Sha256Base64 ("$($cfg.server_password)$($hello.d.authentication.salt)")
      $identify.authentication = Get-Sha256Base64 ("$secret$($hello.d.authentication.challenge)")
    }
    Invoke-WsText $ws @{ op = 1; d = $identify } $ct
    Receive-WsText $ws $ct | Out-Null                     # op 2 Identified

    Invoke-WsText $ws @{
      op = 6
      d  = @{
        requestType = 'OpenVideoMixProjector'
        requestId   = 'darts-projector'
        requestData = @{
          videoMixType = 'OBS_WEBSOCKET_VIDEO_MIX_TYPE_PREVIEW'
          monitorIndex = 0
        }
      }
    } $ct

    $resp = Receive-WsText $ws $ct                        # op 7 RequestResponse
    if ($resp.d.requestStatus.result) {
      Write-Log 'Opened projector over obs-websocket'
      return $true
    }
    Write-Log ('obs-websocket refused: {0}' -f $resp.d.requestStatus.comment)
    return $false
  } catch {
    Write-Log ('obs-websocket failed: {0}' -f $_.Exception.Message)
    return $false
  } finally {
    try { $ws.Dispose() } catch { }
  }
}

# -----------------------------------------------------------------------------

# OBS writes saved_projectors at EXIT, recording whatever projector was open at
# that moment. Close the projector before quitting OBS - which is the natural
# thing to do - and the entry is wiped, so the NEXT launch opens no projector at
# all and the broadcast screen silently stops appearing. Put it back.
#
# Only safe while OBS is not running: a running OBS holds the scene collection in
# memory and rewrites this file on exit, discarding anything we wrote here.
function Restore-SavedProjector {
  if (-not (Test-Path $SceneFile)) {
    Write-Log ('WARNING: scene collection not found: {0}' -f $SceneFile)
    return
  }
  $raw = [IO.File]::ReadAllText($SceneFile)
  # Only act on an explicitly EMPTY list. A populated one is the user's own
  # layout; a missing key means a scene collection we do not understand.
  if ($raw -notmatch '"saved_projectors":\s*\[\s*\]') { return }

  $entry = @(
    '"saved_projectors": [',
    '        {',
    '            "monitor": 0,',
    '            "type": 2,',
    ('            "geometry": "{0}",' -f $ProjectorGeometry),
    '            "alwaysOnTopOverridden": false',
    '        }',
    '    ],'
  ) -join "`n"

  $patched = [regex]::Replace($raw, '"saved_projectors":\s*\[\s*\],', $entry, 1)
  try   { $null = ConvertFrom-Json $patched }
  catch { Write-Log 'WARNING: projector restore would corrupt the scene JSON - skipped'; return }
  [IO.File]::WriteAllText($SceneFile, $patched)
  Write-Log 'Saved projector entry was empty - restored it'
}

function Show-Broadcast {
  $proc = Get-ObsProcess
  if (-not $proc) {
    Write-Log 'OBS not running - launching'
    Restore-SavedProjector
    Start-Process -FilePath $ObsExe -WorkingDirectory (Split-Path $ObsExe) -ArgumentList $ObsArgs
    $win = Wait-Projector $ProjectorWaitSeconds
  } else {
    Write-Log ('OBS already running (pid {0})' -f $proc.Id)
    $win = Get-ObsWindows $proc
  }

  if (-not $win.Projector) {
    if (Open-ProjectorViaWebSocket) { $win = Wait-Projector 15 }
  }

  if (-not $win.Projector) {
    Write-Log 'WARNING: no projector window - broadcast screen not shown'
    return
  }

  # The projector restores behind the main window - put it in front.
  if ($win.Main) { [ObsWin]::Minimize($win.Main) }
  [ObsWin]::Raise($win.Projector)
  Write-Log ('Broadcast screen shown: "{0}"' -f [ObsWin]::Title($win.Projector))
}

if ($ShowNow) { Show-Broadcast; return }

Write-Log ('Watching {0} every {1}s' -f $LiveUrl, $PollSeconds)

# Ensure a projector exists right away if OBS is already running and idle with
# none open. The game-start edge and the mid-game re-assert below only fire
# once a game is seen, so a watcher (re)start after OBS was left running with
# the projector dismissed by hand would otherwise show nothing until the next
# game starts.
$startupProc = Get-ObsProcess
if ($startupProc -and -not (Get-ObsWindows $startupProc).Projector) {
  Write-Log 'Startup check: OBS already running with no projector - reopening'
  try { Show-Broadcast } catch { Write-Log ('ERROR: {0}' -f $_.Exception.Message) }
}

$lastActive     = $null
# Rate-limit the re-assert below so a box with obs-websocket off does not fill
# the log with one warning every poll.
$lastFixAttempt = [DateTime]::MinValue
while ($true) {
  $active = $null
  try {
    $live   = Invoke-RestMethod -Uri $LiveUrl -TimeoutSec 5
    $active = [bool]$live.active
  } catch {
    # Scorer service down or restarting - hold the last known state.
  }

  if ($null -ne $active) {
    if ($null -eq $lastActive) {
      # First reading: adopt it without firing, so a logon mid-game is quiet.
      $lastActive = $active
      Write-Log ('Initial live state: active={0}' -f $active)
    } elseif ($active -and -not $lastActive) {
      Write-Log 'Game started'
      try { Show-Broadcast } catch { Write-Log ('ERROR: {0}' -f $_.Exception.Message) }
      $lastActive = $true
    } else {
      # Mid-game with no projector: OBS was opened after the game started, or the
      # saved_projectors wipe left it showing only its main window. Firing only on
      # the start EDGE misses both, so re-assert while the game is live.
      # Only when OBS is ALREADY running - never resurrect an OBS closed on purpose.
      if ($active -and $lastActive -and
          ((Get-Date) - $lastFixAttempt).TotalSeconds -ge 30) {
        $p = Get-ObsProcess
        if ($p -and -not (Get-ObsWindows $p).Projector) {
          $lastFixAttempt = Get-Date
          Write-Log 'Game running with no projector - reopening'
          try { Show-Broadcast } catch { Write-Log ('ERROR: {0}' -f $_.Exception.Message) }
        }
      }
      $lastActive = $active
    }
  }

  Start-Sleep -Seconds $PollSeconds
}

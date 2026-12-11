$ErrorActionPreference = 'Stop'
Start-Transcript -Path C:\smt-setup.log
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

function Report($Message) {
  try {
    Invoke-WebRequest -UseBasicParsing -Method Post -Uri 'http://10.0.2.2:@@PORT@@/@@TOKEN@@' -Body $Message -TimeoutSec 5 | Out-Null
  } catch {}
}

function Get-Retry($Uri, $OutFile) {
  for ($i = 0; $i -lt 60; $i++) {
    try {
      if ($OutFile) { Invoke-WebRequest -UseBasicParsing $Uri -OutFile $OutFile; return }
      return (Invoke-WebRequest -UseBasicParsing $Uri).Content
    } catch {
      Start-Sleep -Seconds 5
    }
  }
  throw "cannot download $Uri"
}

try {
  $netkvm = Get-PSDrive -PSProvider FileSystem |
    ForEach-Object { Join-Path $_.Root 'NetKVM\w11\ARM64\netkvm.inf' } |
    Where-Object { Test-Path $_ } |
    Select-Object -First 1
  if (-not $netkvm) { throw 'NetKVM driver not found on the VirtIO ISO' }
  pnputil.exe /add-driver $netkvm /install | Out-Null
  Report 'first logon script started, network driver installed'

  $major = '@@NODE_MAJOR@@'
  $base = "https://nodejs.org/dist/latest-v$major.x"
  Report "downloading Node.js $major (arm64)"
  $sums = (Get-Retry "$base/SHASUMS256.txt") -split '\r?\n'
  $line = $sums | Where-Object { $_ -match '-arm64\.msi$' } | Select-Object -First 1
  if (-not $line) { throw "no arm64 msi in $base" }
  $hash, $name = $line -split '\s+', 2
  $msi = Join-Path $env:TEMP $name.Trim()
  Get-Retry "$base/$($name.Trim())" $msi
  if ((Get-FileHash -Algorithm SHA256 $msi).Hash.ToLower() -ne $hash.ToLower()) { throw 'Node.js checksum mismatch' }
  Report 'installing Node.js'
  Start-Process msiexec.exe -ArgumentList '/i', $msi, '/qn', '/norestart' -Wait

  Report 'installing the OpenSSH server (Windows capability, can take several minutes)'
  Add-WindowsCapability -Online -Name 'OpenSSH.Server~~~~0.0.1.0' | Out-Null
  Set-Service -Name sshd -StartupType Automatic
  Start-Service sshd
  Stop-Service sshd
  $config = 'C:\ProgramData\ssh\sshd_config'
  (Get-Content $config) -replace '^#?PasswordAuthentication.*', 'PasswordAuthentication no' | Set-Content $config

  $keys = 'C:\ProgramData\ssh\administrators_authorized_keys'
  Set-Content -Path $keys -Value '@@PUBKEY@@' -Encoding ascii
  icacls.exe $keys /inheritance:r /grant 'Administrators:F' /grant 'SYSTEM:F' | Out-Null

  Get-NetFirewallRule -Name 'OpenSSH-Server-In-TCP' -ErrorAction SilentlyContinue | Remove-NetFirewallRule
  New-NetFirewallRule -Name 'OpenSSH-Server-In-TCP' -DisplayName 'OpenSSH Server' -Direction Inbound -Protocol TCP `
    -LocalPort 22 -Action Allow -Profile Any | Out-Null
  Get-NetConnectionProfile | Set-NetConnectionProfile -NetworkCategory Private
  Start-Service sshd
  Start-Sleep -Seconds 5
  $listen = Get-NetTCPConnection -LocalPort 22 -State Listen -ErrorAction SilentlyContinue
  $rule = Get-NetFirewallRule -Name 'OpenSSH-Server-In-TCP'
  $addr = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike '127.*' }).IPAddress -join ','
  Report "sshd $((Get-Service sshd).Status), listening on 22: $([bool]$listen), firewall rule enabled=$($rule.Enabled) profile=$($rule.Profile), ip=$addr"
  Set-Content -Path C:\setup-done.txt -Value 'done'
  Report 'sshd is running, done'
} catch {
  Report "FAILED: $($_.Exception.Message)"
  throw
} finally {
  Stop-Transcript
}

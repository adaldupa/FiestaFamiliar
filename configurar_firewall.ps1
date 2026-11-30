# Regla opcional y limitada al servidor Python, TCP 8080, red privada y subred local.
$ErrorActionPreference = 'Stop'
try {
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    $principal = New-Object Security.Principal.WindowsPrincipal($identity)
    if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
        throw 'Cierra esta ventana y usa clic derecho > Ejecutar como administrador en CONFIGURAR_FIREWALL.bat.'
    }
    if (-not (Get-NetConnectionProfile | Where-Object NetworkCategory -eq 'Private')) {
        throw 'No hay una red Privada activa. En Configuracion de Windows, marca SOLO tu red domestica de confianza como Privada y vuelve a intentar.'
    }
    $pythonPath = $null
    foreach ($candidate in @('py','python')) {
        if (Get-Command $candidate -ErrorAction SilentlyContinue) {
            if ($candidate -eq 'py') { $result = & py -3 -c "import sys; assert sys.version_info >= (3,10); print(sys.executable)" 2>$null }
            else { $result = & python -c "import sys; assert sys.version_info >= (3,10); print(sys.executable)" 2>$null }
            if ($LASTEXITCODE -eq 0 -and $result -and (Test-Path -LiteralPath ([string]$result))) { $pythonPath = [string]$result; break }
        }
    }
    if (-not $pythonPath) { throw 'No se encontro Python 3.10 o posterior. Instala Python antes de configurar la regla.' }
    $name = 'FiestaFamiliar-Python-LAN-8080'
    if (Get-NetFirewallRule -Name $name -ErrorAction SilentlyContinue) {
        Write-Host 'La regla ya existe; no se ha reemplazado. Revisala en Firewall de Windows si cambiaste la instalacion de Python.'
    } else {
        New-NetFirewallRule -Name $name -DisplayName 'FiestaFamiliar - Python LAN TCP 8080' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 8080 -RemoteAddress LocalSubnet -Profile Private -Program $pythonPath | Out-Null
        Write-Host 'Regla creada: solo Python, TCP 8080, perfil Privado y subred local. Defender y el firewall siguen activos.'
    }
} catch {
    Write-Host ('ERROR: '+$_.Exception.Message)
    exit 1
}

"""Inicio asistido: mismo servidor y datos existentes, sin dependencias adicionales."""
import sys
import ipaddress
import socket
import threading
import urllib.request
import json
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PORT = 8080


def check_files(root=ROOT):
    required = ['biblioteca_validacion.py', 'concurso_publico.py', 'closure_public.py',
                'full_engines.py', 'presentation_copy.py', 'reward_config.py', 'round_lifecycle.py',
                'servidor_local.py', 'index.html', 'publico.html', 'src/conductor.js',
                'src/publico.js', 'catalogo/catalogo-definitivo.json', 'assets/escenario.webp']
    missing = [p for p in required if not (root/p).is_file()]
    if missing:
        raise ValueError('Descarga y extrae el ZIP completo. Faltan: '+', '.join(missing))


def local_addresses():
    """Candidatas reales del equipo; nunca fabrica una dirección doméstica."""
    from servidor_local import lan_ip
    found = []
    candidates = [lan_ip()]
    try:
        candidates.extend(a[4][0] for a in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET))
    except OSError:
        # Sin DNS local aún puede existir una ruta Wi-Fi válida.
        pass
    for value in candidates:
        try:
            ip = ipaddress.ip_address(value)
            if not ip.is_loopback and not ip.is_unspecified and not ip.is_link_local and value not in found:
                found.append(value)
        except ValueError:
            pass
    return found


def check_http(port):
    # Se comprueba el servidor que acaba de abrirse, no una instancia ajena.
    with urllib.request.urlopen(f'http://127.0.0.1:{port}/api/status', timeout=5) as response:
        if json.load(response).get('mode') != 'lan':
            raise ValueError('El servidor no devolvió el modo LAN esperado.')


def private_qr(addresses, port, ticket):
    if not addresses:
        return
    try:
        from qr_conductor import show_qr
        show_qr(addresses, port, ticket)
    except Exception:
        # Una instalación sin Tk o sin pantalla conserva la alternativa manual.
        print('QR no disponible. Usa la direccion y el codigo privado de esta consola.', flush=True)


def run(open_browser=webbrowser.open):
    if sys.version_info < (3, 10):
        raise ValueError('Se necesita Python 3.10 o posterior.')
    check_files()
    from servidor_local import make_server
    try:
        addresses = local_addresses()
    except OSError:
        addresses = []
    # Conserva exactamente la ubicación predeterminada del servidor anterior.
    server = make_server('0.0.0.0', PORT, ROOT/'.datos-locales', addresses[0] if addresses else None)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        check_http(server.server_port)
        print('\nLA GRAN NOCHE DE RETOS - SERVIDOR INICIADO', flush=True)
        print(f'TV (solo pantalla publica): http://127.0.0.1:{server.server_port}/publico.html', flush=True)
        if addresses:
            for ip in addresses:
                print(f'CONDUCTOR ANDROID: http://{ip}:{server.server_port}/index.html', flush=True)
                print(f'Prueba de conexion desde Android: http://{ip}:{server.server_port}/api/status', flush=True)
            if len(addresses) > 1:
                print('Hay varias interfaces: usa la IP de la Wi-Fi compartida, no la VPN.', flush=True)
        else:
            print('No se detecto IPv4 utilizable. Conecta la computadora a la Wi-Fi y reinicia.', flush=True)
        print('CODIGO PRIVADO DEL CONDUCTOR: '+server.store.code, flush=True)
        print('No proyectes esta consola. Usa Windows+P > Extender y mueve solo la ventana publica a TV.', flush=True)
        print('Datos conservados en: '+str(server.store.directory), flush=True)
        if server.store.state is None:
            print('Esta carpeta aun no contiene una sesion LAN. Crea un evento de ensayo o importa tu respaldo desde el conductor.', flush=True)
        print('No cierres esta ventana ni suspendas la computadora. Ctrl+C detiene el servidor.', flush=True)
        print('Si Android no conecta: misma Wi-Fi, red Privada, puerto TCP 8080 permitido solo en LAN.', flush=True)
        try:
            open_browser(f'http://127.0.0.1:{server.server_port}/publico.html')
        except Exception:
            print('No se pudo abrir el navegador. Abre manualmente la direccion TV indicada.', flush=True)
        if addresses:
            print('Cierra el QR despues de escanear. Deja abierta esta consola.', flush=True)
            private_qr(addresses, server.server_port, server.qr_ticket)
        thread.join()
    except KeyboardInterrupt:
        print('\nServidor detenido. La partida guardada se conserva.', flush=True)
    finally:
        server.shutdown()
        server.server_close()
        thread.join()


if __name__ == '__main__':
    try:
        run()
    except OSError as error:
        if getattr(error, 'winerror', None) == 10048 or getattr(error, 'errno', None) == 98:
            print('ERROR: El puerto 8080 ya esta ocupado. Cierra la otra ventana del concurso o la aplicacion que usa ese puerto. No se inicio otra partida.', flush=True)
        else:
            print('ERROR DE INICIO: '+str(error)+'. Verifica permisos de escritura en la carpeta y conexion de red.', flush=True)
        sys.exit(1)
    except (ValueError, KeyError, TypeError, ImportError) as error:
        print('ERROR DE INICIO: '+str(error)+'. Los datos existentes no se borraron. Conserva la carpeta y solicita ayuda.', flush=True)
        sys.exit(1)

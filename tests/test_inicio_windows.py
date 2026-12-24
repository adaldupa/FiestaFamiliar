"""Pruebas del inicio asistido Python en Linux; no certifican cmd.exe ni Firewall Windows."""
import contextlib
import io
import json
import socket
import tempfile
import threading
import unittest
from pathlib import Path
from unittest.mock import patch
import preparar_windows as start
import servidor_local as lan

class InicioWindowsTests(unittest.TestCase):
    def test_complete_distribution_and_missing_files(self):
        start.check_files()
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaisesRegex(ValueError, 'ZIP completo'):
                start.check_files(Path(tmp))

    def test_addresses_are_real_candidates_not_placeholders_loopback_or_duplicates(self):
        with patch.object(lan, 'lan_ip', return_value='IP-DE-TU-COMPUTADORA'), patch.object(socket, 'getaddrinfo', return_value=[(0,0,0,'',('127.0.0.1',0)),(0,0,0,'',('169.254.1.2',0)),(0,0,0,'',('192.168.2.4',0)),(0,0,0,'',('192.168.2.4',0))]):
            self.assertEqual(start.local_addresses(), ['192.168.2.4'])

    def test_boot_checks_live_server_opens_public_only_and_keeps_session_on_restart(self):
        with tempfile.TemporaryDirectory() as tmp:
            initial = lan.Store(tmp)
            fixture = json.loads((start.ROOT/'evidencia/sesion-demo-exportada.json').read_text())
            initial.write(fixture, 0)
            saved = initial.read()
            code = initial.code
            created = []
            actual = lan.make_server
            def server(*args):
                self.assertEqual(args[0], '0.0.0.0')
                self.assertEqual(args[1], 8080)
                self.assertEqual(args[2], start.ROOT/'.datos-locales')
                instance = actual('127.0.0.1', 0, tmp, '127.0.0.1')
                created.append(instance)
                return instance
            urls = []
            def browser(url):
                urls.append(url)
                self.assertEqual(created[0].store.code, code)
                raise KeyboardInterrupt
            output = io.StringIO()
            with patch.object(lan, 'make_server', side_effect=server), patch.object(start, 'local_addresses', return_value=['192.168.2.4']), contextlib.redirect_stdout(output):
                start.run(open_browser=browser)
            self.assertEqual(len(urls), 1)
            self.assertTrue(urls[0].endswith('/publico.html'))
            self.assertNotIn('/index.html', urls[0])
            self.assertIn('192.168.2.4:', output.getvalue())
            self.assertEqual(lan.Store(tmp).code, code)
            self.assertEqual(lan.Store(tmp).read(), saved)

    def test_port_error_does_not_open_browser(self):
        opened = []
        with patch.object(lan, 'make_server', side_effect=OSError(98, 'occupied')), patch.object(start, 'local_addresses', return_value=[]):
            with self.assertRaises(OSError): start.run(open_browser=opened.append)
        self.assertEqual(opened, [])

    def test_batch_and_firewall_stay_within_authorized_scope(self):
        bat = (start.ROOT/'INICIAR_CONCURSO.bat').read_text()
        ps = (start.ROOT/'configurar_firewall.ps1').read_text()
        self.assertIn('py -3 preparar_windows.py', bat)
        self.assertIn('python preparar_windows.py', bat)
        self.assertNotIn('npm install', bat)
        for clause in ['-RemoteAddress LocalSubnet', '-Profile Private', '-LocalPort 8080', '-Program $pythonPath']:
            self.assertIn(clause, ps)
        self.assertNotIn('Set-NetFirewallProfile', ps)
        self.assertNotIn('Set-MpPreference', ps)

    def test_qr_path_and_white_margin_without_network(self):
        from qr_conductor import control_url, qr_ppm
        from urllib.parse import urlsplit, unquote
        code = '1234+token&abc'
        url = control_url('192.168.1.40', 8080, code)
        self.assertFalse(urlsplit(url).fragment or urlsplit(url).query)
        self.assertEqual(unquote(url), 'http://192.168.1.40:8080/conectar/'+code)
        with patch.object(socket, 'socket', side_effect=AssertionError('No acceder a la red')):
            fmt, size, maximum, pixels = qr_ppm(url).split(b'\n', 3)
        self.assertEqual((fmt, maximum), (b'P6', b'255'))
        width, height = map(int, size.split())
        self.assertEqual(width, height)
        self.assertEqual(len(pixels), width * height * 3)
        self.assertIn(b'\x00\x00\x00', pixels)
        for y in range(height):
            row = pixels[y*width*3:(y+1)*width*3]
            if y < 4 or y >= height-4:
                self.assertEqual(row, b'\xff' * width * 3)
            else:
                self.assertEqual(row[:12] + row[-12:], b'\xff' * 24)

    def test_private_qr_unavailable_keeps_manual_access(self):
        output = io.StringIO()
        with patch('qr_conductor.show_qr', side_effect=ImportError('sin Tk')) as show, contextlib.redirect_stdout(output):
            start.private_qr([], 8080, 'demo-secret')
            show.assert_not_called()
            start.private_qr(['10.0.0.2'], 8080, 'demo-secret')
            show.assert_called_once()
        self.assertIn('QR no disponible', output.getvalue())
        self.assertNotIn('demo-secret', output.getvalue())

    def test_qr_window_uses_running_server_and_closing_does_not_stop_it(self):
        with tempfile.TemporaryDirectory() as tmp:
            server = lan.make_server('127.0.0.1', 0, tmp, '192.168.1.20')
            ips = ['192.168.1.20', '10.0.0.3']
            opened = []
            class ServerThread(threading.Thread):
                def join(self, timeout=None):
                    if self.is_alive() and not getattr(self, 'checked', False):
                        self.checked = True
                        start.check_http(server.server_port)
                        raise KeyboardInterrupt
                    return super().join(timeout)

            with patch.object(lan, 'make_server', return_value=server), \
                    patch.object(start, 'local_addresses', return_value=ips), \
                    patch('qr_conductor.show_qr') as show, \
                    patch.object(start, 'threading', Thread=ServerThread), \
                    contextlib.redirect_stdout(io.StringIO()):
                start.run(open_browser=opened.append)
            show.assert_called_once_with(ips, server.server_port, server.qr_ticket)
            self.assertNotEqual(server.qr_ticket, server.store.code)
            self.assertEqual(opened, [f'http://127.0.0.1:{server.server_port}/publico.html'])
            self.assertEqual(lan.Store(tmp).code, server.store.code)

    def test_wifi_address_remains_available_without_local_dns(self):
        with patch.object(lan, 'lan_ip', return_value='192.168.1.50'), \
                patch.object(socket, 'getaddrinfo', side_effect=socket.gaierror()):
            self.assertEqual(start.local_addresses(), ['192.168.1.50'])

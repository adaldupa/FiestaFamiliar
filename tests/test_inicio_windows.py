"""Pruebas del inicio asistido Python en Linux; no certifican cmd.exe ni Firewall Windows."""
import contextlib
import io
import json
import socket
import tempfile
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

# Preparación de ejecución Windows · 30-11-2026

## Versión recuperada y alcance

Se consultaron ramas locales/remotas y cambios sin confirmar antes de trabajar. La rama integrada remota ya avanzó a **`eaad54f3559fbb476f0661cc63781f65d43be888`**, descendiente de `5a7e71f` y de la recuperación de Codex **`2b952415b1c0a94504d9ff2f055d4fca669ed481`**. El informe y parche de esa integración recuperan `561d3fd19903f34663fa03140bc45ac6402ea7f5`, anteriormente inaccesible aquí. Sus nuevas correcciones visuales, captura de 14 rondas y pruebas ahora están publicadas. No se reutilizó la antigua preparación bloqueada como si fuera la versión vigente.

La rama `ensayo/windows-tv-android-20261130` parte directamente de `eaad54f`. El árbol estaba limpio; no se borraron ni sobrescribieron cambios sin confirmar. **No hay cambios en `src/`, `catalogo/`, los estilos, los recursos ni `servidor_local.py`.** Los motores, mecánicas, datos y diseños integrados permanecen intactos. Main se conserva sin merge.

## Archivos de preparación

| Archivo | Función |
|---|---|
| `INICIAR_CONCURSO.bat` | Detecta Python 3.10+, comprueba extracción, ejecuta el inicio y mantiene mensajes visibles |
| `preparar_windows.py` | Usa el servidor existente, escucha en LAN/8080, comprueba HTTP, muestra IP reales y código privado y abre solo `publico.html` |
| `INICIAR_WIFI.bat` | Alias compatible al nuevo inicio |
| `CONFIGURAR_FIREWALL.bat` y `configurar_firewall.ps1` | Configuración opcional y explícita: Python, TCP8080, Private, LocalSubnet; sin desactivar protección |
| `ENSAYO_WINDOWS_TV_ANDROID.md` | Descarga ZIP, requisitos, HDMI extendido, Android, diagnóstico, privacidad, recuperación y problemas de red |
| `tests/test_inicio_windows.py` | Pruebas de la lógica Python de inicio y revisión estática de límites del firewall; no ejecuta cmd.exe/PowerShell |

Se conserva `.datos-locales` como ubicación predeterminada, sin copiarla ni reinicializarla. Puerto ocupado, distribución incompleta, Python ausente y fallo de lectura/escritura producen error; no se cambia a otra instancia silenciosamente. Se muestra si no hay sesión LAN en la carpeta seleccionada. El enlace Android se forma con interfaces reales detectadas al arrancar, nunca con localhost. Varias interfaces o VPN requieren escoger la Wi-Fi correcta.

No se implementó QR. No se añadieron dependencias, servicios externos, instaladores ni funcionalidades al concurso.

## Pruebas y sus límites

- Base integrada sin los nuevos tests de inicio: **254 aprobadas** (207 Node + 47 Python). Registro `evidencia/ensayo-windows/base-integrada.txt`.
- Nuevos tests de inicio: cinco casos para distribución incompleta, filtrado de IP, servidor HTTP real con apertura exclusivamente pública, conservación del archivo de sesión/código, puerto ocupado y alcance de la regla. Registro de la primera ejecución: `evidencia/ensayo-windows/inicio-python.txt`; la regresión final incluye la comprobación reforzada de la sesión guardada.
- Suite completa de la entrega: **259 aprobadas, cero fallos (207 Node + 52 Python)**. Registro en `evidencia/ensayo-windows/regresion.txt`. Se conservan todas las pruebas existentes de los doce juegos, representantes, cartas, pausas/recargas, puntuaciones/robos/retos y premiación.
- Navegador: **37 casos intentados, 0 aprobados y 37 bloqueados en el arranque**. En esta ejecución `/usr/bin/chromium` existe como lanzador, pero falta `/usr/lib/chromium/chromium`; el ejecutable de Playwright tampoco está instalado. Registro `evidencia/ensayo-windows/navegador.txt`. No se adoptó el bloqueo antiguo de permisos como causa de esta nueva ejecución y no se declara una revisión visual nueva.
- La integración base incluye capturas y un recorrido anterior de 14 rondas; se conservan como evidencia heredada, no se atribuyen a esta ejecución ni al hardware del usuario.
- No hay Windows, cmd.exe ni PowerShell disponibles en el entorno de ejecución Linux. La ejecución nativa del `.bat`, la regla del firewall, la salida HDMI y el control Android físico están **pendientes**. Los tests Python y de HTTP no certifican esos dispositivos ni la red doméstica.

El paquete está preparado para que el usuario realice el ensayo sin modificar código ni escribir comandos de arranque. Su aceptación física requiere ejecutar la lista de la guía en Windows/TV/Android y conservar cualquier error observado.

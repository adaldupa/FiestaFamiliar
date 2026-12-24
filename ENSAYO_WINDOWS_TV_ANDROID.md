# Ensayo Windows + HDMI + Android

La rama `ajuste/manos-por-turnos` incluye el arranque con QR y los cambios del ensayo familiar. Conserva la integración de Work y Codex.

## Inicio privado del conductor

Al iniciar, Windows abre la TV en el navegador y muestra el QR en una ventana independiente de Python. El QR se genera en memoria con la biblioteca incluida [qrcodegen 1.8.0 de Project Nayuki](https://pypi.org/project/qrcodegen/1.8.0/) (licencia MIT). La ventana utiliza Tkinter, incluido en la instalación estándar de Python para Windows. Si no está disponible, la consola mantiene el acceso manual.

El servidor es `servidor_local.py`, HTTP + sincronización LAN por consultas periódicas. Usa Python y su biblioteca estándar. **No requiere Node.js, npm, paquetes pip, cuentas, nube ni otro servicio para jugar.** Node/Playwright se usan únicamente para desarrollar y probar.

El servidor escucha en `0.0.0.0:8080`. La TV y Android usan la misma instancia y el mismo archivo de sesión. Los enlaces GitHub sirven para descargar el código, no son el servidor de la partida.

## Requisitos

- Computadora Windows que pueda ejecutar Python 3.10 o posterior y un navegador compatible con módulos JavaScript (Edge/Chrome actuales).
- Salida HDMI, cable HDMI y televisión; resolución suficiente para leer el escenario. No se ha certificado una memoria RAM o CPU mínima en hardware real.
- Wi-Fi compartida sin aislamiento entre dispositivos, puerto TCP 8080 libre y carpeta local con permiso de escritura. Evitar ejecutar desde el ZIP, una carpeta temporal o una unidad de solo lectura.
- Python instalado una sola vez desde https://www.python.org/downloads/windows/. Activar el lanzador `py` o la opción Add Python to PATH. El `.bat` informa si falta.
- No hacen falta permisos de administrador para iniciar la aplicación. La configuración opcional del firewall sí los requiere.

## Descargar: una sola vez

1. Abrir https://github.com/adaldupa/FiestaFamiliar/tree/ajuste/manos-por-turnos.
2. Pulsar **Code → Download ZIP**, extraer TODO en una carpeta permanente, por ejemplo dentro de Documentos. No ejecutar desde la vista comprimida.
3. Si existía una sesión LAN en otra copia del proyecto, conservar su carpeta original. El inicio asistido utiliza la misma carpeta de datos predeterminada del servidor, `.datos-locales`, junto al proyecto. Para trasladarla, detener el servidor y copiar la carpeta completa a la nueva copia **solo si el destino no tiene datos**, o utilizar exportar/importar desde el conductor. No sobrescribir un destino con otra partida.
4. Conservar también los respaldos exportados. Una sesión que estaba únicamente en el navegador de otra computadora no se copia al descargar GitHub: hay que exportarla/importarla expresamente.

## Encendido durante la fiesta

1. Conectar Windows a la TV por HDMI. Pulsar **Windows + P → Extender**. Configura la pantalla de la computadora como principal antes de iniciar. No usar Duplicar: proyectaría también el panel privado o la consola.
2. Conectar Windows y Android a la misma Wi-Fi doméstica. En Windows, marcar esa red como **Privada** únicamente si es una red de confianza.
3. Hacer doble clic en **INICIAR_CONCURSO.bat**. No escribir comandos. Comprueba Python y archivos, inicia el servidor y verifica `/api/status` antes de abrir el navegador. Mantener la consola en la computadora, fuera de la TV.
4. Deja la consola y la ventana **Acceso privado** en la computadora. Mueve solo la ventana del navegador con `publico.html` a la TV y pulsa **F11**.
5. Con la cámara del celular del conductor, escanea el QR y abre el enlace en el navegador. Se carga el panel con la sesión del servidor sin escribir la IP ni la clave. Si Windows detectó varias redes, selecciona en la ventana del QR la dirección de la Wi-Fi compartida y vuelve a escanear.
6. Pulsa **Cerrar QR y seguir jugando**. La consola debe permanecer abierta. Puedes minimizar la ventana del QR si necesitas volver a escanearlo. Quien tenga el QR podrá acceder al panel desde la red hasta que detengas el servidor. Cada arranque genera un QR nuevo. No lo fotografíes ni lo compartas.
7. Si falla la cámara o no aparece el QR, abre la dirección **CONDUCTOR ANDROID** de la consola en el celular y escribe el **CÓDIGO PRIVADO** de esa misma consola. No uses localhost en el celular.
8. En Android, ir a Inicio y seleccionar la reunión guardada o crear un evento claramente identificado como ENSAYO. Si un evento antiguo conserva fichas anteriores, entre rondas usar **Aplicar correcciones a futuras rondas**. Las rondas ya creadas no se convierten a mitad de ejecución.
9. Confirmar que nombre de evento, equipos, ronda y marcador coincidan. Pausar/reanudar un cronómetro desde el celular y comprobar el cambio en TV antes de iniciar el concurso.

El archivo antiguo `INICIAR_WIFI.bat` redirige al nuevo lanzador para no mantener dos procedimientos distintos. El generador funciona sin Internet. El QR abre una ruta privada y temporal de la computadora. El servidor dirige al navegador al panel con una clave temporal que se elimina de la barra de direcciones. La pestaña mantiene el acceso al recargar. El código manual de la consola sigue siendo válido y se conserva con la carpeta de datos.

## Si Android no conecta

- **Si aparece el formulario después de escanear**, abre el enlace completo del QR actual directamente en el navegador del celular. Evita copiar la dirección desde una vista previa que ya abrió el panel. Si reiniciaste la computadora o el servidor, escanea el QR nuevo.
- **Si ya están jugando**, puedes ingresar el texto que aparece después de **CODIGO PRIVADO DEL CONDUCTOR** en la consola de Windows y pulsar **Conectar sesión**. No hace falta crear otra reunión. Mantén el QR y el código fuera de la TV.
- En la consola hay un enlace **Prueba de conexión desde Android**, terminado en `/api/status`. Abrirlo en Android: debe verse un JSON con `mode: lan`. No contiene el código privado. Si no abre, el problema es red/firewall, antes del juego.
- Si Windows pregunta por acceso de Python en el firewall, permitirlo solo en la red privada de confianza. No marcar redes públicas.
- Si continúa bloqueado, clic derecho en **CONFIGURAR_FIREWALL.bat → Ejecutar como administrador**. Crea una regla de entrada para el ejecutable real de Python, **solo TCP 8080, perfil Privado y LocalSubnet**. Defender y el firewall permanecen activos. No cambia automáticamente el perfil de red ni instala servicios. Si ya existe la regla, no la reemplaza; si se cambió la instalación de Python, revisarla en Firewall de Windows.
- No usar una Wi-Fi de invitados con aislamiento de clientes/AP isolation. Cambiar ambos dispositivos a la red principal de confianza o desactivar ese aislamiento únicamente en la red de ensayo, desde el router. Si no se administra el router, utilizar otra red que permita comunicación local. No configurar reenvío de puertos a Internet.
- Desactivar temporalmente una VPN únicamente si impide acceso a la LAN, o habilitar su opción de permitir red local. No desactivar la protección completa de Windows.
- Si el puerto está ocupado, cerrar la otra consola del concurso o la aplicación que usa el puerto 8080 y volver a abrir el `.bat`. El lanzador no elige otro puerto silenciosamente ni inicia otra partida con datos nuevos.

## Privacidad y operación

Solo `publico.html` debe estar en la pantalla HDMI. El código de control y la consola son privados; no proyectarlos ni compartirlos con participantes. Actor, Tararea y las otras consignas privadas no deben verse en TV. Sonido y Palabras prohibidas muestran la tarjeta al equipo; el representante se coloca de espaldas.

Dirigir desde Android; no editar a la vez desde otra pestaña de conductor. La computadora debe permanecer encendida y sin suspensión durante la fiesta. Reducir la suspensión temporalmente mediante Configuración de energía; restaurarla al terminar. Mantener la consola abierta.

## Recarga, corte y funcionamiento sin Internet

La sesión LAN se guarda en disco por el servidor. Recargar no debe volver a sortear ni duplicar puntuaciones. Si se cierra el servidor o se reinicia Windows, abrir **el mismo `.bat` desde la misma carpeta**, recuperar la Wi-Fi y volver a cargar TV/Android; la IP puede cambiar tras reiniciar el router y debe usarse la dirección recién mostrada.

Los recursos, bancos, fuentes e imágenes están incluidos. Con Python ya instalado y el proyecto completo, se puede jugar sin acceso a Internet mientras el servidor y la red local sigan funcionando. No apagar el router. En Android por HTTP/IP el service worker puede no estar disponible: no se depende de una instalación PWA ni se promete controlar el concurso si el servidor está apagado.

Antes de ensayar interrupciones, pausar y exportar respaldo. Desconectar/reconectar Wi-Fi de Android, recargar y verificar misma ronda/cartas/puntos. Después detener con Ctrl+C y reiniciar el `.bat`; comprobar que la confirmación ya registrada no se aplica dos veces. Si aparece error de sesión dañada o permisos, **no borrar los datos**: conservar la carpeta y el mensaje exacto. Si el evento real no aparece, comprobar que se inició desde su carpeta o importar el respaldo expresamente.

## Lista de aceptación física (pendiente)

- Abrir TV pública en HDMI y conductor privado en Android; mismo evento y marcador.
- Ruleta, representantes, tarjetas públicas/privadas y lectura a distancia.
- Turnos Actor/Tararea, cronómetros, pausas, aciertos e infracciones.
- Roba: seis cartas, propietarios, revelación simultánea, robos y desafíos.
- Resultados, actualización única del marcador, recarga y reinicio.
- Finalización y ceremonia de premiación.

Las capturas integradas de `evidencia/integracion-work-codex/` son evidencia de la revisión anterior, no de tu equipo. Las pruebas y bloqueos de esta preparación están en `evidencia/ensayo-windows/`. La ejecución del `.bat`, PowerShell, firewall, HDMI y Android físicos debe validarse en Windows: este entorno de trabajo es Linux.

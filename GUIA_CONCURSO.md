# Demostración · ruleta y rondas 2C.1

## Ejecutar sin reemplazar datos

En la carpeta del proyecto ejecuta `python3 servidor_local.py` (Windows: `py servidor_local.py`). Continúa con el mismo perfil y carpeta de datos que utilizabas. No borres almacenamiento ni vuelvas a importar la Biblioteca. Exporta un respaldo desde Inicio antes del ensayo. Recarga una segunda vez si había una caché anterior.

La terminal indica el enlace de conductor para el celular y el enlace público de TV. Usa la misma Wi-Fi local. El código privado se introduce únicamente en el conductor. No proyectes esa página. Mantén encendida la computadora anfitriona.

Para un ensayo independiente puedes usar `python3 servidor_local.py --port 8093 --data-dir .datos-demo-2c1`; esta carpeta empieza separada de tu partida. No necesitas importar fichas en la sesión existente. Las pruebas automáticas generan sus propios datos ficticios sin tocar tu sesión.

## Recorrido verificable

[Inicio en el celular](evidencia/navegacion/inicio-equipos-listos.png) · [Primera ruleta](evidencia/navegacion/inicio-primera-ruleta.png)

1. Si ves **Continuar sesión**, pulsa ese botón para retomar la partida. Si aún faltan equipos, revisa **Participantes** y confírmalos en **Equipos**.
2. Cuando veas **Listos para iniciar**, marca **Acepto las reglas del concurso** y pulsa **Iniciar concurso** desde **Inicio** o **Concurso**. Si deseas cambiar la selección, abre antes **Personalizar nombre, juegos y reglas**. Roba y Gana permanece incluido.
3. Pulsa **Girar ruleta**. Puedes dejar la semilla tal como está. En la versión actual el giro dura cinco segundos. El celular y la TV siguen el mismo sorteo. Si la rueda aparece quieta, revisa **Inicio → TV, sonido y movimiento → Reducir movimiento** y la preferencia de movimiento del dispositivo.
4. Cuando termine el giro, pulsa **Revelar resultado**. Si recargas el conductor o la TV, se conserva la ronda.
5. Pulsa Presentar instrucciones, confirma representantes (o hazlo antes de revelar si así configuraste el evento) y revisa materiales y pasos públicos. La TV recibe únicamente información pública.
6. Si aparece **Motor pendiente de integración**, avanza hasta la preparación y su estado de ejecución pendiente. No hay captura de resultados ni puntos para esa dinámica. Recarga ambas pantallas: conservan el estado.
7. Para continuar sin jugar ese motor, usa el cierre sin resultados. Requiere confirmación explícita y motivo. El historial conserva el cierre; no registra ceros ficticios ni aplica puntos. Luego pasa a Siguiente ronda.
8. Si elegiste expresamente una revisión con motor operativo de puntos fijos/manual (por ejemplo la revisión original del actor), prepara sus turnos, inicia, pausa, reanuda y finaliza el reloj. Captura resultados reales, revisa y confirma. La asignación se aplica una vez. Las tarjetas privadas siguen reservadas al conductor.
9. Usa los controles de pantalla pública para mostrar Clasificación y volver al estado de la ronda. Cambiar secciones no reinicia el reloj. Resultados conserva el historial y las correcciones previas.

Los juegos completados solo reaparecen si su ficha permite repetición o hay autorización expresa. Los omitidos ordinarios deben reintroducirse. **Roba y Gana** entra al sorteo tras completar tres retos ordinarios en la versión de remontada. Los retos omitidos o cerrados sin resultados no cuentan. La regla de ventaja también espera esos tres retos. Si se acaban antes los juegos de una lista corta, el conductor puede autorizar una ronda extra. Una reunión exclusiva de Roba y Gana permite jugarlo directamente.

## Ejecutar las pruebas

`npm test` ejecuta dominio y servidor sin dependencias adicionales. Para navegador instala las herramientas opcionales indicadas en README y ejecuta `npm run test:navigation`, `npm run test:library` y `npm run test:rounds`. Puedes definir `CHROMIUM_PATH` si usas Chromium propio. Las pruebas levantan servidores aislados y generan sus propias sesiones.

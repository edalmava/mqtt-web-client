# MQTT Web Client

**Versión 1.2.0** · [Registro de cambios](CHANGELOG.md)

Aplicación web en español para monitorizar sensores MQTT en tiempo real. Permite suscribirse a un filtro de tópicos, ver los mensajes en una consola y graficar mediciones numéricas por tópico, sensor y variable.

El navegador se conecta directamente al broker mediante MQTT.js sobre WebSocket. Express sirve la aplicación web y Chart.js dibuja la gráfica. El broker se configura por separado.

## Requisitos

- Node.js 20.x desde 20.19.0, o 22.12.0 en adelante.
- pnpm.
- Un broker MQTT con un puerto WebSocket habilitado y accesible desde el navegador. Un puerto que solo admita MQTT sobre TCP no sirve para este cliente.

## Inicio rápido

Desde la raíz del proyecto, instala las dependencias e inicia el servidor con recarga automática.

```sh
pnpm install
pnpm dev
```

Abre [http://localhost:3000](http://localhost:3000). Puedes cambiar el puerto del servidor web mediante la variable de entorno `PORT`. El puerto del broker se configura en el formulario.

Si aún no tienes un broker o un sensor, sigue la [guía de primera lectura con Mosquitto](docs/primeros-pasos.md). Incluye una configuración local y comandos para publicar desde PowerShell, Linux o macOS.

## Conexión y primera lectura

1. Pega la URL WebSocket de tu broker en **Servidor**. Al salir del campo o pulsar **Conectar**, la aplicación reparte los datos entre los campos. La tabla muestra el resultado para `wss://broker.ejemplo.com:8084/mqtt`.
2. Introduce las credenciales en **Usuario** y **Contraseña** si el broker las requiere. Deja **Client ID** vacío para generar un identificador automáticamente, incluso si accedes por HTTP desde la red local.
3. Escribe un tópico o filtro de suscripción, por ejemplo `demo/sensores/#`, y selecciona el QoS solicitado.
4. Pulsa **Conectar** y confirma en la consola que aparece **Suscrito**. El estado **Conectado** solo confirma la conexión al broker.
5. Publica una medición desde un sensor u otro cliente MQTT en un tópico que coincida con el filtro, por ejemplo `demo/sensores/sala`.

| Campo | Valor de ejemplo |
| --- | --- |
| Protocolo | `wss` |
| Servidor | `broker.ejemplo.com` |
| Puerto | `8084` |
| Ruta | `/mqtt` |
| Tópico | `demo/sensores/#` |
| QoS | `0` (también admite `1` y `2`) |

Si escribes solo el host, configura los demás campos manualmente. Una URL con protocolo y sin puerto usa `80` para `ws` o `443` para `wss`. Si omites la ruta, se conserva la que figura en el formulario (inicialmente `/mqtt`). Usa `wss` si sirves la aplicación por HTTPS.

El cliente usa MQTT 3.1.1 con sesión limpia. Si pierde la conexión, reintenta cada 5 segundos y vuelve a suscribirse al conectar. Pulsa **Desconectar** para cancelar los reintentos o cambiar el filtro. Si aparece **Conexión rechazada**, revisa las credenciales y los permisos antes de pulsar **Conectar** de nuevo.

## Panel de monitorización

En escritorio, configura la conexión a la izquierda y consulta la gráfica y la consola a la derecha. En móvil, desplázate hacia abajo para ver los paneles. La cabecera muestra el estado de la conexión.

Los indicadores muestran el total de mensajes recibidos desde que abriste la página o limpiaste la gráfica, el número de series y la hora local de la última recepción. El total incluye mensajes sin valores numéricos. Al pulsar **Limpiar** en la gráfica se borran los puntos y las series, el contador vuelve a cero y la última recepción vuelve a mostrar «—». La suscripción sigue activa.

## Perfiles de conexión

1. Completa el formulario, incluido el tópico. Pulsa el icono de disquete **Guardar perfil**, escribe un nombre y pulsa **Guardar**. Puedes hacerlo antes de conectarte.
2. Selecciona un perfil para recuperar el protocolo, servidor, puerto, ruta, usuario, Client ID, tópico y QoS. Si dejaste el Client ID vacío, se generará uno en cada nueva conexión. Introduce la contraseña si corresponde y pulsa **Conectar**.
3. Para actualizar un perfil, guarda con el mismo nombre y confirma la sustitución. Otro nombre crea una copia. **Eliminar** pide confirmación y conserva los valores en pantalla.

Desconéctate antes de cambiar de perfil. **Nueva conexión** restablece el formulario. Los perfiles se guardan en el almacenamiento local del navegador para la dirección de la aplicación (protocolo, host y puerto). Borrar los datos del sitio también elimina los perfiles. La aplicación excluye el campo de contraseña. Evita incluir secretos en la ruta o en otros campos guardados.

## Formato de los mensajes

Un número suelto como `23.5` crea una serie llamada `valor` para el tópico recibido. Para enviar varias mediciones en un mensaje, usa un objeto JSON con campos numéricos en el primer nivel.

```json
{
  "sensor_id": "sala-01",
  "timestamp": "2026-12-04T15:30:00Z",
  "temperatura": 23.5,
  "humedad": 61
}
```

- Cada campo numérico es una serie, separada por tópico y por `sensor_id`.
- `sensor_id` (texto o número) y `timestamp` (texto con una fecha, preferiblemente ISO 8601) son opcionales. Sin `timestamp` se usa la hora de llegada.
- Los puntos se dibujan en orden de llegada.
- No se grafican los números enviados como texto (`"23.5"` dentro del JSON) ni los objetos anidados.

La gráfica comparte una ventana de **60 mensajes con mediciones** entre todos los sensores. Las series sin datos en esa ventana desaparecen. La consola conserva las últimas **500 entradas** y muestra hasta 200 caracteres de cada mensaje. La gráfica procesa el mensaje completo. Ambas vistas se reinician al recargar la página.

## Historial local con IndexedDB

Por defecto, **Guardar mensajes** registra los últimos **5.000 mensajes recibidos** entre todas las conexiones de este sitio. Al alcanzar el límite, cada mensaje nuevo reemplaza al más antiguo. Se guardan la hora de recepción, el host y puerto del broker, el tópico y el contenido completo interpretado como texto UTF-8, incluso cuando no se puede graficar.

- Abre **Historial** debajo de la consola para consultar los mensajes sin conectarte al broker. Usa el filtro por tópico y los botones de navegación para recorrer páginas de 20 mensajes, del más reciente al más antiguo.
- Desmarca **Guardar mensajes** para pausar el registro sin interrumpir la conexión. El navegador recuerda esta elección. Los mensajes recibidos durante la pausa siguen apareciendo en la consola.
- **Limpiar** la gráfica o la consola conserva el historial. **Borrar todo** pide confirmación y elimina los mensajes de todos los brokers y tópicos, incluso si hay un filtro activo. Los perfiles se conservan.

El historial pertenece al navegador y al origen de la aplicación (protocolo, host y puerto). Se pierde si borras los datos del sitio. Si los mensajes contienen información sensible, desactiva el registro antes de conectar. Si IndexedDB falla o se agota el espacio, la aplicación muestra un aviso y permite seguir usando MQTT.

## Compilación y ejecución

Para servir la versión compilada desde la raíz del proyecto, ejecuta los siguientes comandos después de instalar las dependencias.

```sh
pnpm build
pnpm start
```

Vite genera los archivos en `dist/` y Express los sirve en el puerto configurado con `PORT` (3000 por defecto). Detén primero `pnpm dev` si usa el mismo puerto. Vuelve a ejecutar `pnpm build` después de cambiar el código del cliente.

## Estructura

```text
index.html       Formulario, gráfica y consola
src/main.js      Conexión MQTT y lógica de la interfaz
src/perfiles.js  Gestión de perfiles en el navegador
src/historial.js Registro y consulta de mensajes en IndexedDB
src/style.css    Estilos
server.js        Servidor Express (desarrollo y producción)
vite.config.js   Configuración de Vite
```

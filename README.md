# MQTT Web Client

Aplicación web en español para monitorizar sensores MQTT en tiempo real. Permite suscribirse a un filtro de tópicos, ver los mensajes en una consola y graficar mediciones numéricas por tópico, sensor y variable.

El navegador se conecta directamente al broker mediante MQTT.js sobre WebSocket. Express sirve la aplicación web y Chart.js dibuja la gráfica. El broker se configura por separado.

## Requisitos

- Node.js 20.x desde 20.19.0, o 22.12.0 en adelante.
- pnpm.
- Un broker MQTT con un puerto WebSocket habilitado y accesible desde el navegador. Un puerto que solo admita MQTT sobre TCP no sirve para este cliente.

## Desarrollo local

Desde la raíz del proyecto, instala las dependencias e inicia el servidor con recarga automática.

```sh
pnpm install
pnpm dev
```

Abre [http://localhost:3000](http://localhost:3000). Puedes cambiar el puerto del servidor web mediante la variable de entorno `PORT`. El puerto del broker se configura en el formulario.

## Conexión y primera lectura

1. Introduce los datos del endpoint WebSocket de tu broker. Si la dirección es `wss://broker.ejemplo.com:8084/mqtt`, distribuye sus componentes como se indica en la tabla.
2. Completa el usuario y la contraseña si el broker los requiere. Puedes dejar el **Client ID** vacío para generarlo automáticamente en localhost o HTTPS. Si accedes por HTTP desde otra máquina de la red, introduce un identificador único manualmente.
3. Pulsa **Conectar** y confirma en la consola que aparece **Suscrito**. El estado **Conectado** solo confirma la conexión al broker.
4. Publica una medición desde un sensor u otro cliente MQTT en un tópico que coincida con el filtro, por ejemplo `demo/sensores/sala`.

| Campo | Valor de ejemplo |
| --- | --- |
| Protocolo | `wss` |
| Servidor | `broker.ejemplo.com` |
| Puerto | `8084` |
| Ruta | `/mqtt` |
| Tópico | `demo/sensores/#` |
| QoS | `0` (también admite `1` y `2`) |

El campo **Servidor** solo conserva el nombre del host. Si pegas una URL completa, debes configurar también el protocolo, el puerto y la ruta en sus respectivos campos. Usa `wss` si sirves la aplicación por HTTPS.

El cliente usa MQTT 3.1.1 con sesión limpia. Si se pierde la conexión, intenta reconectarse cada 5 segundos. Pulsa **Desconectar** para detener los reintentos o cambiar la configuración.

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

Este mensaje genera dos series, una de temperatura y otra de humedad.

- `sensor_id` es opcional. Si es una cadena, distingue sensores que publican en el mismo tópico.
- `timestamp` es opcional. Si contiene una fecha válida en texto, la gráfica muestra la hora local correspondiente. En caso contrario, usa la hora de recepción.
- Los números entre comillas y los campos anidados no se grafican. Los mensajes sin mediciones válidas se muestran en la consola junto con una advertencia.

## Alcance de la versión 1.0.0

- La interfaz permite recibir mensajes con un filtro de suscripción por conexión, incluidos comodines como `+` y `#`. Para publicar se necesita otro cliente.
- La gráfica conserva los últimos **60 mensajes con datos numéricos** entre todos los sensores. Cada mensaje ocupa una posición, independientemente del tiempo transcurrido entre lecturas.
- La consola conserva hasta **500 entradas** y muestra los primeros 200 caracteres de cada mensaje recibido. La gráfica procesa el contenido completo.
- La gráfica y la consola se pueden limpiar por separado. Los datos se mantienen en memoria y se pierden al recargar la página.

## Compilación y ejecución en producción

```sh
pnpm build
pnpm start
```

Vite genera los archivos estáticos en `dist/`. Express sirve esa carpeta en el puerto indicado por `PORT` o en el 3000 por defecto. Después de modificar el código fuente, vuelve a compilar para actualizar la versión servida.

## Verificación y pendientes

Se verificaron la compilación y el flujo de conexión, suscripción con comodín, recepción de JSON, actualización de la gráfica y desconexión en Chromium con Mosquitto local sobre `ws` y QoS 0.

Quedan por validar WSS, autenticación, QoS 1 y 2 y reconexión automática. El repositorio aún no incluye pruebas automatizadas. El comando `pnpm simular` está declarado en `package.json`, pero falta `scripts/simulador.js`.

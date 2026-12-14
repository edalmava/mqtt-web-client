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

- Cada campo numérico es una serie, separada por tópico y por `sensor_id`.
- `sensor_id` (texto o número) y `timestamp` (texto con una fecha, preferiblemente ISO 8601) son opcionales. Sin `timestamp` se usa la hora de llegada.
- Los puntos se dibujan en orden de llegada.
- No se grafican los números enviados como texto (`"23.5"` dentro del JSON) ni los objetos anidados.

La gráfica conserva los últimos 60 mensajes graficados y la consola las últimas 500 líneas. Una serie sin datos entre esos 60 mensajes se quita de la gráfica.

## Probar con Mosquitto en local

Crea un archivo `mosquitto.conf`:

```conf
# MQTT por TCP, para publicar desde la terminal
listener 1883 127.0.0.1

# MQTT por WebSocket, para el navegador
listener 9001
protocol websockets

# Sin autenticación: solo para pruebas
allow_anonymous true
```

Inicia el broker:

```bash
mosquitto -c mosquitto.conf -v
```

En la aplicación escribe `ws://localhost:9001` en Servidor, `demo/sensores` en Tópico y pulsa **Conectar**. Después publica un mensaje desde otra terminal:

```bash
mosquitto_pub -h 127.0.0.1 -t demo/sensores -m '{"sensor_id":"sala","temperatura":23.5,"humedad":61}'
```

Las comillas de este comando son para Linux y macOS.

Para exigir usuario y contraseña, crea el archivo de claves:

```bash
mosquitto_passwd -c claves.txt mi_usuario
```

y reemplaza `allow_anonymous true` por:

```conf
allow_anonymous false
password_file claves.txt
```

Al publicar, agrega `-u mi_usuario -P mi_clave`. No subas `claves.txt` al repositorio.

## Estructura

```text
index.html       Formulario, gráfica y consola
src/main.js      Conexión MQTT y lógica de la interfaz
src/style.css    Estilos
server.js        Servidor Express (desarrollo y producción)
vite.config.js   Configuración de Vite
```

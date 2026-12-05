# Cliente Web MQTT

Aplicación web para conectarse a un broker MQTT por WebSocket, suscribirse a un tópico y ver los mensajes en una gráfica en tiempo real y en una consola.

Usa [MQTT.js](https://github.com/mqttjs/MQTT.js), [Chart.js](https://www.chartjs.org/), Express y Vite.

## Requisitos

- Node.js 20.19 o superior (rama 20), o 22.12 o superior
- [pnpm](https://pnpm.io/)
- Un broker MQTT con WebSocket habilitado

## Instalación y ejecución

```bash
git clone https://github.com/edalmava/mqtt-web-client.git
cd mqtt-web-client
pnpm install
```

Desarrollo, con recarga en caliente:

```bash
pnpm dev
```

Producción:

```bash
pnpm build
pnpm start
```

La aplicación queda en <http://localhost:3000>. El puerto se cambia con la variable de entorno `PORT`:

```bash
PORT=8080 pnpm start
```

El servidor acepta conexiones desde otros equipos de la red, si el cortafuegos lo permite.

## Configurar la conexión

El navegador se conecta directamente al broker; el servidor de Express solo entrega la página.

| Campo | Descripción | Valor inicial |
|---|---|---|
| Protocolo | `wss` (cifrado) o `ws` | `wss` |
| Servidor | Nombre o IP del broker. Obligatorio | |
| Puerto | Puerto WebSocket del broker. Obligatorio | `443` |
| Ruta | Ruta del WebSocket | `/mqtt` |
| Usuario y Contraseña | Solo si el broker los exige | |
| Client ID | Si se deja vacío, se genera uno (`web-xxxxxxxx`) | |
| Tópico | Tópico de suscripción; admite los comodines `+` y `#`. Obligatorio | |
| QoS | 0, 1 o 2 | `0` |

En **Servidor** también se puede pegar una URL completa, como `ws://192.168.1.10:9001/mqtt`: sus partes se reparten en los demás campos. Si la URL no tiene ruta, se conserva la del campo Ruta.

Consideraciones:

- Con `ws`, el usuario, la contraseña y los mensajes viajan sin cifrar. Úsalo solo en redes de confianza.
- Si la página se sirve por HTTPS, el navegador exige `wss`.
- La aplicación usa MQTT 3.1.1 con sesión limpia.
- Si la conexión se cae, se reintenta cada 5 segundos. Si el broker la rechaza (por ejemplo, por una contraseña incorrecta), no se reintenta.

## Formato de los mensajes

Se grafican los valores numéricos. El payload puede ser un número suelto:

```text
23.5
```

o un objeto JSON:

```json
{
  "sensor_id": "sala",
  "timestamp": "2026-01-15T14:30:00-05:00",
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

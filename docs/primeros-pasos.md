# Primera lectura con Mosquitto

Esta prueba permite ver dos mediciones en la gráfica sin conectar sensores físicos. Necesitas las [dependencias del proyecto](../README.md#requisitos), Mosquitto con soporte WebSocket y el comando `mosquitto_pub`. Ejecuta los comandos desde la raíz del repositorio, en el mismo equipo donde abrirás el navegador.

## 1. Inicia el broker

En la primera terminal ejecuta el broker con la [configuración local incluida](mosquitto-local.conf).

```sh
mosquitto -c docs/mosquitto-local.conf -v
```

La configuración permite conexiones anónimas en `127.0.0.1`. Úsala solo para pruebas locales. Mantén esta terminal abierta para ver los registros del broker.

| Puerto | Quién lo usa | Función |
| --- | --- | --- |
| 1883 | `mosquitto_pub` | Publicar mensajes MQTT por TCP |
| 9001 | Cliente web | Suscribirse por WebSocket |
| 3000 | Navegador | Cargar la aplicación desde Express |

## 2. Conecta el cliente web

En otra terminal ejecuta `pnpm dev` si la aplicación aún no está en marcha. Abre [http://localhost:3000](http://localhost:3000) y completa el formulario.

1. Pega `ws://127.0.0.1:9001/mqtt` en **Servidor**. Al salir del campo, comprueba que el protocolo sea `ws` y el puerto sea `9001`.
2. Deja vacíos **Usuario**, **Contraseña** y **Client ID**.
3. Escribe `demo/sensores/#` en **Tópico**, selecciona QoS `0` y pulsa **Conectar**.
4. Espera a ver `Suscrito a "demo/sensores/#" (QoS 0).` en la consola.

## 3. Publica una medición

En una tercera terminal ejecuta el comando correspondiente a tu entorno. El filtro `demo/sensores/#` incluye el tópico concreto `demo/sensores/sala`.

**PowerShell**

```powershell
'{"sensor_id":"sala","temperatura":23.5,"humedad":61}' | mosquitto_pub -h 127.0.0.1 -t demo/sensores/sala -s
```

**Bash o Zsh en Linux y macOS**

```sh
mosquitto_pub -h 127.0.0.1 -t demo/sensores/sala -m '{"sensor_id":"sala","temperatura":23.5,"humedad":61}'
```

La consola debe mostrar el tópico y el JSON. La gráfica debe mostrar un punto de temperatura y otro de humedad. Repite el comando con otros valores para ver cómo se trazan las líneas.

Pulsa **Limpiar** en la gráfica. Comprueba que **Mensajes** y **Series** vuelvan a cero y que **Última recepción** muestre «—». Publica otra vez el mismo JSON sin reconectar. Debes ver un mensaje, dos series y la nueva hora de recepción.

Para comprobar la reconexión, detén el broker con `Ctrl+C`, vuelve a iniciarlo y espera hasta que aparezca **Suscrito** de nuevo. Publica otra medición. Al terminar, pulsa **Desconectar** y detén los procesos de las dos primeras terminales con `Ctrl+C`.

## Prueba opcional con usuario y contraseña

Guarda una copia de la configuración y el archivo de contraseñas fuera del repositorio. Desde esa carpeta, crea un archivo de contraseñas nuevo con el siguiente comando. La opción `-c` sobrescribe el archivo si ya existe.

```sh
mosquitto_passwd -c claves.txt mi_usuario
```

En la copia de la configuración, sustituye `allow_anonymous true` por estas dos líneas.

```conf
allow_anonymous false
password_file claves.txt
```

Detén el broker anterior y ejecuta `mosquitto -c mosquitto-local.conf -v` desde esa carpeta. Introduce el usuario y la contraseña en el formulario. Para publicar, añade `-u mi_usuario -P "CLAVE_DE_PRUEBA"` al comando de `mosquitto_pub`, sustituyendo el ejemplo por la clave local. Usa una clave exclusiva para la prueba porque el comando puede quedar en el historial de la terminal.

## Si no aparecen datos

| Síntoma | Qué revisar |
| --- | --- |
| Mosquitto indica que el puerto está ocupado | Comprueba si ya hay un servicio Mosquitto en ejecución. Si cambias un puerto en la configuración, actualiza también el formulario o el comando de publicación correspondiente. |
| El estado sigue en **Reconectando…** | Verifica que el broker esté activo y que el formulario use `ws` y el puerto WebSocket `9001`. |
| Aparece **Conexión rechazada** | Revisa las credenciales y los permisos del broker. Pulsa **Conectar** para volver a intentarlo. |
| Hay suscripción pero no llegan mensajes | Publica después de suscribirte y comprueba que el tópico coincida con el filtro. |
| El mensaje aparece en la consola pero no en la gráfica | Revisa el [formato de los mensajes](../README.md#formato-de-los-mensajes). Envía valores numéricos sin comillas en el primer nivel del JSON. |

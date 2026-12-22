# MQTT Web Client

Estas instrucciones se aplican a todo el repositorio. Mantén la interfaz y la documentación en español.

## Entorno y comandos

Ejecuta los comandos desde la raíz con pnpm y una versión de Node.js compatible con `^20.19.0 || >=22.12.0`.

- `pnpm install --frozen-lockfile` instala las dependencias fijadas. Si cambias dependencias, usa pnpm y revisa también `pnpm-lock.yaml`.
- `pnpm dev` inicia Express con Vite y recarga automática en `http://localhost:3000`.
- `pnpm build` genera `dist/`. Edita los archivos fuente y deja fuera del control de versiones los archivos generados.
- `pnpm start` sirve la última compilación. Detén el servidor de desarrollo si usa el mismo puerto. La variable `PORT` configura el servidor web y el formulario configura el broker.

## Dónde hacer cambios

- `server.js` sirve la aplicación. El navegador se conecta directamente al broker mediante MQTT.js sobre WebSocket (`ws` o `wss`). Usa `wss` cuando la página se sirva por HTTPS.
- `index.html` y `src/style.css` definen la interfaz. Al cambiar un identificador o el nombre de un campo, revisa los selectores y las referencias a `formulario.elements` en `src/`.
- `src/main.js` gestiona la conexión, la suscripción, la consola y Chart.js. Distingue la conexión al broker de la confirmación de la suscripción. Conserva la suscripción al reconectar y cancela los reintentos al desconectar manualmente.
- `src/perfiles.js` guarda perfiles en `localStorage`. Mantén la lista explícita de campos permitidos, excluye la contraseña y conserva vacío el Client ID automático.
- `src/historial.js` guarda hasta 5.000 mensajes en IndexedDB. Mantén la escritura y la eliminación de registros antiguos en la misma transacción. Un fallo del almacenamiento debe permitir que MQTT siga funcionando.

## Convenciones

- Usa módulos ES, dos espacios de sangría, comillas simples y punto y coma en JavaScript. Sigue los nombres en español del código cercano.
- Trata tópicos, mensajes y nombres de perfiles como texto no confiable. Usa `textContent` o nodos de texto para mostrarlos. Evita incluir credenciales en registros, ejemplos o capturas.
- Si cambia el comportamiento visible, revisa `README.md` y actualiza [la guía de primera lectura](docs/primeros-pasos.md) si afecta al ejemplo.

## Verificación según el cambio

El proyecto carece de scripts de pruebas y lint. Para cambios de código, ejecuta `pnpm build` y comprueba los flujos afectados. Indica qué verificaste y qué quedó pendiente.

- **MQTT y gráfica**. Sigue la guía con Mosquitto local. Usa `ws://127.0.0.1:9001/mqtt` en el navegador y el puerto TCP 1883 para publicar. Espera la confirmación de suscripción a `demo/sensores/#`. Publica el JSON del ejemplo en `demo/sensores/sala` y verifica un mensaje en la consola y dos series en la gráfica. Un texto sin números debe aumentar el contador sin crear series.
- **Perfiles**. Guarda y vuelve a cargar un perfil de prueba. Comprueba que la contraseña queda vacía y que la clave del perfil en `localStorage` excluye ese campo.
- **Historial**. Recarga la página y consulta los mensajes sin conectarte. Pausa el registro y verifica que los mensajes nuevos llegan a la consola sin guardarse. Usa un origen de prueba para comprobar el borrado total.
- **Interfaz**. Comprueba el formulario, la gráfica y la consola en escritorio y móvil.
- **Documentación**. Comprueba las rutas, los enlaces locales y los comandos citados. Si solo cambias documentación, puedes omitir la compilación.

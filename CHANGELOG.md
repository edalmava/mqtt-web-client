# Registro de cambios

## 1.2.0 — 2026-12-13

### Añadido

- Perfiles de conexión en el navegador. Permiten guardar, cargar, copiar y eliminar configuraciones. El campo de contraseña queda excluido.
- Historial local en IndexedDB de hasta 5.000 mensajes entre todos los brokers. Incluye filtro por tópico, páginas de 20 registros, pausa y borrado con confirmación.
- Indicadores de mensajes recibidos desde la última carga de la página, series de la gráfica y hora local de la última recepción.
- Guía de primera conexión y configuración de Mosquitto para pruebas locales.

### Interfaz

- Panel de conexión junto a la gráfica y la consola en escritorio. En pantallas estrechas los paneles se apilan.
- Estado de conexión en la cabecera, acceso al historial y aviso mientras se esperan mediciones numéricas.
- Botón de conexión adaptado al estado del cliente. Durante la conexión o los reintentos permite desconectar.

### Correcciones

- La consola mantiene una altura de 240 px al recibir mensajes. El desplazamiento automático está activo por defecto y vuelve al último mensaje al reactivarlo.
- El formulario de conexión evita la navegación y el envío de credenciales por URL si falla la carga de JavaScript.
- La gráfica se ajusta al ancho disponible al cambiar el tamaño de la pantalla.

### Limitación conocida

- Si llegan mensajes mientras se recorren páginas anteriores del historial, una fila puede repetirse entre páginas. Para consultar una lista fija, pausa el registro. Los mensajes recibidos durante la pausa no se guardan.

## 1.0.0 — Versión inicial

- Cliente MQTT 3.1.1 por WebSocket con suscripción, reconexión y selección de QoS.
- Gráfica de valores numéricos por tópico, sensor y variable, y consola de mensajes.
- Servidor Express con Vite para desarrollo y compilación.

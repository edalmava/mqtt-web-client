import mqtt from 'mqtt';
import { iniciarPerfiles } from './perfiles.js';
import { iniciarHistorial } from './historial.js';
import {
  Chart,
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Tooltip,
  Legend,
} from 'chart.js';

Chart.register(LineController, LineElement, PointElement, LinearScale, CategoryScale, Tooltip, Legend);

// --- Constantes -------------------------------------------------------------

const MAX_PUNTOS = 60;
const MAX_LINEAS = 500;
const PUERTOS_POR_DEFECTO = { wss: '443', ws: '80' };
const PALETA = ['#008579', '#425ac9', '#cc6026', '#ac3882', '#527520', '#0878ae', '#c23540', '#7553be'];

// --- Referencias del DOM ----------------------------------------------------

const formulario = document.querySelector('#formulario');
const estado = document.querySelector('#estado');
const botonConectar = document.querySelector('#conectar');
const botonDesconectar = document.querySelector('#desconectar');
const canvas = document.querySelector('#grafica');
const totalMensajes = document.querySelector('#total-mensajes');
const ultima = document.querySelector('#ultima');
const series = document.querySelector('#series');
const sinDatos = document.querySelector('#sin-datos');
const botonLimpiarGrafica = document.querySelector('#limpiar-grafica');
const consola = document.querySelector('#consola');
const autoscroll = document.querySelector('#autoscroll');
const botonLimpiarConsola = document.querySelector('#limpiar-consola');

// --- Estado interno ---------------------------------------------------------

let cliente = null;
let recibidos = 0;
const lineas = [];

// --- Utilidades -------------------------------------------------------------

const formateadorHora = new Intl.DateTimeFormat('es', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

const hora = (instante = Date.now()) => formateadorHora.format(instante);

function setEstado(valor, texto) {
  estado.dataset.estado = valor;
  estado.textContent = texto;
}

function seguirConsola() {
  if (autoscroll.checked) consola.scrollTop = consola.scrollHeight;
}

function log(tipo, mensaje) {
  lineas.push(`${hora()} [${tipo}] ${mensaje}`);
  if (lineas.length > MAX_LINEAS) lineas.splice(0, lineas.length - MAX_LINEAS);
  consola.textContent = lineas.join('\n');
  seguirConsola();
}

function limpiarConsola() {
  lineas.length = 0;
  consola.textContent = '';
}

// --- Configuración ----------------------------------------------------------

// crypto.randomUUID() solo existe en contextos seguros (HTTPS o localhost);
// getRandomValues() también funciona al abrir la página por HTTP.
const idAleatorio = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0')).join('');

// Al cambiar de protocolo actualiza el puerto, salvo que sea uno personalizado.
function ajustarPuerto() {
  const { protocol, port } = formulario.elements;
  const esPorDefecto = port.value === '' || Object.values(PUERTOS_POR_DEFECTO).includes(port.value);
  if (esPorDefecto) port.value = PUERTOS_POR_DEFECTO[protocol.value];
}

// Si en "Servidor" se pega una URL (p. ej. ws://broker:8084/mqtt), reparte sus
// partes entre los campos. Devuelve false si no se puede interpretar.
function interpretarServidor() {
  const { protocol, host, port, path } = formulario.elements;
  const valor = host.value.trim();
  if (valor === '') return true;

  // [esquema://] servidor [:puerto] [ruta]
  const partes = valor.match(/^(?:([a-z][a-z0-9+.-]*):\/\/)?(\[[^\]]+\]|[^\s/?#:@[\]]+)(?::(\d+))?([/?].*)?$/i);
  const esquema = partes?.[1]?.toLowerCase();
  if (!partes || (esquema && !(esquema in PUERTOS_POR_DEFECTO))) {
    log('error', 'Servidor no válido. Usa un nombre o una URL ws:// o wss:// (sin usuario ni contraseña).');
    return false;
  }

  const [, , servidor, puerto, ruta] = partes;
  if (servidor === valor) return true; // solo el nombre: no hay nada que repartir

  host.value = servidor;
  if (esquema) protocol.value = esquema;
  // Una URL con esquema y sin puerto usa el puerto por defecto de ese protocolo
  if (puerto) port.value = puerto;
  else if (esquema) port.value = PUERTOS_POR_DEFECTO[esquema];
  if (ruta) path.value = ruta;

  log('info', `URL repartida en los campos: ${protocol.value}, ${servidor}, puerto ${port.value}, ruta ${path.value}`);
  return true;
}

function leerConfig() {
  const datos = new FormData(formulario);
  const texto = (clave) => String(datos.get(clave) ?? '').trim();

  let ruta = texto('path') || '/';
  if (!ruta.startsWith('/')) ruta = `/${ruta}`;

  return {
    protocol: datos.get('protocol') === 'ws' ? 'ws' : 'wss',
    host: texto('host'),
    port: texto('port'),
    path: ruta,
    username: texto('username'),
    password: String(datos.get('password') ?? ''),
    clientId: texto('clientId') || `web-${idAleatorio()}`,
    topic: texto('topic'),
    qos: Number(datos.get('qos')) || 0,
  };
}

function construirUrl({ protocol, host, port, path }) {
  const autoridad = !port || port === PUERTOS_POR_DEFECTO[protocol] ? host : `${host}:${port}`;
  return `${protocol}://${autoridad}${path}`;
}

function parsearPayload(mensaje) {
  const texto = mensaje.trim();
  if (texto === '') return null;

  try {
    const json = JSON.parse(texto);
    if (json && typeof json === 'object') return json;
    return { valor: json };
  } catch {
    // No es JSON: se intenta como número suelto
  }

  const numero = Number(texto);
  return Number.isFinite(numero) ? { valor: numero } : null;
}

// --- Gráfica ----------------------------------------------------------------

const grafica = new Chart(canvas, {
  type: 'line',
  data: { labels: [], datasets: [] },
  options: {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    interaction: { mode: 'index', intersect: false },
    scales: {
      x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 8 } },
      y: { grid: { color: '#e5ebee' }, ticks: { maxTicksLimit: 6 } },
    },
    plugins: {
      legend: { position: 'top', labels: { boxHeight: 2, boxWidth: 14, color: '#344858' } },
    },
  },
});

// Primer color de la paleta que ninguna serie esté usando
function elegirColor() {
  const { datasets } = grafica.data;
  const libre = PALETA.find((color) => !datasets.some((serie) => serie.borderColor === color));
  return libre ?? PALETA[datasets.length % PALETA.length];
}

function agregarPunto(topico, datos) {
  const { sensor_id: sensorId, timestamp, ...mediciones } = datos;
  const numericos = Object.entries(mediciones).filter(
    ([, valor]) => typeof valor === 'number' && Number.isFinite(valor),
  );
  if (numericos.length === 0) return false;

  const sensor = typeof sensorId === 'string' || Number.isFinite(sensorId) ? String(sensorId) : '';
  const origen = sensor ? `${topico} · ${sensor}` : topico;
  const instante = typeof timestamp === 'string' ? Date.parse(timestamp) : NaN;
  const indice = grafica.data.labels.length;
  grafica.data.labels.push(Number.isFinite(instante) ? hora(instante) : hora());

  // Cada mensaje avanza todas las series, incluso las que no traen medición.
  for (const serie of grafica.data.datasets) serie.data.push(null);

  for (const [clave, valor] of numericos) {
    let serie = grafica.data.datasets.find(
      (dataset) => dataset.topico === topico && dataset.sensor === sensor && dataset.campo === clave,
    );

    if (!serie) {
      serie = {
        topico,
        sensor,
        campo: clave,
        label: `${origen} · ${clave}`,
        data: new Array(indice + 1).fill(null),
        borderColor: elegirColor(),
        backgroundColor: 'transparent',
        borderWidth: 2,
        pointRadius: 2,
        tension: 0.2,
        spanGaps: true,
      };
      grafica.data.datasets.push(serie);
    }

    serie.data[indice] = valor;
  }

  while (grafica.data.labels.length > MAX_PUNTOS) {
    grafica.data.labels.shift();
    for (const serie of grafica.data.datasets) serie.data.shift();
  }

  // Descarta las series que ya no tienen datos en la ventana visible
  grafica.data.datasets = grafica.data.datasets.filter((serie) => serie.data.some((valor) => valor !== null));

  sinDatos.hidden = true;
  series.textContent = grafica.data.datasets.length;
  grafica.update('none');
  return true;
}

function limpiarGrafica() {
  recibidos = 0;
  totalMensajes.textContent = '0';
  ultima.textContent = '—';
  sinDatos.hidden = false;
  series.textContent = '0';
  grafica.setActiveElements([]);
  grafica.tooltip.setActiveElements([], { x: 0, y: 0 });
  grafica.data.labels.length = 0;
  grafica.data.datasets.length = 0;
  grafica.update('none');
}

// --- Conexión MQTT ----------------------------------------------------------

function conectar(evento) {
  evento.preventDefault();
  if (cliente) return;
  if (!interpretarServidor()) return;

  const config = leerConfig();
  if (!config.host) {
    log('error', 'Falta el servidor.');
    return;
  }

  const url = construirUrl(config);

  setEstado('espera', 'Conectando…');
  log('info', `Conectando a ${url} (cliente ${config.clientId})`);
  botonConectar.disabled = true;
  selectorPerfil.disabled = true;
  botonDesconectar.disabled = false;

  let nuevo;
  try {
    nuevo = mqtt.connect(url, {
      clientId: config.clientId,
      username: config.username || undefined,
      password: config.password || undefined,
      clean: true,
      protocolVersion: 4,
      connectTimeout: 10_000,
      reconnectPeriod: 5_000,
    });
  } catch (error) {
    // El navegador puede rechazar la URL antes de intentar la conexión
    log('error', error.message);
    cerrarCliente('Error');
    return;
  }
  cliente = nuevo;
  let avisado = false;
  let rechazado = false;

  // El broker rechaza la conexión con un CONNACK de código distinto de 0
  nuevo.on('packetreceive', (paquete) => {
    if (paquete.cmd === 'connack' && paquete.returnCode > 0) rechazado = true;
  });

  nuevo.on('connect', () => {
    avisado = false;
    setEstado('on', 'Conectado');
    log('ok', 'Conectado.');

    nuevo.subscribe(config.topic, { qos: config.qos }, (error, concesiones) => {
      if (error) {
        log('error', `No se pudo suscribir a "${config.topic}": ${error.message}`);
        return;
      }
      const qosReal = concesiones?.[0]?.qos ?? config.qos;
      log('ok', `Suscrito a "${config.topic}" (QoS ${qosReal}).`);
    });
  });

  nuevo.on('message', (topico, payload) => {
    const texto = payload.toString('utf8');
    const fecha = Date.now();
    totalMensajes.textContent = (++recibidos).toLocaleString('es-CO');
    ultima.textContent = hora(fecha);
    guardarMensaje({ fecha, broker: `${config.host}:${config.port}`, topico, texto });
    log('msg', `${topico} → ${texto.length > 200 ? `${texto.slice(0, 200)}…` : texto}`);

    const datos = parsearPayload(texto);
    if (!datos) {
      log('warn', 'Payload no numérico ni JSON: no se grafica.');
      return;
    }
    if (!agregarPunto(topico, datos)) log('warn', 'El mensaje no contiene valores numéricos: no se grafica.');
  });

  nuevo.on('reconnect', () => {
    setEstado('espera', 'Reconectando…');
    log('warn', 'Reintentando conexión…');
  });

  nuevo.on('offline', () => {
    setEstado('espera', 'Sin conexión');
    log('warn', 'Cliente offline.');
  });

  nuevo.on('error', (error) => {
    log('error', error.message);
    if (nuevo.connected) return;

    // Tras un rechazo mqtt.js no reintenta, así que se libera el cliente.
    // Otros errores (p. ej. un paquete mal formado) sí se reintentan.
    if (rechazado) cerrarCliente('Conexión rechazada');
    else setEstado('off', 'Error');
  });

  nuevo.on('close', () => {
    if (cliente !== nuevo) return; // cliente ya descartado
    if (!avisado) {
      // El navegador no informa la causa de un fallo de WebSocket
      log('warn', `Sin conexión con ${url}. Revisa servidor, puerto, ruta y protocolo (ws o wss). Pulsa Desconectar para cancelar.`);
      avisado = true;
    }
    setEstado('espera', 'Reconectando…');
  });
}

function desconectar() {
  log('info', 'Desconectando…');
  cerrarCliente('Desconectado');
}

function cerrarCliente(textoEstado) {
  const anterior = cliente;
  cliente = null;
  anterior?.end(true);

  setEstado('off', textoEstado);
  botonConectar.disabled = false;
  selectorPerfil.disabled = false;
  botonDesconectar.disabled = true;
}

// --- Arranque ---------------------------------------------------------------

const selectorPerfil = iniciarPerfiles(formulario, interpretarServidor);
const guardarMensaje = iniciarHistorial();
formulario.addEventListener('submit', conectar);
formulario.elements.protocol.addEventListener('change', ajustarPuerto);
formulario.elements.host.addEventListener('change', interpretarServidor);
botonDesconectar.addEventListener('click', desconectar);
botonLimpiarGrafica.addEventListener('click', limpiarGrafica);
botonLimpiarConsola.addEventListener('click', limpiarConsola);
autoscroll.addEventListener('change', seguirConsola);

window.addEventListener('beforeunload', () => cliente?.end(true));

setEstado('off', 'Desconectado');
botonConectar.disabled = false;
log('info', 'Listo. Configura el broker y pulsa Conectar.');

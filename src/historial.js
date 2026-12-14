const LIMITE = 5000;
const POR_PAGINA = 20;

function abrirBase() {
  return new Promise((resolve, reject) => {
    const solicitud = indexedDB.open('mqtt-web-client', 1);
    solicitud.onupgradeneeded = () => {
      const tabla = solicitud.result.createObjectStore('mensajes', { keyPath: 'id', autoIncrement: true });
      tabla.createIndex('topico', 'topico');
    };
    solicitud.onsuccess = () => resolve(solicitud.result);
    solicitud.onerror = () => reject(solicitud.error);
    solicitud.onblocked = () => reject(new Error('Base bloqueada'));
  });
}

// La escritura y la retirada de mensajes antiguos se confirman juntas.
function escribir(db, mensaje) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('mensajes', 'readwrite');
    const tabla = tx.objectStore('mensajes');
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    if (!mensaje) {
      tabla.clear();
      return;
    }
    const alta = tabla.add(mensaje);
    alta.onsuccess = () => {
      // Los IDs son consecutivos y solo se permite borrar el historial completo.
      if (alta.result > LIMITE) tabla.delete(alta.result - LIMITE);
    };
  });
}

function consultar(db, topico, pagina, listarTopicos) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('mensajes');
    const tabla = tx.objectStore('mensajes');
    const indice = tabla.index('topico');
    const origen = topico ? indice : tabla;
    const filtro = topico || undefined;
    const total = origen.count(filtro);
    const filas = [];
    const topicos = [];
    if (listarTopicos) {
      const claves = indice.openKeyCursor(null, 'nextunique');
      claves.onsuccess = () => {
        const cursor = claves.result;
        if (!cursor) return;
        topicos.push(cursor.key);
        cursor.continue();
      };
    }
    let saltar = pagina * POR_PAGINA;
    const lectura = origen.openCursor(filtro, 'prev');
    lectura.onsuccess = () => {
      const cursor = lectura.result;
      if (!cursor) return;
      if (saltar) {
        cursor.advance(saltar);
        saltar = 0;
        return;
      }
      filas.push(cursor.value);
      if (filas.length < POR_PAGINA) cursor.continue();
    };
    tx.oncomplete = () => resolve({ filas, total: total.result, topicos });
    tx.onabort = () => reject(tx.error);
  });
}

export function iniciarHistorial() {
  const registrar = document.querySelector('#registrar');
  const filtro = document.querySelector('#filtro-topico');
  const cuerpo = document.querySelector('#mensajes');
  const resumen = document.querySelector('#resumen-historial');
  const error = document.querySelector('#error-historial');
  const vaciar = document.querySelector('#vaciar');
  const recientes = document.querySelector('#recientes');
  const anteriores = document.querySelector('#anteriores');
  const fecha = new Intl.DateTimeFormat('es', { dateStyle: 'short', timeStyle: 'medium' });
  const base = abrirBase();
  const preferencia = 'mqtt-web-client:registrar';
  try {
    registrar.checked = localStorage.getItem(preferencia) !== 'false';
  } catch {
    registrar.checked = false;
  }
  registrar.onchange = () => {
    try {
      localStorage.setItem(preferencia, String(registrar.checked));
      error.textContent = '';
    } catch {
      error.textContent = 'La preferencia de registro solo se aplicará en esta pestaña.';
    }
  };
  let pagina = 0;
  let revision = 0;
  let pendiente;
  let actualizar = false;

  function programarLectura() {
    actualizar = true;
    pendiente ??= setTimeout(async () => {
      actualizar = false;
      if (!pagina) await mostrar(true);
      pendiente = undefined;
      if (actualizar) programarLectura();
    }, 400);
  }

  async function mostrar(listarTopicos = false) {
    const turno = ++revision;
    try {
      const db = await base;
      const { filas, total, topicos } = await consultar(db, filtro.value, pagina, listarTopicos);
      if (turno !== revision) return;
      if (listarTopicos) {
        const seleccionado = filtro.value;
        filtro.length = 1;
        for (const topico of topicos) filtro.add(new Option(topico, topico));
        if (topicos.includes(seleccionado)) filtro.value = seleccionado;
        else if (seleccionado) return irA(0);
        vaciar.disabled = !topicos.length;
      }
      if (!filas.length && pagina) return irA(0);
      const inicio = pagina * POR_PAGINA;
      resumen.textContent = total ? `${inicio + 1}–${inicio + filas.length} de ${total}` : '0 mensajes';
      recientes.disabled = pagina === 0;
      anteriores.disabled = inicio + filas.length >= total;
      cuerpo.replaceChildren();
      if (!filas.length) {
        const celda = cuerpo.insertRow().insertCell();
        celda.colSpan = 4;
        celda.textContent = 'Todavía no hay mensajes guardados.';
      }
      for (const mensaje of filas) {
        const fila = cuerpo.insertRow();
        for (const valor of [fecha.format(mensaje.fecha), mensaje.broker, mensaje.topico, mensaje.texto]) {
          fila.insertCell().textContent = valor;
        }
      }
    } catch {
      error.textContent = 'No se pudo consultar IndexedDB. La conexión MQTT sigue disponible.';
    }
  }

  function irA(numero) {
    pagina = Math.max(0, numero);
    document.querySelector('.tabla-historial').scrollTop = 0;
    return mostrar(pagina === 0);
  }

  filtro.onchange = () => irA(0);
  recientes.onclick = () => irA(pagina - 1);
  anteriores.onclick = () => irA(pagina + 1);
  vaciar.onclick = async () => {
    if (!confirm('¿Borrar todos los mensajes guardados de todos los brokers y tópicos?')) return;
    try {
      await escribir(await base, null);
      pagina = 0;
      filtro.value = '';
      await mostrar(true);
    } catch {
      error.textContent = 'No se pudo borrar el historial.';
    }
  };

  mostrar(true);
  return async (mensaje) => {
    if (!registrar.checked) return;
    try {
      await escribir(await base, mensaje);
      // Agrupa las actualizaciones visuales cuando llegan ráfagas de datos.
      programarLectura();
    } catch {
      registrar.checked = false;
      error.textContent = 'Registro pausado. Revisa los permisos y el espacio del navegador.';
    }
  };
}

const prefijo = 'mqtt-web-client:perfil:v1:';
// Lista explícita para excluir la contraseña y conservar vacío el ID automático.
const campos = ['protocol', 'host', 'port', 'path', 'username', 'clientId', 'topic', 'qos'];

export function iniciarPerfiles(formulario, interpretarServidor) {
  const selector = document.querySelector('#perfil');
  const eliminar = document.querySelector('#eliminar-perfil');
  const aviso = document.querySelector('#aviso-perfil');
  const dialogo = document.querySelector('#dialogo-perfil');
  const nombre = document.querySelector('#nombre-perfil');
  const error = document.querySelector('#error-perfil');
  const controles = formulario.elements;
  let activo = '';

  function informar(mensaje, fallo = false) {
    aviso.textContent = mensaje;
    aviso.dataset.error = String(fallo);
  }

  function listar() {
    const nombres = Object.keys(localStorage)
      .filter((clave) => clave.startsWith(prefijo) && clave.length > prefijo.length)
      .map((clave) => clave.slice(prefijo.length))
      .sort((a, b) => a.localeCompare(b, 'es'));
    selector.length = 1;
    for (const perfil of nombres) selector.add(new Option(perfil, perfil));
    selector.value = activo;
    eliminar.disabled = !activo;
  }

  selector.addEventListener('change', () => {
    const perfil = selector.value;
    if (!perfil) {
      formulario.reset();
      informar('');
    } else {
      try {
        const datos = JSON.parse(localStorage.getItem(prefijo + perfil));
        if (!campos.every((campo) => typeof datos?.[campo] === 'string')) {
          throw new Error('Perfil incompleto');
        }
        for (const campo of campos) controles[campo].value = datos[campo];
        controles.password.value = '';
        informar('Perfil cargado. Introduce la contraseña si el broker la requiere.');
      } catch {
        selector.value = activo;
        informar('No se pudo leer el perfil. Revisa el almacenamiento del navegador.', true);
        return;
      }
    }
    activo = perfil;
    eliminar.disabled = !activo;
  });

  document.querySelector('#guardar-perfil').addEventListener('click', () => {
    if (!interpretarServidor()) {
      informar('Revisa la dirección del servidor.', true);
      return;
    }
    for (const campo of [controles.host, controles.topic]) campo.value = campo.value.trim();
    if (!formulario.reportValidity()) return;
    nombre.value = activo;
    error.textContent = '';
    dialogo.showModal();
    nombre.select();
  });

  document.querySelector('#cancelar-perfil').addEventListener('click', () => dialogo.close());
  document.querySelector('#editor-perfil').addEventListener('submit', (evento) => {
    evento.preventDefault();
    const perfil = nombre.value.trim();
    if (!perfil) {
      error.textContent = 'Escribe un nombre para el perfil.';
      nombre.focus();
      return;
    }
    try {
      const clave = prefijo + perfil;
      if (localStorage.getItem(clave) !== null && !confirm(`¿Sobrescribir el perfil «${perfil}»?`)) return;
      const datos = Object.fromEntries(campos.map((campo) => [campo, controles[campo].value.trim()]));
      localStorage.setItem(clave, JSON.stringify(datos));
      activo = perfil;
      listar();
      dialogo.close();
      informar('Perfil guardado en este navegador sin la contraseña.');
    } catch {
      error.textContent = 'No se pudo guardar. Revisa los permisos y el espacio del navegador.';
    }
  });

  eliminar.addEventListener('click', () => {
    if (!activo || !confirm(`¿Eliminar el perfil «${activo}» de este navegador?`)) return;
    try {
      localStorage.removeItem(prefijo + activo);
      activo = '';
      listar();
      informar('Perfil eliminado. Los datos del formulario se conservan.');
    } catch {
      informar('No se pudo eliminar el perfil del navegador.', true);
    }
  });

  try {
    listar();
  } catch {
    informar('Almacenamiento local no disponible. Puedes conectarte manualmente.', true);
  }
  return selector;
}

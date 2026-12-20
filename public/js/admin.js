// admin.js — Logica de la pantalla de administrador.
// Maneja: login, recordar la sesion (localStorage), y cerrar sesion.

const loginView = document.getElementById('login-view');
const panelView = document.getElementById('panel-view');
const form = document.getElementById('form-login');
const errorMsg = document.getElementById('error');

const CLAVE_TOKEN = 'admin_token'; // nombre con el que guardamos el token en el navegador

function mostrarLogin() {
  loginView.style.display = 'block';
  panelView.style.display = 'none';
  document.body.classList.remove('panel-activo');
}

function mostrarPanel() {
  loginView.style.display = 'none';
  panelView.style.display = 'flex';
  document.body.classList.add('panel-activo');
  cargarGrupos();
  cargarJugadores();
  cargarConteoPartidos();
  cargarConfig();
  cargarEquipos();
}

// Llena el autocompletado de equipos (los ya cargados en el fixture).
async function cargarEquipos() {
  try {
    const res = await fetch('/api/admin/equipos', { headers: cabeceraAuth() });
    if (!res.ok) return;
    const equipos = await res.json();
    document.getElementById('lista-equipos').innerHTML =
      equipos.map((e) => `<option value="${escaparHtml(e)}"></option>`).join('');
  } catch {
    // si falla, el campo sigue siendo texto libre
  }
}

// Devuelve la cabecera de autorizacion con el token guardado.
function cabeceraAuth() {
  return { Authorization: 'Bearer ' + localStorage.getItem(CLAVE_TOKEN) };
}

// Abre WhatsApp con un mensaje (y opcionalmente una imagen).
// Si hay imagen y el navegador soporta Web Share API, usa el selector nativo del SO.
// Si no, cae al enlace wa.me (solo texto).
async function enviarWhatsApp(texto, imagenInput) {
  const archivo = imagenInput && imagenInput.files && imagenInput.files[0];
  if (archivo && navigator.canShare && navigator.canShare({ files: [archivo] })) {
    try {
      await navigator.share({ files: [archivo], text: texto });
      return;
    } catch {
      // si el usuario cancela o falla, no hacemos nada
      return;
    }
  }
  window.open('https://wa.me/?text=' + encodeURIComponent(texto), '_blank');
}

// Al cargar la pagina: si ya hay un token guardado y sigue siendo valido,
// mostramos el panel directamente. Si no, mostramos el login.
async function verificarSesion() {
  const token = localStorage.getItem(CLAVE_TOKEN);
  if (!token) {
    mostrarLogin();
    return;
  }
  try {
    const res = await fetch('/api/admin/verificar', {
      headers: { Authorization: 'Bearer ' + token },
    });
    if (res.ok) {
      mostrarPanel();
    } else {
      localStorage.removeItem(CLAVE_TOKEN);
      mostrarLogin();
    }
  } catch {
    mostrarLogin();
  }
}

// Enviar el formulario de login.
form.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  errorMsg.textContent = '';

  const usuario = document.getElementById('usuario').value;
  const password = document.getElementById('password').value;

  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usuario, password }),
    });
    const datos = await res.json();

    if (res.ok) {
      localStorage.setItem(CLAVE_TOKEN, datos.token);
      mostrarPanel();
    } else {
      errorMsg.textContent = datos.error || 'No se pudo entrar';
    }
  } catch {
    errorMsg.textContent = 'No se pudo conectar con el servidor';
  }
});

// Cerrar sesion.
document.getElementById('btn-logout').addEventListener('click', async () => {
  const token = localStorage.getItem(CLAVE_TOKEN);
  try {
    await fetch('/api/admin/logout', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token },
    });
  } catch {
    // aunque falle la llamada, igual cerramos sesion del lado del navegador
  }
  localStorage.removeItem(CLAVE_TOKEN);
  mostrarLogin();
});

// ----- Gestion de grupos -----

const formGrupo = document.getElementById('form-grupo');
const listaGrupos = document.getElementById('lista-grupos');
const selectorGrupoJugador = document.getElementById('grupo-jugador');

let gruposCache = []; // guardamos los grupos para los selectores de "mover jugador"

// Trae los grupos y llena la lista + el selector del formulario de jugador.
async function cargarGrupos() {
  try {
    const res = await fetch('/api/admin/grupos', { headers: cabeceraAuth() });
    if (!res.ok) return;
    const grupos = await res.json();
    gruposCache = grupos;

    listaGrupos.innerHTML = grupos.length
      ? grupos.map((g) => `<li class="grupo-item">
          <span class="grupo-nombre">${escaparHtml(g.nombre)}</span>
          <div class="grupo-acciones">
            <button type="button" class="btn-editar-grupo" data-id="${g.id}" data-nombre="${escaparHtml(g.nombre)}">Editar</button>
            <button type="button" class="btn-borrar-grupo" data-id="${g.id}" data-nombre="${escaparHtml(g.nombre)}">Borrar</button>
          </div>
        </li>`).join('')
      : '<li class="vacio">Todavía no hay grupos.</li>';

    const btnCrearJugador = formJugador.querySelector('button[type="submit"]');
    if (grupos.length === 0) {
      selectorGrupoJugador.innerHTML = '<option value="">— Creá un grupo primero ↑ —</option>';
      btnCrearJugador.disabled = true;
    } else {
      selectorGrupoJugador.innerHTML = grupos
        .map((g) => `<option value="${g.id}">${escaparHtml(g.nombre)}</option>`)
        .join('');
      btnCrearJugador.disabled = false;
    }
    // Tambien los desplegables de Notificaciones e Historial.
    const notiTabla = document.getElementById('noti-tabla-grupo');
    const notiCampeon = document.getElementById('noti-campeon-grupo');
    const histGrupo = document.getElementById('hist-grupo');
    if (notiTabla) notiTabla.innerHTML = opcionesGrupo;
    if (notiCampeon) notiCampeon.innerHTML = opcionesGrupo;
    if (histGrupo) histGrupo.innerHTML = opcionesGrupo;
  } catch {
    // si falla, no actualizamos
  }
}

// Compartir la tabla de un grupo por WhatsApp.
async function compartirTabla(grupoId, nombreGrupo, imagenInput) {
  try {
    const res = await fetch('/api/admin/grupos/' + grupoId + '/tabla', { headers: cabeceraAuth() });
    const tabla = await res.json();
    if (!tabla.length) {
      await enviarWhatsApp(`🏆 Tabla - ${nombreGrupo}\n(todavía sin puntos)`, imagenInput);
      return;
    }
    const medallas = ['🥇', '🥈', '🥉'];
    const lineas = tabla.map((t, i) => `${medallas[i] || t.posicion + 'º'} ${t.nombre} - ${t.puntos} pts`);
    await enviarWhatsApp(`🏆 Tabla - ${nombreGrupo}\n\n${lineas.join('\n')}`, imagenInput);
  } catch {
    alert('No se pudo obtener la tabla.');
  }
}

// Anunciar el campeon de un torneo por WhatsApp, con una frase personalizada.
async function anunciarCampeon(grupoId, torneo, frase, imagenInput) {
  if (!torneo) { alert('Elegí el torneo a anunciar.'); return; }
  try {
    const url = `/api/admin/grupos/${grupoId}/campeon?torneo=${encodeURIComponent(torneo)}`;
    const res = await fetch(url, { headers: cabeceraAuth() });
    const datos = await res.json();
    if (!datos.campeones || !datos.campeones.length) {
      alert(`No se encontró campeón para ${torneo}. Verificá que haya partidos finalizados en ese torneo.`);
      return;
    }
    const quien = datos.campeones.join(' y ');
    const verbo = datos.campeones.length > 1 ? 'salieron campeones' : 'salió campeón';
    const cierre = frase && frase.trim() ? '\n' + frase.trim() : '';
    await enviarWhatsApp(`🏆 ¡${quien} ${verbo} del ${datos.torneo}! 🎉${cierre}`, imagenInput);
  } catch {
    alert('No se pudo obtener el campeón.');
  }
}

// Listener para los botones de cada grupo (renombrar / borrar).
listaGrupos.addEventListener('click', async (e) => {
  const editar = e.target.closest('.btn-editar-grupo');
  if (editar) {
    const nuevo = prompt('Nuevo nombre del grupo:', editar.dataset.nombre);
    if (!nuevo || nuevo.trim() === '') return;
    await fetch('/api/admin/grupos/' + editar.dataset.id, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...cabeceraAuth() },
      body: JSON.stringify({ nombre: nuevo.trim() }),
    });
    cargarGrupos();
    cargarJugadores(); // para refrescar el grupo mostrado en cada jugador
    return;
  }

  const borrar = e.target.closest('.btn-borrar-grupo');
  if (borrar) {
    if (!confirm(`¿Borrar el grupo "${borrar.dataset.nombre}"?\nSus jugadores quedan "sin grupo" (no se borran).`)) return;
    await fetch('/api/admin/grupos/' + borrar.dataset.id, { method: 'DELETE', headers: cabeceraAuth() });
    cargarGrupos();
    cargarJugadores();
  }
});

// Crear un grupo nuevo.
formGrupo.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const nombre = document.getElementById('nombre-grupo').value;
  try {
    const res = await fetch('/api/admin/grupos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...cabeceraAuth() },
      body: JSON.stringify({ nombre }),
    });
    if (res.ok) {
      document.getElementById('nombre-grupo').value = '';
      cargarGrupos();
    }
  } catch {
    // ignoramos
  }
});

// ----- Gestion de jugadores -----

const formJugador = document.getElementById('form-jugador');
const errorJugador = document.getElementById('error-jugador');
const listaJugadores = document.getElementById('lista-jugadores');

// Trae la lista de jugadores del backend y la dibuja en pantalla.
async function cargarJugadores() {
  try {
    const res = await fetch('/api/admin/jugadores', { headers: cabeceraAuth() });
    if (!res.ok) return;
    const jugadores = await res.json();
    dibujarJugadores(jugadores);
  } catch {
    // si falla, simplemente no dibujamos nada
  }
}

// Dibuja los jugadores AGRUPADOS por grupo (cada grupo con sus jugadores).
function dibujarJugadores(jugadores) {
  listaJugadores.innerHTML = '';

  if (jugadores.length === 0) {
    listaJugadores.innerHTML = '<li class="vacio">Todavía no hay jugadores. Creá el primero.</li>';
    return;
  }

  // Agrupar por nombre de grupo.
  const porGrupo = {};
  for (const j of jugadores) {
    const g = j.grupo || 'Sin grupo';
    (porGrupo[g] = porGrupo[g] || []).push(j);
  }

  for (const grupoNombre of Object.keys(porGrupo).sort()) {
    const bloque = document.createElement('li');
    bloque.className = 'grupo-bloque';

    // Botón-encabezado del grupo (se toca para abrir/cerrar).
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'grupo-toggle';
    toggle.innerHTML = `<span class="flecha">▸</span> ${escaparHtml(grupoNombre)} (${porGrupo[grupoNombre].length})`;

    // Contenedor de los jugadores del grupo (arranca contraído).
    const cont = document.createElement('ul');
    cont.className = 'grupo-jugadores';
    cont.hidden = true;
    for (const j of porGrupo[grupoNombre]) {
      cont.appendChild(crearItemJugador(j));
    }

    toggle.addEventListener('click', () => {
      cont.hidden = !cont.hidden;
      toggle.querySelector('.flecha').textContent = cont.hidden ? '▸' : '▾';
    });

    bloque.appendChild(toggle);
    bloque.appendChild(cont);
    listaJugadores.appendChild(bloque);
  }
}

// Crea el item (li) de un jugador con sus controles.
function crearItemJugador(j) {
  const li = document.createElement('li');
  li.className = 'jugador';

  const nombre = j.nombre || '(sin nombre)';
  const suspendido = j.estado === 'suspendido';
  const fechaAcceso = j.ultimo_acceso
    ? new Date(j.ultimo_acceso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
    : null;
  const estado = suspendido ? 'suspendido' : (fechaAcceso ? `último acceso: ${fechaAcceso}` : 'no entró aún');

  const opcionesGrupo = gruposCache
    .map((g) => `<option value="${g.id}" ${g.id === j.grupo_id ? 'selected' : ''}>${g.nombre}</option>`)
    .join('');

  li.innerHTML = `
    <div class="jugador-info">
      <span class="jugador-nombre">${escaparHtml(nombre)}${j.campeon ? ' ⭐' : ''}</span>
      <span class="jugador-estado">${estado}</span>
    </div>
    <div class="jugador-link">
      <input type="text" readonly value="${j.enlace}" />
      <button type="button" class="btn-copiar">Copiar</button>
      <button type="button" class="btn-wsp" title="Invitar por WhatsApp"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg></button>
    </div>
    <div class="jugador-controles">
      <select class="sel-grupo">${opcionesGrupo}</select>
      <button type="button" class="btn-suspender">${suspendido ? 'Reactivar' : 'Suspender'}</button>
      <button type="button" class="btn-borrar-jug">Borrar</button>
    </div>
  `;

  const btnCopiar = li.querySelector('.btn-copiar');
  btnCopiar.addEventListener('click', async () => {
    await navigator.clipboard.writeText(j.enlace);
    btnCopiar.textContent = '¡Copiado!';
    setTimeout(() => { btnCopiar.textContent = 'Copiar'; }, 1500);
  });

  li.querySelector('.btn-wsp').addEventListener('click', () => {
    const msg = `¡Te sumo al Prode! ⚽\n${nombre}, entrá con tu enlace personal (no lo compartas):\n${j.enlace}`;
    enviarWhatsApp(msg);
  });

  li.querySelector('.sel-grupo').addEventListener('change', async (e) => {
    await actualizarJugador(j.id, { grupo_id: e.target.value });
    cargarJugadores();
  });

  li.querySelector('.btn-suspender').addEventListener('click', async () => {
    await actualizarJugador(j.id, { estado: suspendido ? 'activo' : 'suspendido' });
    cargarJugadores();
  });

  li.querySelector('.btn-borrar-jug').addEventListener('click', async () => {
    if (!confirm(`¿Borrar a ${nombre}? Se eliminan también sus pronósticos.`)) return;
    await fetch(`/api/admin/jugadores/${j.id}`, { method: 'DELETE', headers: cabeceraAuth() });
    cargarJugadores();
  });

  return li;
}

// Helper: PUT a un jugador (mover de grupo o cambiar estado).
async function actualizarJugador(id, cambios) {
  await fetch(`/api/admin/jugadores/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...cabeceraAuth() },
    body: JSON.stringify(cambios),
  });
}

// Crear un jugador nuevo.
formJugador.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  errorJugador.textContent = '';

  const nombre = document.getElementById('nombre-jugador').value;
  const grupoId = selectorGrupoJugador.value;

  if (!grupoId) {
    errorJugador.textContent = 'Primero creá un grupo y elegilo.';
    return;
  }

  try {
    const res = await fetch('/api/admin/jugadores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...cabeceraAuth() },
      body: JSON.stringify({ nombre, grupo_id: grupoId }),
    });
    if (res.ok) {
      document.getElementById('nombre-jugador').value = '';
      cargarJugadores();
    } else {
      const datos = await res.json();
      errorJugador.textContent = datos.error || 'No se pudo crear el jugador';
    }
  } catch {
    errorJugador.textContent = 'No se pudo conectar con el servidor';
  }
});

// ----- Fixture (sincronizar desde API) -----

const btnSincronizar = document.getElementById('btn-sincronizar');
const estadoFixture = document.getElementById('estado-fixture');
const conteoPartidos = document.getElementById('conteo-partidos');

// Muestra cuantos partidos hay cargados en la base.
async function cargarConteoPartidos() {
  try {
    const res = await fetch('/api/admin/partidos', { headers: cabeceraAuth() });
    if (!res.ok) return;
    const partidos = await res.json();
    conteoPartidos.textContent = 'Partidos cargados: ' + partidos.length;
  } catch {
    // si falla, dejamos el texto como esta
  }
}

// Dispara la sincronizacion con la API.
btnSincronizar.addEventListener('click', async () => {
  estadoFixture.textContent = 'Sincronizando...';
  btnSincronizar.disabled = true;
  try {
    const res = await fetch('/api/admin/fixture/sincronizar', {
      method: 'POST',
      headers: cabeceraAuth(),
    });
    const datos = await res.json();
    if (res.ok) {
      estadoFixture.textContent =
        'Listo: ' + datos.guardados + ' partidos sincronizados desde la API.';
      cargarConteoPartidos();
    } else {
      estadoFixture.textContent = datos.error || 'No se pudo sincronizar.';
    }
  } catch {
    estadoFixture.textContent = 'No se pudo conectar con el servidor.';
  } finally {
    btnSincronizar.disabled = false;
  }
});

// Repara escudos incorrectos en todos los partidos de la DB.
document.getElementById('btn-reparar-escudos').addEventListener('click', async () => {
  estadoFixture.textContent = 'Reparando escudos...';
  document.getElementById('btn-reparar-escudos').disabled = true;
  try {
    const res = await fetch('/api/admin/fixture/reparar-escudos', {
      method: 'POST',
      headers: cabeceraAuth(),
    });
    const datos = await res.json();
    if (res.ok) {
      if (datos.sinEscudo && datos.sinEscudo.length > 0) {
        estadoFixture.textContent = `Reparados ${datos.reparados} partidos. ⚠️ Sin escudo: ${datos.sinEscudo.join(', ')}`;
        estadoFixture.style.color = '#ff9800';
      } else {
        estadoFixture.textContent = `Reparados ${datos.reparados} partidos. Todos los escudos están OK.`;
        estadoFixture.style.color = '';
      }
    } else {
      estadoFixture.textContent = datos.error || 'No se pudieron reparar los escudos.';
    }
  } catch {
    estadoFixture.textContent = 'No se pudo conectar con el servidor.';
  } finally {
    document.getElementById('btn-reparar-escudos').disabled = false;
  }
});

// Repara partidos duplicados: migra pronósticos al registro correcto y borra los duplicados.
document.getElementById('btn-reparar-duplicados').addEventListener('click', async () => {
  if (!confirm('¿Reparar duplicados?\n\nEsto migra los pronósticos de los jugadores al partido correcto y elimina los registros duplicados.')) return;
  estadoFixture.textContent = 'Buscando y reparando duplicados...';
  document.getElementById('btn-reparar-duplicados').disabled = true;
  try {
    const res = await fetch('/api/admin/fixture/reparar-duplicados', {
      method: 'POST',
      headers: cabeceraAuth(),
    });
    const datos = await res.json();
    if (res.ok) {
      if (datos.partidosEliminados === 0) {
        estadoFixture.textContent = 'No se encontraron duplicados.';
      } else {
        estadoFixture.textContent =
          `Reparado: ${datos.partidosEliminados} partido(s) duplicado(s) eliminado(s), ${datos.pronosticosMigrados} pronóstico(s) migrado(s).`;
      }
      cargarConteoPartidos();
    } else {
      estadoFixture.textContent = datos.error || 'No se pudo reparar.';
    }
  } catch {
    estadoFixture.textContent = 'No se pudo conectar con el servidor.';
  } finally {
    document.getElementById('btn-reparar-duplicados').disabled = false;
  }
});

// ----- Carga manual y edicion de partidos -----

const formPartido = document.getElementById('form-partido');
const errorPartido = document.getElementById('error-partido');
const listaAdminPartidos = document.getElementById('lista-admin-partidos');

// Crear un partido manual.
formPartido.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  errorPartido.textContent = '';

  const inicioLocal = document.getElementById('m-inicio').value;
  const cuerpo = {
    temporada: document.getElementById('m-temporada').value,
    fecha_numero: Number(document.getElementById('m-fecha').value),
    local: document.getElementById('m-local').value,
    visitante: document.getElementById('m-visitante').value,
    // datetime-local es hora local; lo pasamos a formato universal.
    inicio: inicioLocal ? new Date(inicioLocal).toISOString() : null,
    estadio: document.getElementById('m-estadio').value,
    // Goles opcionales: si se cargan, el backend lo marca como finalizado.
    goles_local: document.getElementById('m-goles-local').value,
    goles_visitante: document.getElementById('m-goles-visitante').value,
  };

  try {
    const res = await fetch('/api/admin/partidos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...cabeceraAuth() },
      body: JSON.stringify(cuerpo),
    });
    if (res.ok) {
      formPartido.reset();
      cargarConteoPartidos();
      // Si el visor esta mirando esa misma fecha, lo refrescamos.
      verPartidosDeFecha();
    } else {
      const datos = await res.json();
      errorPartido.textContent = datos.error || 'No se pudo cargar el partido';
    }
  } catch {
    errorPartido.textContent = 'No se pudo conectar con el servidor';
  }
});

// Ver los partidos de una temporada + fecha para editarlos o borrarlos.
async function verPartidosDeFecha() {
  const temporada = document.getElementById('v-temporada').value;
  const fecha = document.getElementById('v-fecha').value;
  if (!temporada || !fecha) return;

  try {
    const res = await fetch(`/api/fixture?temporada=${temporada}&fecha=${fecha}`);
    const partidos = await res.json();
    dibujarAdminPartidos(partidos);
  } catch {
    listaAdminPartidos.innerHTML = '<li class="vacio">No se pudo cargar.</li>';
  }
}

// Dibuja cada partido con campos para resultado/estado y boton de borrar.
function dibujarAdminPartidos(partidos) {
  listaAdminPartidos.innerHTML = '';
  if (!partidos.length) {
    listaAdminPartidos.innerHTML = '<li class="vacio">No hay partidos en esa fecha.</li>';
    return;
  }

  const estados = ['proximo', 'en_juego', 'finalizado', 'suspendido'];

  for (const p of partidos) {
    const li = document.createElement('li');
    li.className = 'jugador';
    const opciones = estados
      .map((e) => `<option value="${e}" ${e === p.estado ? 'selected' : ''}>${e}</option>`)
      .join('');

    li.innerHTML = `
      <div class="editar-partido">
        <div class="editar-equipo">
          <span class="equipo-nombre">${escaparHtml(p.local)}</span>
          <input type="number" class="gol-input" value="${p.goles_local ?? ''}" placeholder="-" />
        </div>
        <div class="editar-equipo">
          <span class="equipo-nombre">${escaparHtml(p.visitante)}</span>
          <input type="number" class="gol-input" value="${p.goles_visitante ?? ''}" placeholder="-" />
        </div>
        <div class="editar-partido-controles">
          <select class="select-estado">${opciones}</select>
          <button type="button" class="btn-guardar">Guardar</button>
          <button type="button" class="btn-borrar">Borrar partido</button>
        </div>
      </div>
    `;

    const [golL, golV] = li.querySelectorAll('.gol-input');
    const selEstado = li.querySelector('.select-estado');

    const btnGuardar = li.querySelector('.btn-guardar');
    btnGuardar.addEventListener('click', async () => {
      const estadoNuevo = selEstado.value;
      btnGuardar.disabled = true;
      btnGuardar.textContent = 'Guardando...';
      try {
        const res = await fetch(`/api/admin/partidos/${p.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', ...cabeceraAuth() },
          body: JSON.stringify({
            goles_local: golL.value === '' ? null : Number(golL.value),
            goles_visitante: golV.value === '' ? null : Number(golV.value),
            estado: estadoNuevo,
          }),
        });
        if (res.ok) {
          btnGuardar.textContent = 'Guardado ✅';
          if (estadoNuevo === 'finalizado') {
            const temp = document.getElementById('v-temporada').value;
            const fecha = document.getElementById('v-fecha').value;
            descargarBackupFecha(temp, fecha);
          }
        } else {
          btnGuardar.textContent = 'Error ❌';
          btnGuardar.disabled = false;
        }
      } catch {
        btnGuardar.textContent = 'Error ❌';
        btnGuardar.disabled = false;
      }
    });

    li.querySelector('.btn-borrar').addEventListener('click', async () => {
      if (!confirm(`¿Borrar el partido ${p.local} vs ${p.visitante}?\nEsta acción no se puede deshacer.`)) return;
      await fetch(`/api/admin/partidos/${p.id}`, { method: 'DELETE', headers: cabeceraAuth() });
      cargarConteoPartidos();
      verPartidosDeFecha();
    });

    listaAdminPartidos.appendChild(li);
  }
}

// Descarga un JSON con todos los pronósticos de una fecha (backup automático).
async function descargarBackupFecha(temporada, fecha) {
  if (!temporada || !fecha) return;
  try {
    const res = await fetch(
      `/api/admin/backup-fecha?temporada=${encodeURIComponent(temporada)}&fecha=${encodeURIComponent(fecha)}`,
      { headers: cabeceraAuth() }
    );
    if (!res.ok) return;
    const datos = await res.json();
    const blob = new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup-prode-${temporada}-fecha${fecha}.json`;
    a.click();
    URL.revokeObjectURL(url);
  } catch {
    // si falla, no interrumpimos el flujo
  }
}

document.getElementById('btn-ver-fecha').addEventListener('click', verPartidosDeFecha);

// ----- Configuracion del torneo (premio + torneo activo) -----

const formConfig = document.getElementById('form-config');
const estadoConfig = document.getElementById('estado-config');

// Trae la configuracion actual y llena: el formulario, el datalist y los
// desplegables de temporada del Fixture (carga manual + editar por fecha).
async function cargarConfig() {
  try {
    let activa = '';
    const res = await fetch('/api/admin/config', { headers: cabeceraAuth() });
    if (res.ok) {
      const cfg = await res.json();
      activa = cfg.temporada_activa || '';
      document.getElementById('cfg-premio').value = cfg.premio || '';
      document.getElementById('cfg-torneo').value = activa;
    }

    const resT = await fetch('/api/fixture/temporadas');
    if (resT.ok) {
      const temporadas = (await resT.json()).map((t) => t.temporada);

      // Datalist del torneo activo (en Config).
      document.getElementById('lista-temporadas').innerHTML =
        temporadas.map((t) => `<option value="${escaparHtml(t)}"></option>`).join('');

      // Desplegables de temporada en el Fixture.
      const opciones = temporadas.map((t) => `<option value="${escaparHtml(t)}">${escaparHtml(t)}</option>`).join('');
      const mTemp = document.getElementById('m-temporada');
      const vTemp = document.getElementById('v-temporada');
      mTemp.innerHTML = opciones;
      vTemp.innerHTML = `<option value="">Elegí temporada…</option>` + opciones;
      // En la carga manual, dejamos preseleccionado el torneo activo.
      if (activa && temporadas.includes(activa)) mTemp.value = activa;

      // Selector de torneo en "Anunciar campeón" e "Historial".
      const campTorneo = document.getElementById('noti-campeon-torneo');
      const histTorneo = document.getElementById('hist-torneo');
      if (campTorneo) {
        campTorneo.innerHTML = opciones;
        if (activa && temporadas.includes(activa)) campTorneo.value = activa;
      }
      if (histTorneo) {
        histTorneo.innerHTML = opciones;
        if (activa && temporadas.includes(activa)) histTorneo.value = activa;
      }
    }
  } catch {
    // si falla, dejamos los campos como esten
  }
}

formConfig.addEventListener('submit', async (evento) => {
  evento.preventDefault();

  // Confirmacion de seguridad (por si se toca sin querer).
  const torneo = document.getElementById('cfg-torneo').value;
  const aviso = `¿Guardar la configuración?\n\nTorneo activo: "${torneo}"\n\nSi cambiaste el torneo activo, la tabla pasará a mostrar ese torneo (el anterior queda guardado).`;
  if (!confirm(aviso)) {
    return;
  }

  estadoConfig.textContent = 'Guardando...';
  try {
    const res = await fetch('/api/admin/config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...cabeceraAuth() },
      body: JSON.stringify({
        premio: document.getElementById('cfg-premio').value,
        temporada_activa: document.getElementById('cfg-torneo').value,
      }),
    });
    estadoConfig.textContent = res.ok ? 'Guardado ✅' : 'No se pudo guardar';
  } catch {
    estadoConfig.textContent = 'No se pudo conectar con el servidor';
  }
});

// Recordatorio generico al grupo por WhatsApp.
document.getElementById('btn-recordatorio').addEventListener('click', () => {
  const img = document.getElementById('noti-recordatorio-img');
  enviarWhatsApp('⏰ ¡Recordatorio del Prode!\nNo te olvides de cargar tus pronósticos de la próxima fecha antes de que empiecen los partidos. ⚽🔮', img);
});

// Compartir tabla (Notificaciones): toma el grupo del desplegable.
document.getElementById('btn-noti-tabla').addEventListener('click', () => {
  const sel = document.getElementById('noti-tabla-grupo');
  const id = sel.value;
  if (!id) { alert('Primero creá un grupo.'); return; }
  const grupo = gruposCache.find((g) => g.id === id);
  const img = document.getElementById('noti-tabla-img');
  compartirTabla(id, grupo ? grupo.nombre : '', img);
});

// Anunciar campeon (Notificaciones): grupo + torneo elegidos + frase editable.
document.getElementById('btn-noti-campeon').addEventListener('click', () => {
  const id = document.getElementById('noti-campeon-grupo').value;
  if (!id) { alert('Primero creá un grupo.'); return; }
  const torneo = document.getElementById('noti-campeon-torneo').value;
  const frase = document.getElementById('noti-campeon-frase').value;
  const img = document.getElementById('noti-campeon-img');
  anunciarCampeon(id, torneo, frase, img);
});

// ----- Historial de torneos -----

let historialCache = null; // guarda el ultimo historial cargado para compartirlo

function renderizarHistorial(datos) {
  const { tabla, destacados, torneo } = datos;
  const medallas = ['🥇', '🥈', '🥉'];

  const filasTabla = tabla.map((t, i) => `
    <div class="hist-fila">
      <span class="hist-pos">${medallas[i] || t.posicion + 'º'}</span>
      <span class="hist-nombre">${renderAvatar(t.avatar)} ${escaparHtml(t.nombre)}</span>
      <span class="hist-pts">${t.puntos} pts</span>
      <span class="hist-extra">${t.exactos} exactos · ${t.efectividad}%</span>
    </div>`).join('');

  let bloqueDestacados = '';
  if (destacados) {
    const { masExactos, mejorFecha, mejorEfectividad } = destacados;
    bloqueDestacados = `
      <div class="hist-destacados">
        <h3 class="subtitulo-mini">Destacados</h3>
        <div class="hist-dest-item">🎯 Más exactos: <strong>${escaparHtml(masExactos.nombres.join(' y '))}</strong> (${masExactos.cantidad})</div>
        ${mejorFecha ? `<div class="hist-dest-item">🔥 Mejor fecha: <strong>${escaparHtml(mejorFecha.nombre)}</strong> — Fecha ${mejorFecha.fecha} (${mejorFecha.puntos} pts)</div>` : ''}
        <div class="hist-dest-item">📊 Mayor efectividad: <strong>${escaparHtml(mejorEfectividad.nombre)}</strong> (${mejorEfectividad.efectividad}%)</div>
      </div>`;
  }

  document.getElementById('historial-contenido').innerHTML = `
    <h3 class="hist-titulo"><img src="images/afa_lpftransparente.png" alt="" class="logo-lpf" /> ${escaparHtml(torneo)} — Tabla final</h3>
    <div class="hist-tabla">${filasTabla}</div>
    ${bloqueDestacados}`;
  document.getElementById('historial-panel').hidden = false;
}

function textoHistorialParaWsp(datos) {
  const { tabla, destacados, torneo } = datos;
  const medallas = ['🥇', '🥈', '🥉'];
  const lineas = tabla.map((t, i) =>
    `${medallas[i] || t.posicion + 'º'} ${t.nombre} — ${t.puntos} pts (${t.exactos} exactos · ${t.efectividad}%)`
  );
  let texto = `🏆 ${torneo} — Resultado final\n\n${lineas.join('\n')}`;
  if (destacados) {
    const { masExactos, mejorFecha, mejorEfectividad } = destacados;
    texto += `\n\n⭐ Destacados\n🎯 Más exactos: ${masExactos.nombres.join(' y ')} (${masExactos.cantidad})`;
    if (mejorFecha) texto += `\n🔥 Mejor fecha: ${mejorFecha.nombre} — Fecha ${mejorFecha.fecha} (${mejorFecha.puntos} pts)`;
    texto += `\n📊 Mayor efectividad: ${mejorEfectividad.nombre} (${mejorEfectividad.efectividad}%)`;
  }
  return texto;
}

document.getElementById('btn-ver-historial').addEventListener('click', async () => {
  const grupoId = document.getElementById('hist-grupo').value;
  const torneo = document.getElementById('hist-torneo').value;
  if (!grupoId || !torneo) { alert('Elegí un grupo y un torneo.'); return; }

  const btn = document.getElementById('btn-ver-historial');
  btn.disabled = true;
  btn.textContent = 'Cargando...';
  try {
    const res = await fetch(
      `/api/admin/historial?grupo=${encodeURIComponent(grupoId)}&torneo=${encodeURIComponent(torneo)}`,
      { headers: cabeceraAuth() }
    );
    const datos = await res.json();
    if (!res.ok) { alert(datos.error || 'No se pudo cargar.'); return; }
    if (!datos.tabla || !datos.tabla.some((t) => t.jugados > 0)) {
      alert(`No hay partidos finalizados para ${torneo} en este grupo.`);
      return;
    }
    historialCache = datos;
    renderizarHistorial(datos);
  } catch {
    alert('No se pudo conectar con el servidor.');
  } finally {
    btn.disabled = false;
    btn.textContent = '🔍 Ver torneo finalizado';
  }
});

document.getElementById('btn-compartir-historial').addEventListener('click', () => {
  if (!historialCache) return;
  const img = document.getElementById('hist-img');
  enviarWhatsApp(textoHistorialParaWsp(historialCache), img);
});

// ----- Pestañas del panel de admin -----
const tabsAdmin = document.querySelectorAll('.tab-admin');
const panelesAdmin = document.querySelectorAll('.tab-panel');
tabsAdmin.forEach((tab) => {
  tab.addEventListener('click', () => {
    tabsAdmin.forEach((t) => t.classList.toggle('activo', t === tab));
    panelesAdmin.forEach((p) => { p.hidden = p.dataset.panel !== tab.dataset.tab; });
  });
});

verificarSesion();

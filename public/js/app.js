// app.js — Splash screen: verifica el servidor y redirige al destino correcto.

async function verificarServidor() {
  const estado = document.getElementById('estado');
  try {
    await fetch('/api/ping');
    const sesion = localStorage.getItem('jugador_sesion');
    window.location.replace(sesion ? '/fixture.html' : '/entrar.html');
  } catch (error) {
    estado.textContent = 'Error al conectar con el servidor';
    estado.style.color = '#ff1744';
  }
}

verificarServidor();

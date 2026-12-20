// util.js — Funciones compartidas del frontend.

// Escapa texto para insertarlo seguro en HTML (evita XSS con nombres, etc.).
function escaparHtml(texto) {
  if (texto == null) return '';
  return String(texto)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Renderiza un avatar: imagen circular si es un .jpg/.png, emoji si es texto legacy.
function renderAvatar(avatar, extraClass) {
  if (!avatar) return '<span class="avatar-emoji">👤</span>';
  if (/\.(jpg|jpeg|png|webp)$/i.test(avatar)) {
    const cls = extraClass ? `avatar-img ${extraClass}` : 'avatar-img';
    return `<img class="${cls}" src="images/avatares/${escaparHtml(avatar)}" alt="avatar" />`;
  }
  return `<span class="avatar-emoji">${escaparHtml(avatar)}</span>`;
}

// Captura el evento de instalacion PWA lo antes posible (Android/Chrome).
// Se guarda en window._pwaPrompt para usarlo cuando el jugador lo pida.
window._pwaPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  window._pwaPrompt = e;
});

// Botones "Actualizar": borra el cache de la PWA y recarga para traer la ultima version.
// No toca localStorage, asi que la sesion y la identidad se mantienen.
document.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-actualizar]');
  if (!btn) return;
  btn.disabled = true;
  btn.textContent = 'Actualizando...';
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
    if (window.caches) {
      const claves = await caches.keys();
      await Promise.all(claves.map((k) => caches.delete(k)));
    }
  } finally {
    location.reload();
  }
});

// Registra el Service Worker para habilitar la PWA (instalacion como app).
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

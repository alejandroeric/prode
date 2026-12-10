# Prode — Contexto del proyecto

## Qué es

Juego web privado de pronósticos de fútbol argentino para hasta 20 amigos, invitados por WhatsApp. Inspirado en Bet365/Codere: diseño oscuro, agresivo, responsive.

**Estado:** en producción en Render. El Clausura 2026 (primer campeonato) fue completado exitosamente. Listo para cargar el próximo torneo.

## Stack técnico

- Frontend: HTML + CSS + JavaScript vanilla — sin frameworks.
- Backend: Node.js con Express, corriendo en puerto 3001 (el 3000 es de otro proyecto).
- Base de datos: Supabase (cuenta gratuita).
- Deploy: Render (auto-deploy desde GitHub main).
- API de fútbol: TheSportsDB (gratuita) + API-Football como segunda fuente, conectadas vía capa intermedia intercambiable (`server/services/futbolApi.js` y `apiFootball.js`).
- Control de versiones: GitHub.
- **NO** usar Python, Flask ni SQLite.
- Cambios estructurales (split de archivos, build tools, dependencias nuevas): pedir confirmación primero.

## Decisiones ya tomadas

- Acceso por enlace mágico único via WhatsApp (sin usuario/contraseña para jugadores).
- Puntuación: 6 pts resultado exacto, 3 pts ganador/empate correcto, 0 fallo.
- Máximo 20 jugadores.
- API con capa intermedia intercambiable para poder cambiar de proveedor sin tocar el resto.
- Desempate: puntos primero, luego exactos. Si empatan en ambos, comparten el puesto.
- Supabase tiene un límite de 1000 filas por query — las consultas de pronósticos se hacen jugador por jugador para evitar truncamiento silencioso.

## Estado actual (noviembre 2026)

- Clausura 2026 completado: 16 fechas, 5 jugadores (grupo "Amigos").
- Tabla final Clausura 2026: Ariel 1°, AV y Juan Cruz 2°, George 4°, Eric 5°.
- Godoy Cruz NO juega en Clausura 2026; Aldosivi SÍ.
- Para arrancar el próximo torneo: cambiar "Torneo activo" en Configuración y cargar el nuevo fixture.

## Bugs ya resueltos (no volver a introducir)

- **Tipo en comparación de goles**: `puntosDe()` usa `Number()` en ambos lados para evitar falsos negativos por string vs number.
- **Límite 1000 filas Supabase**: `tablaDeGrupo()` consulta un jugador por vez (no `.in()` masivo).
- **Cascade delete**: borrar un partido elimina todos sus pronósticos. Hay diálogo de confirmación antes de borrar.

## Seguridad específica

- Secrets de Supabase y API keys van en `.env` del servidor — nunca en frontend ni en código fuente.
- `.env` debe estar en `.gitignore` — nunca se commitea.

## Skills relevantes

- `/ui-suite` — Suite de diseño UI completa (motion, glass, typo, colores, layout). Usar antes de cualquier tarea visual.
- `/frontend-design` — diseño oscuro/agresivo al estilo Bet365
- `/better-motion` — animaciones con valores exactos (instalada vía jakubkrehel/skills)
- `/better-ui` — polish de superficies e íconos (instalada vía jakubkrehel/skills)
- `/better-typography` — tipografía y texto (instalada vía jakubkrehel/skills)
- `/interface-review` — revisar diff de interfaz (instalada vía jakubkrehel/skills)
- `/viewport-audit` — auditar la app en todos los anchos (instalada vía jakubkrehel/skills)
- `/agent-browser` — testing de flujos de pronóstico y ranking
- `/dataviz` — tablas de puntajes y posiciones
- `/setup-audit` — audita el entorno completo de Claude Code (skills, hooks, MCPs, memoria)
- `/proactive-agent` — arquitectura proactiva; ayuda a mantener contexto entre sesiones

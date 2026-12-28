[繁體中文](./README.md) | [English](./README.en.md) | [日本語](./README.ja.md) | [Español](./README.es.md)

# VisioCortex · Entrenador Cognitivo y Visual PWA (v2.2)

**Demos en vivo:**
- GitHub Pages: https://homekt.github.io/VisioCortex/
- Vercel: https://project-z9f98.vercel.app/

Una Aplicación Web Progresiva (PWA) **Local-First y Zero-Backend** para práctica cognitiva y visual con cambio instantáneo entre **Chino tradicional, Inglés, Japonés y Español**. Integra 13 tareas cognitivas, un modo interactivo de **Auto-Demo** en cada módulo e instalación completa sin conexión, guardando el 100% de registros y preferencias en IndexedDB local.

---

## Características principales y experiencia de uso
* **Interfaz multilingüe (`繁中 / EN / 日本語 / ES`)**: Cambia de idioma al instante desde la barra superior para toda la navegación, guías científicas, narración de Auto-Demo, estímulos de Stroop y textos integrados de RSVP.
* **Auto-Demo interactiva en los 13 módulos**: Demostración animada paso a paso con narración en tiempo real, repetición y control con `Esc`, sin escribir datos de prueba en IndexedDB.
* **Pausar, abandonar y volver en cualquier momento**: Todos los módulos admiten `Esc` para pausar (ocultando estímulos y excluyendo el tiempo de pausa), abandono limpio y retorno al panel.
* **Guías científicas y analítica en 3 pistas**: Principios cognitivos, marcas personales (PB), gráficos separados por teclado/táctil/ratón y exportación/importación idempotente en JSON y CSV.
* **Modo oscuro y escalado de fuente**: Alternancia Claro/Oscuro (con paletas adaptativas en MOT y Voronoi) y tamaños de fuente Normal / Grande / XL.
* **PWA Offline-First**: Workbox almacena en caché todos los recursos estáticos y archivos de audio para funcionar sin conexión tras reinicios en frío.

---

## 13 módulos de entrenamiento cognitivo

### Búsqueda espacial y visual
1. **Tabla de Schulte**: Cuadrículas 3×3 a 9×9 y 5 **variantes geométricas Voronoi** (círculo, hexágono, octágono, rombo y cuadrado orgánico con 16/25/36/49 celdas y el `1` fijado en el centro).
2. **Seguimiento múltiple (MOT)**: 10 ensayos, física de colisión elástica y escalera simétrica multiplicativa (`×1.15` / `÷1.15`).
3. **Trail Making Test (TMT-A / TMT-B)**: Muestreo de Poisson con verificación geométrica sin cruces de 25 nodos y cálculo automático de costo de cambio ΔT en 24h.

### Velocidad y control inhibitorio
4. **Prueba de Stroop**: 48 ensayos equilibrados (16 congruentes / 24 incongruentes / 8 neutros) con estímulos multilingües y filtrado de anticipaciones `<150ms`.
5. **Tarea de Flancos (Eriksen Flanker)**: 60 ensayos equilibrados con destellos sincronizados de 200ms.
6. **Símbolos y Dígitos (SDMT)**: 12 símbolos geométricos SVG asignados aleatoriamente a dígitos 1–9 (6 ítems de práctica + 90s).
7. **Responder / esperar**: Pulsa o espera según la señal.
8. **Cambio de regla con pista**: Alterna paridad y magnitud y observa el coste del cambio.

### Memoria de trabajo y secuencias
9. **Dual N-Back**: 8 señales tonales sintetizadas (`C, H, K, L, Q, R, S, T`) combinadas con cuadrícula visual 3×3; 20 ensayos puntuados con crédito parcial.
10. **Bloques de Corsi**: Diseño asimétrico normalizado de 9 bloques con rotación/volteo aleatorio, modo directo e inverso y regla de 2 fallos.
11. **Presentación Visual Serial Rápida (RSVP)** Lectura secuencial o completa con comprensión de textos y tiempo real de lectura.
12. **Detección de cambios**: Compara patrones y registra detecciones y falsas alarmas.

### Metacognición y atención
13. **Reorientación de la atención (Attention Reset)**: Practica volver a la búsqueda del objetivo actual después de una distracción neutra (prototipo W1; no guarda en la base de datos de puntuaciones).

---

## Desarrollo local y pruebas

```bash
npm install          # Instalar dependencias
npm run dev          # Servidor de desarrollo (http://localhost:5173/)
npm test             # Ejecutar pruebas unitarias y de integración (Vitest)
npm run build        # Verificación de tipos y compilación PWA
npm run preview      # Vista previa de la PWA offline (http://localhost:4173/)
npm run test:e2e     # Ejecutar pruebas E2E con Playwright
```

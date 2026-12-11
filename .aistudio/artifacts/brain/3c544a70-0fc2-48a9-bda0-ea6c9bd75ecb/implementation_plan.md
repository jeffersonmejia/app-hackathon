# Plan Definitivo: Alerta Zaracay APK Nativo (Android Material 3, SMS sin Internet y Modo Prueba)

Plan arquitectónico y de diseño para una **aplicación móvil Android nativa (APK en Kotlin + Jetpack Compose con Material Design 3 profesional)** —sin PWA— donde el vecino se registra en segundos, visualiza su ubicación GPS, las zonas críticas del Río Pove y su ruta segura al refugio incluso sin internet, recibe e intercepta **alertas gratis por SMS sin conexión** (compatible también con teléfonos básicos sin app), e incluye un **Modo Prueba** completo independiente de tu ubicación real con un conjunto de 5 alertas simuladas.

---

## Revisión del Usuario y Decisiones Críticas

> [!IMPORTANT]
> Plan actualizado a **APK Android nativo con diseño Material 3 profesional e íconos nativos (cero PWA)**. Ten en cuenta una aclaración técnica importante de entorno antes de aprobar: este espacio de trabajo actual corre sobre **Node.js / Web** (no incluye el compilador Gradle / Android SDK para exportar el binario `.apk` compilado directamente aquí). Al aprobar el plan, se recomienda **entregar el proyecto Android nativo completo (Kotlin + Jetpack Compose + Material 3) listo para abrir en Android Studio y generar el `.apk` en 1 clic**, acompañado de una **vista móvil Material 3 interactiva en vivo aquí + la API real del servidor** para probar todo el flujo, el mapa de zonas críticas y el Modo Prueba al instante.

- **Decisión confirmada 1 — 100% APK Android Nativo (Sin PWA)**: Construido con **Kotlin + Jetpack Compose + Material 3**, aprovechando capacidades que una web no tiene: detección automática de SMS entrantes sin internet (`BroadcastReceiver`), alarma sonora/vibración de emergencia con pantalla bloqueada, base de datos local nativa (`Room` / SQLite) y GPS de alta precisión (`FusedLocationProviderClient`).
- **Decisión confirmada 2 — Estética Material Design 3 Profesional**: Sistema completo de superficies tonales M3, barra de navegación nativa (`NavigationBar`), hojas inferiores (`ModalBottomSheet`), botones segmentados, tarjetas elevadas limpias, **íconos profesionales Material Symbols Rounded** e **Adaptive Launcher Icon** oficial de Alerta Zaracay para Android.
- **Decisión confirmada 3 — Doble Cobertura SMS sin Internet**: El servidor del gemelo digital envía los SMS mediante un **teléfono Android puente** con chip ecuatoriano de SMS ilimitados ($0 adicional por mensaje). En teléfonos con el **APK instalado**, el SMS activa automáticamente la alerta visual/sonora y abre la ruta offline; en **teléfonos básicos sin APK**, el mismo SMS llega gratis a la bandeja normal de Mensajes.
- **Decisión confirmada 4 — Modo Prueba Independiente de tu Ubicación**: Funciona desde cualquier ciudad seleccionando una ubicación virtual dentro del Barrio Zaracay y ejecutando **5 pruebas de alertas** (Verde, Amarilla, Naranja, Roja y Corte de Internet) en total aislamiento respecto a alertas reales.

---

## 1. Visión General y Concepto Central

### Qué desbloquea ser un APK Android Nativo frente a una Web

1. **Intercepción Automática de Alertas SMS sin Internet**:
   - Cuando el teléfono no tiene datos móviles ni Wi-Fi pero sí señal celular (2G/3G/4G de voz), el servicio nativo (`SmsAlertReceiver`) detecta el SMS entrante con la firma de Alerta Zaracay, dispara una **notificación crítica Full-Screen con vibración y sirena** (incluso con pantalla apagada) y abre el mapa offline directamente con la ruta de evacuación trazada.
2. **Pre-Registro Nativo con GPS de Alta Precisión**:
   - Usa los servicios de ubicación nativos de Android para ubicar la vivienda en segundos sobre el Barrio Zaracay, calcular su elevación respecto al Río Pove, identificar el puente crítico cercano y asignar el refugio en cota alta (`U.E. Marista Pío XII`, `SECAP`, `I.T.S. Julio Moreno Espinosa`, `Parque Zaracay` o `Plaza Cívica GAD Municipal`).
3. **Modo Descarga Offline Nativo (Room + Mapa Local)**:
   - Descarga en almacenamiento interno del teléfono el mapa 2D vectorial/empaquetado del Barrio Zaracay, polígonos de zonas críticas, los 3 puentes (`Puente Av. Galápagos`, `Puente Av. Río Toachi`, `Puente Av. Abraham Calazacón`), los 5 refugios y tu plan paso a paso —abriendo en menos de 1 segundo en modo avión real.
4. **Modo Prueba Completo (Sin Importar tu Ubicación Real)**:
   - Permite probar toda la experiencia desde cualquier ubicación geográfica eligiendo uno de **5 puntos virtuales en Zaracay** (*Ribera Av. Galápagos*, *Puente Río Toachi*, *Calle Luis Alberto Valencia*, *Calle Chigüilpe* o *Cota Alta Parque Zaracay*) y disparando **5 escenarios de alerta** en 1 toque.

### Batería de Pruebas del Modo Prueba

| Prueba | Nivel / Severidad | Comportamiento en el APK (Simulación Aislada) |
| :--- | :--- | :--- |
| **1. Verificación / Zona Segura** | Verde (`Normal`) | Cauce estable, verifica el registro familiar y muestra el **SMS de plan fijo** guardado localmente. |
| **2. Alerta Preventiva** | Amarilla (`Vigilancia INAMHI`) | Resalta riberas bajas en ámbar, lanza notificación M3 preventiva y muestra SMS de preparación de mochila/documentos. |
| **3. Riesgo en Puentes** | Naranja (`Palizada +1.6 m`) | Marca **Puente Av. Galápagos** en alerta roja de cierre, recalcula ruta sin cruzarlo y simula SMS de evacuación para adultos mayores/niños. |
| **4. Evacuación Inmediata** | Roja (`Desbordamiento +2.6 m`) | Expande mancha crítica en el mapa, dispara **alarma/vibración de prueba + pantalla de emergencia M3**, traza ruta óptima a cota alta y muestra SMS urgente `≤160 chars`. |
| **5. Apagón de Internet + SMS** | Offline (`Modo Avión Simulado`) | Corta la red simulada dentro de la app para demostrar que mapa, zonas críticas, ruta a pie y recepción del SMS de prueba funcionan con 0 KB de internet. |

---

## 2. Experiencia de Usuario y Diseño Visual (Material Design 3 Profesional)

### Arquitectura de Pantallas y Flujos Android

1. **Pantalla *Mapa* (Inicio — Mi Ubicación y Zonas Críticas)**:
   - **TopAppBar M3** compacto (`56dp`) con título *Alerta Zaracay*, estado de red discreto (*En línea* / *Offline listo*) y acceso rápido al interruptor de *Modo Prueba*.
   - **Lienzo de Mapa 2D Táctil** ocupando la pantalla completa con el Río Pove, capas de zonas críticas por severidad, marcadores vectoriales con íconos Material Symbols para puentes y refugios, y el punto azul pulsante nativo de *Mi Ubicación*.
   - **FloatingActionButton (FAB) M3** inferior derecho para centrar GPS y **ModalBottomSheet M3** deslizable desde abajo con: distancia al río, nivel de riesgo actual, estado de puentes y botón primario tonal/filled **Trazar ruta segura a pie**.

2. **Pantalla *Registro* (Pre-Registro SMS y Modo Descarga)**:
   - Campos **OutlinedTextField M3** con validación instantánea (`+593 9...`, nombre familiar, selector de ubicación GPS o toque en mapa).
   - Tarjeta elevada M3 de **Tu Refugio Asignado** (nombre, dirección, distancia y minutos a pie).
   - Tarjeta dedicada de **Modo Descarga Offline** con `LinearProgressIndicator` M3 determinista, tamaño guardado (`2.8 MB`), fecha de sincronización y botón **Descargar / Actualizar paquete offline**.

3. **Pantalla *Pruebas* (Suite de Alertas y Ubicación Virtual)**:
   - Selector superior con **SegmentedButton / FilterChips M3** para elegir cualquiera de las **5 ubicaciones virtuales** dentro de Zaracay (sin importar tu GPS real).
   - Lista de las **5 tarjetas interactivas de prueba** con íconos profesionales Material Symbols (*CheckCircle*, *WarningAmber*, *Flood*, *EmergencyShare*, *WifiOff*), descripción clara y botón **Probar alerta**.
   - Al disparar una prueba, aparece un **banner/notificación SMS realista** arriba, se actualiza en vivo el historial de **Bandeja SMS Simulada** (mostrando texto GSM-7 y conteo `148/160`) y ofrece acción directa **Abrir ruta en el mapa**.

4. **Pantalla *Plan y Guía* (Consulta Rápida sin Internet)**:
   - Pasos numerados de evacuación por calles reales, lista de verificación de mochila de emergencia con checkboxes táctiles M3 y botón destacado de llamada directa nativa al **ECU 911** (`ACTION_DIAL`, funciona sin internet).

### Sistema Visual Material Design 3

- **Superficies Tonales M3 (Regla 60-30-10)**:
  - *Tema Claro diurno de alta legibilidad* (`surface: #F7F9FC`, `surfaceContainer: #EEF2F7`, `surfaceContainerHigh: #E3E9F2`) + *Tema Oscuro nocturno ahorro de batería* (`surface: #0D131D`, `surfaceContainer: #151E2C`, `surfaceContainerHigh: #1E2A3D`), con opción de seguir el tema del sistema Android.
  - *Color Primario y Contenedores*: Azul Protección Civil (`primary: #155EEF`, `primaryContainer: #D8E6FF`, `onPrimaryContainer: #001B47`).
  - *Colores Semánticos de Alerta (siempre acompañados de ícono + etiqueta)*:
    - *Segura*: Verde Esmeralda (`#0E7A4B` / contenedor `#D3F4E3`).
    - *Preventiva*: Ámbar (`#B45309` / contenedor `#FEF3C7`).
    - *Riesgo Puentes*: Naranja (`#C2410C` / contenedor `#FFEDD5`).
    - *Evacuación Roja*: Rojo M3 (`#BA1A1A` / contenedor `#FFDAD6`).
- **Tipografía M3 (Regla 2+1)**:
  - *Display / Headline / Title*: **Plus Jakarta Sans** (pesos 600–700, `text-wrap: balance`, sin bloques en mayúsculas gritadas).
  - *Body / Label*: **DM Sans** (15sp–16sp cuerpo, 12sp–14sp etiquetas).
  - *Coordenadas GPS, distancias, cotas y vista SMS*: **JetBrains Mono** con `tabular-nums`.
- **Iconografía Profesional y Geometría Android**:
  - **Material Symbols Rounded** (trazo limpio 24dp, relleno en pestaña activa y contorno en inactivas) para navegación, alertas, refugios (`local_hospital`, `school`, `park`, `waves`, `warning`, `sms`, `cloud_done`, `my_location`, `science`, `call`).
  - **Adaptive Launcher Icon** oficial para Android (capa frontal limpia con insignia de onda fluvial + escudo dentro de la zona segura central del 66%, fondo sólido de alto contraste para recorte circular/squircle en cualquier launcher Android).
  - **NavigationBar M3** fija inferior (`80dp` con indicador tonal activo en la pestaña seleccionada, 4 destinos: *Mapa*, *Registro*, *Pruebas*, *Guía*), objetivos táctiles mínimos de **$48 \times 48\text{dp}$** y límite estricto ≤15% en barras fijas.

### Retroalimentación Interactiva y Micro-interacciones M3

- **Movimiento Material 3 (Emphasized Easing)**: Transiciones suaves entre pestañas, apertura de hojas inferiores (`ModalBottomSheet`) y expansión de capas de alerta en ≤200 ms, respetando la preferencia de animaciones reducidas de Android.
- **Feedback Háptico y Auditivo**: Vibración diferenciada para confirmación de descarga offline vs. patrón de emergencia en la *Prueba 4 (Alerta Roja)*, con interruptor de *Silenciar sonido en pruebas* siempre visible.
- **Detección Inteligente Fuera de Zona**: Si el GPS real está fuera del polígono de Zaracay, aparece un banner limpio en el mapa: *"Estás fuera del Barrio Zaracay — Activa el Modo Prueba para simular cualquier punto del barrio"*.

---

## 3. Decisiones Clave de Producto y Trade-Offs

### Decisión 1: APK Nativo (Kotlin + Jetpack Compose + Material 3) en lugar de PWA

- **Enfoque elegido**: Aplicación Android nativa real en **Kotlin + Jetpack Compose + Material 3**, descartando PWA por completo.
- **Por qué**:
  - Permite **intercepción real de SMS entrantes sin internet** (`BroadcastReceiver`), alarmas de prioridad máxima con pantalla apagada, acceso nativo a `Room` (SQLite) y rendimiento táctil fluido en teléfonos Android de gama baja.
  - Ofrece la experiencia auténtica Material 3 (íconos adaptativos, hojas inferiores nativas, notificaciones de canal de emergencia y permisos nativos de Android).
- **Consideración práctica de distribución en Ecuador**:
  - Google Play restringe el permiso `RECEIVE_SMS` a apps de mensajería predeterminadas; por ello, el APK comunitario se distribuye directamente como **APK firmado descargable desde la web oficial del proyecto / GAD Municipal** (instalación directa en Android sin depender de restricciones de Play Store), manteniendo además la compatibilidad 100% sin app para quienes solo quieran recibir el SMS normal en su bandeja de Mensajes.

### Decisión 2: Estrategia de "SMS Gratis" sin Costo por Mensaje

- **Enfoque elegido**: **Teléfono Android Puente en el GAD o dirigencia barrial** (con chip ecuatoriano de SMS ilimitados + power bank) conectado por HTTPS autenticado a la cola del servidor Express.
- **Por qué**:
  - Recibir SMS es gratis en Ecuador y viaja por red celular de voz (sin internet).
  - Enviar desde un puente local cuesta $0 adicional por alerta frente a pasarelas cloud ($0.04–$0.08/SMS), con dosificación de 1 SMS cada 1.5–2 s y priorización por elevación de vivienda.

### Decisión 3: Aislamiento Total del Modo Prueba

- **Enfoque elegido**: Motor de simulación local independiente (`TestModeRepository`) desconectado de la cola real de envíos SMS.
- **Por qué**:
  - Garantiza que probar la *Alerta Roja* o la *Simulación Sin Internet* desde cualquier lugar del país nunca dispare mensajes reales a los vecinos ni altere el padrón comunitario.

---

## 4. Arquitectura Técnica y Estrategia de Datos *(Referencia Técnica)*

### Diagrama de Arquitectura del Sistema (APK Nativo Material 3 + Servidor Twin + Puente SMS)

```text
┌────────────────────────────────────────────────────────────────────────────┐
│            APK ANDROID NATIVO — ALERTA ZARACAY (Kotlin + Material 3)       │
│  ┌──────────────────────┐ ┌──────────────────────┐ ┌────────────────────┐  │
│  │ UI Jetpack Compose   │ │ MODO PRUEBA (Local)  │ │ Servicios Nativos  │  │
│  │ Material 3 + Symbols │ │ • 5 ubic. virtuales  │ │ • FusedLocation GPS│  │
│  │ • Mapa 2D Offline    │ │ • 5 alertas prueba   │ │ • BroadcastReceiver│  │
│  │ • Registro + Guía    │ │ • Simulador Offline  │ │   (SMS sin red)    │  │
│  │ • ModalBottomSheet   │ │ • Bandeja SMS demo   │ │ • Canal Alarma M3  │  │
│  └──────────┬───────────┘ └──────────┬───────────┘ └─────────┬──────────┘  │
│             └────────────────────────┼───────────────────────┘             │
│                                      ▼                                     │
│             ┌────────────────────────────────────────────────┐             │
│             │  Base de Datos Local Nativa (Room / SQLite) +  │             │
│             │  Paquete Offline Mapa / Zonas Críticas / Rutas │             │
│             └────────────────────────┬───────────────────────┘             │
└──────────────────────────────────────┼─────────────────────────────────────┘
                                       │ HTTPS (solo al registrar / descargar
                                       │ paquete offline; 0 KB durante alerta)
                                       ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                  SERVIDOR GEMELO DIGITAL ZARACAY (Express)                 │
│  ┌──────────────────┐   ┌───────────────────────┐   ┌───────────────────┐  │
│  │ Clima Open-Meteo │──▶│ Motor Hidrológico +   │──▶│ Cola SMS Prioriz. │  │
│  │ + Reglas INAMHI  │   │ Rutas y Refugios      │   │ GSM-7 (≤160 ch)   │  │
│  └──────────────────┘   └───────────────────────┘   └─────────┬─────────┘  │
└───────────────────────────────────────────────────────────────┼────────────┘
                                                                │ Polling HTTPS autenticado
                                                                ▼
┌────────────────────────────────────────────────────────────────────────────┐
│           TELÉFONO PUENTE ANDROID (GAD / Dirigencia + Power Bank)          │
│  • Reclama lotes priorizados por cota baja ──▶ Envía 1 SMS / 1.5s vía SIM  │
└────────────────────────────────────┬───────────────────────────────────────┘
                                     │ Señal Celular 2G/3G/4G (SIN INTERNET)
                                     ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                        TORRE / ANTENA CELULAR LOCAL                        │
└──────────────┬──────────────────────────────────────────┬──────────────────┘
               │ SMS capturado por BroadcastReceiver      │ SMS nativo gratis
               ▼                                          ▼
┌─────────────────────────────────────┐    ┌─────────────────────────────────┐
│  ANDROID CON APK ALERTA ZARACAY     │    │  CUALQUIER CELULAR SIN APK      │
│  • Sirena + Notificación crítica M3 │    │  • Llega directo a Mensajes     │
│  • Abre mapa offline y ruta a pie   │    │  • Trae calle segura y refugio  │
└─────────────────────────────────────┘    └─────────────────────────────────┘
```

### Modelo de Datos y Estado

- **Entidades Nativas Locales (`Room` / SQLite en Android)**:
  - `CitizenProfileEntity`: Teléfono `+5939XXXXXXXX`, nombre familiar, coordenadas de vivienda, sector, elevación, refugio asignado y marca de tiempo del paquete offline.
  - `OfflineZoneAndShelterEntity`: Polígonos de riesgo del Río Pove por escenario, coordenadas/estado de los 3 puentes, los 5 refugios altos y segmentos de calles reales para dibujo offline instantáneo.
  - `AlertHistoryEntity`: Historial de alertas reales interceptadas por SMS (separadas por campo `isSimulated = false`) y alertas disparadas en Modo Prueba (`isSimulated = true`).
- **Estado Reactivo UI (`StateFlow` en ViewModel)**:
  - `uiState`: ubicación activa (GPS real o virtual de prueba), escenario hidrológico activo, estado real o simulado de conectividad, ruta calculada al refugio y estado de descarga del paquete offline.
- **Backend Express + Firestore (Flujo Real)**:
  - Padrón de suscriptores validado, generador GSM-7 (`≤160` caracteres), cola atómica de envíos (`SmsJob`) y endpoints autenticados (`Bearer` token) para el teléfono puente Android y la sincronización del paquete offline del APK.

### Mapeo de Componentes Interactivos y Transiciones de Estado

- **Mapa 2D Nativo Material 3 (`ZaracayCanvasMap`)**: Permite pellizcar/arrastrar sobre el corredor del Río Pove, tocar cualquier refugio o puente para abrir su `ModalBottomSheet` con detalles, alternar capas de riesgo y trazar la polilínea de evacuación peatonal sin internet.
- **Flujo de Pre-Registro y Descarga (`RegistrationScreen`)**: Valida teléfono Ecuador, captura GPS (o selecciona punto en mapa), sincroniza con el backend y ejecuta la descarga del paquete offline con barra de progreso M3 y verificación local.
- **Consola del Modo Prueba (`TestSuiteScreen`)**: Cambia la ubicación virtual en 1 toque (ignorando el GPS real), dispara cualquiera de las 5 alertas de prueba (actualizando el mapa, lanzando notificación/alarma de prueba y agregando el SMS exacto a la bandeja simulada) y permite activar/desactivar el simulador de corte de internet.
- **Receptor SMS en Segundo Plano (`SmsAlertReceiver`)**: Parsea mensajes con formato estructurado `ALERTA ZARACAY [NIVEL]`, guarda la alerta en `Room`, dispara el canal de notificación crítica Android y abre la ruta segura offline sin requerir conexión de datos.

### Entregables Concretos al Aprobar este Plan

1. **Proyecto Android Nativo Completo (Kotlin + Jetpack Compose + Material 3)**: Listo para abrir en Android Studio y generar el `.apk` firmado, con íconos Material Symbols, Adaptive Launcher Icon, mapa 2D offline, Room, GPS, `BroadcastReceiver` SMS y las 5 pruebas del Modo Prueba.
2. **Backend Express del Gemelo Digital actualizado**: Endpoints de pre-registro de vecinos, paquete offline descargable JSON/vectorial del Barrio Zaracay, generador GSM-7 (`≤160` chars) y cola autenticada para el teléfono puente Android.
3. **Vista Móvil Material 3 Interactiva en Vivo dentro del Gemelo Digital**: Para que puedas probar aquí mismo en el navegador el diseño Material 3, el registro, el mapa de zonas críticas, la bandeja SMS y las 5 pruebas del Modo Prueba sin esperar a compilar el APK en Android Studio.

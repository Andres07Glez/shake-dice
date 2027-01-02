# Hoja de ruta

Ideas para ampliar el público objetivo de la app más allá de "tirar 1 o 2 dados".
Ordenadas de mayor a menor impacto frente al esfuerzo.

## Ideas de funcionalidades

1. ✅ **Dados de rol (D&D, Pathfinder):** d4, d6, d8, d10, d12, d20 y d100, con ventaja y
   desventaja en el d20 y modificadores tipo `2d6+3`. Es el nicho más grande y con más
   usuarios que buscan en Play Store. Hecho (falta probarlo en el teléfono, ver más abajo):
   pantalla `src/app/rpg.tsx`, poliedros 3D en `src/components/die-poly.tsx`, geometría en
   `src/lib/polyhedra.ts`, tipos de dado en `src/lib/dice-kinds.ts` y reglas en `src/lib/rpg.ts`.
2. ✅ **Más de 2 dados (hasta 6):** sirve para Yahtzee, Risk y Catán. Hecho: selector 1–6 en
   `src/app/index.tsx` y layout por filas en `src/app/roll.tsx`. Probado en un teléfono real
   con Expo Go: tamaños, fluidez y giro de los dados al cambiar la cantidad.
3. ✅ **Presets por juego:** Catán (2d6), Monopoly (2d6 con aviso de dobles), Yahtzee
   (5 dados con retener y relanzar) y Farkle. Hecho (falta probarlo en el teléfono): lista en
   `src/app/games.tsx`, mesa en `src/app/game.tsx`, dados con retención en
   `src/components/hold-dice.tsx`, paneles de resultado en `src/components/game-panels.tsx` y
   reglas en `src/lib/games.ts`.
4. ✅ **Dados de decisión:** moneda al aire, sí/no y una ruleta con las opciones que escribe el usuario
   (2 a 20 opciones de hasta 10 letras; una opción repetida pesa el doble). Hecho y probado en el
   teléfono (moneda, sí/no y ruleta): pantalla `src/app/decide.tsx` y reglas puras en `src/lib/decide.ts`. La moneda es un
   prisma de 20 lados (`coin`, con anillo grabado) y el sí/no un d20 "oráculo" con caras verdes y rojas, los dos con
   el motor de poliedros. El personalizado empezó como un dado que cambiaba de sólido según las opciones,
   pero no se veía bien con todos los números, y se sustituyó por una **ruleta 3D**
   (`src/components/wheel.tsx`, geometría y física en `src/lib/wheel.ts`): disco inclinado con grosor
   metálico, bisel con bombillas que parpadean con el giro, un sector por opción con su color y el texto
   en radial, clavijas en cada límite y una flecha fija a la derecha (el texto ganador queda horizontal) que
   las clavijas empujan como un ticker. Gira sin parar mientras se agita y frena, enlazando con la
   velocidad, hasta dejar el sector elegido bajo la flecha; el ganador pulsa, las bombillas parpadean y
   cada sector que pasa da una vibración suave. El sorteo es exacto: un sector por opción. En la moneda y
   el sí/no las opciones se reparten por las caras en círculo (`cara % opciones`) y se elige primero la
   opción y luego una cara que la lleve. Se guarda en el teléfono (`dado:decide`). Quedan fuera por ahora:
   varios dados a la vez y guardar varias ruletas con nombre. En la web los dibujos de Skia no se pueden ver
   (falta CanvasKit y `matchFont` no funciona allí): la geometría se comprobó con scripts y una vista SVG
   calculada con las mismas constantes. En la pantalla de inicio los tres accesos (Juegos, Rol, Decidir) van
   en una fila de icono y título; se quitaron los subtítulos para no alargar una pantalla que no tiene scroll.
5. ✅ **Modo multijugador local:** hecho y probado en el teléfono. En `/games` hay una tarjeta
   **Jugadores** que abre `src/app/players.tsx`: de 1 a 6 jugadores con nombre (guardados en `dado:players`,
   `src/hooks/use-players.ts`; uno vacío es "Jugador n"). Con **1 jugador** los juegos funcionan libres, como
   siempre; con **2 o más** la mesa (`src/app/game.tsx`) lleva una partida: franja con ronda, turno y jugadores
   (`src/components/player-strip.tsx`) y un marcador que se abre al tocarla (`src/components/score-sheet.tsx`).
   Las reglas son funciones puras en `src/lib/match.ts` (probadas con un script) y la partida se guarda por
   juego en `dado:match:<juego>` (`src/hooks/use-match.ts`): se retoma si los jugadores son los mismos y, si
   cambian los nombres o su número, empieza otra.
   - **Farkle:** los puntos se suman solos al plantarse (o 0 si se arruina). Meta de 10 000: quien llega abre
     la última ronda y gana quien más tenga al acabarla (empates incluidos).
   - **Generala:** hoja completa de 13 categorías con el bonus de 35 por 63 o más en la parte alta. Al acabar
     el turno (3 tiros o **Terminar**) se abre la hoja, se toca la casilla (enseña lo que valdría) y se
     confirma; se puede tachar con 0. Acaba al llenarse todas las hojas. **Sin** regla del comodín ni bonus de
     100 por Generalas extra.
   - **Colonos y Bienes raíces:** sin puntos; solo turnos y rondas. **Pasar a …** aparece tras tirar (en Bienes
     raíces no mientras los dobles obliguen a tirar otra vez).
   Comprobado en la versión web con 3 jugadores (Generala y Farkle: turnos, hoja, guardado y retomar); los cubos
   de Colonos y Bienes raíces no se dibujan en web, así que se probaron en el teléfono, donde todo quedó bien.
   En `/players` el teclado tapaba el campo que se editaba: se arregló con el mismo cálculo de la ruleta,
   extraído a `src/hooks/use-keyboard-inset.ts` (`/decide` conserva su copia). Quedan fuera: marcador en los
   dados clásicos y de rol, y un historial de partidas.
6. **Personalización:** temas de colores (madera, neón, cristal), volumen y sonidos
   distintos. Buen lugar para monetizar con una compra única "Pro".
   - **Hecho, visto en el teléfono y dado por bueno:** sistema de temas y dos temas, **Tapete** (el de siempre) y
     **Cristal** oscuro, elegibles en Ajustes. Cada tema está en `src/constants/themes.ts` (colores, aspecto
     del d6 y fondo; `pro` marca cuáles serían de pago, hoy todos desbloqueados). Los estilos usan
     `themed((palette) => …)` (`src/hooks/use-theme.ts`) y las pantallas, `ScreenBackground`.
   - Cristal: fondo de vidrio (degradado, foco y franjas, sin texturas externas; `assets/images/glow.png` lo
     genera `scripts/make-glow.js`) y dados de vidrio **opacos** (no se dibujan las caras de atrás) con brillo,
     luz en la mesa y reflejo. El reflejo es el cubo en espejo (`reflectionSides` en `src/lib/dice3d.ts`):
     cuesta dibujar unas caras más por cubo, **medir la fluidez con 3 dados**; si baja, quitarlo poniendo
     `reflection: 0`.
   - El vidrio (`finish: 'glass'`) también alcanza a los dados de rol (3D y planos, teñidos con su color),
     la moneda (azul), el sí/no (verde y rojo) y la ruleta (metal de hielo y sectores de vidrio). En los
     poliedros no hay pasadas extra por cara; su reflejo son dos trazados y sus filos (`polyReflection`).
     **Medir la fluidez con 3 d20**, que ya era el caso más justo. Los colores de cada juego no cambian.
   - **Pendiente:** Madera y Neón. Texturas CC0 vistas (sin descargar; pedir permiso antes; sin comprobar
     que se repitan sin costuras). Tamaños del JPG 1K (Poly Haven) o del zip 1K (ambientCG):
     - Madera: Poly Haven `dark_wood` (755 KB).
     - Fieltro: ambientCG `Fabric086` (gris, se teñiría; 7,9 MB) o Poly Haven `stretch_poplin` (verde, 494 KB).
     - Mármol: ambientCG `Marble012` (blanco, 4,7 MB) o `Marble016` (negro brillante, 4,4 MB).
     - Cuero: ambientCG `Leather037` (marrón, 7,3 MB) o `Leather026` (negro liso, 6,8 MB).
     - Pergamino (para rol): ambientCG `Paper006` (4,8 MB; es papel liso, no envejecido).
     - Mazmorra: Poly Haven `medieval_blocks_06` (bloques de piedra, 514 KB).
     - Noche de neón: Poly Haven `clean_asphalt` (698 KB) o `brick_wall_10` (ladrillo oscuro, 772 KB).
     - Vidrio: nada útil; se dibuja por código.
   - **Monetización (prioridad del usuario; propuesta de enero de 2027, sin implementar):**
     - El selector en Ajustes es provisional. Con 3 temas o más, pantalla propia **Temas** (vista previa
       grande, etiqueta Pro y candado) y en Ajustes solo el acceso. Se puede hacer antes de cobrar.
     - Pago: compra única (no suscripción), un solo "Pro" que desbloquee todos los temas, con Google Play
       Billing. Precio sin decidir. Librería candidata: `expo-iap` (`react-native-purchases` añade un
       servicio externo). No funciona en Expo Go: hace falta una build de desarrollo.
     - Sin backend: la compra queda en la cuenta de Google de quien compra y se recupera preguntando a Play
       (`getAvailablePurchases`); añadir **Restaurar compras** y una copia local. Hay que confirmar cada
       compra antes de 3 días o Google la reembolsa. Sin servidor no se verifica la compra, así que se
       podría piratear: se asume para temas; el backend se revisa después.
     - Comisión consultada el 1 de enero de 2027: en Latinoamérica, 15 % hasta 1 millón de USD al año
       (hay que inscribirse en esa tarifa). El esquema nuevo de Google llega al resto del mundo a más
       tardar el 30 de septiembre de 2027: revisarlo al implementar.
     - Requisitos: cuenta de Play Console, producto creado allí y la app subida a una prueba interna.
7. ✅ **Estadísticas:** frecuencia de cada resultado, para quien quiere comprobar que sus dados "no están
   cargados". Hecho (falta probarlo en el teléfono): 📊 en la cabecera del inicio abre `src/app/stats.tsx`.
   Solo se guardan contadores por cara (`dado:stats`), no las tiradas: d4, d6, d8, d10, d12, d20, moneda y
   sí/no (`src/lib/stats.ts`, `src/hooks/use-stats.ts`). Cuentan los dados clásicos y de rol (con ventaja,
   los dos d20; cada d100 como dos d10), los juegos (solo los dados que se tiran, no los retenidos) y
   `/decide` salvo la ruleta. Se cuentan aunque "Mostrar historial" esté apagado; se borran desde la propia
   pantalla. El veredicto es una prueba chi-cuadrado al 1 %, con al menos 5 resultados esperados por cara.
8. **Detalles útiles:** (pantalla encendida: hecha en los ajustes, punto 10) widget de lanzamiento
   rápido y compartir el resultado.
9. ✅ **Agitado continuo:** mientras se agita el teléfono los dados siguen girando en el aire y
   caen al dejar de agitar (`src/hooks/use-shake.ts`, prop `shaking` de `Die3D`/`Die2D`).
   Ajustado y probado en el teléfono: `SHAKE_THRESHOLD = 2.4`, `STOP_MS = 650` y 1,2 s de
   `SHAKE_COOLDOWN_MS` en `roll.tsx` tras aterrizar (la vibración de la caída se leía como
   un agitado nuevo y contaba dos tiradas por un solo gesto).
10. ✅ **Pantalla de ajustes:** engranaje en la cabecera del inicio que abre `src/app/settings.tsx` (con
    scroll). Tiene cinco ajustes, guardados en `dado:settings` (`src/lib/storage.ts`; los campos que
    faltan en lo ya guardado toman su valor por defecto) y compartidos por toda la app con
    `useSettings` (`src/hooks/use-settings.ts`: un solo almacén en memoria con `useSyncExternalStore`, así un
    cambio en `/settings` llega al instante a los hooks de sonido; es `null` hasta la primera lectura, para no
    enseñar nada por un instante):
    - **Sonido:** el mismo silencio `dado:muted` que el botón 🔊 de cada pantalla, visto al revés.
    - **Volumen** (bajo 0,15, medio 0,5, alto 1; por defecto alto): lo aplican `useDiceSound` y `useTickSound` al
      reproductor, y al elegirlo suena el dado para oírlo.
    - **Vibración:** todas las vibraciones pasan por `src/lib/haptics.ts` (`thump`, `selection`, `notify`),
      que las apaga de una vez; `_layout.tsx` carga el ajuste al arrancar.
    - **Pantalla encendida** (por defecto activada): `useScreenAwake` (`expo-keep-awake`) en `/roll`,
      `/game` y `/decide`.
    - **Mostrar historial** (a varias personas les molestaba; por defecto activado): apagado, `/roll`
      (dados clásicos y rol) y `/decide` ocultan las últimas tiradas y dejan de anotarlas; lo ya guardado
      se conserva hasta usar **Borrar historial**.

    Comprobado en la versión web (guardado, valores por defecto con ajustes antiguos, historial en
    `/roll`); **falta probarlo en el teléfono**: que el engranaje no apriete el inicio, que la vibración y
    el volumen se noten, y que la pantalla no se apague.

**Recomendación:** publicar primero la versión actual ya limpia y, como versión 2, sumar los
dados de rol (1) junto con el selector de cantidad de dados (2).

**Estado de la v2:** el selector de cantidad (2), el agitado continuo (9) y los dados de rol (1)
están hechos. Los dados de rol son poliedros 3D reales en Skia: cada sólido sale de sus
vértices (`getPolyhedron`, que halla las caras con la envolvente convexa), se dibujan solo las
caras que miran a la cámara (son convexos, no hace falta ordenar) y `polySides` en
`src/lib/dice3d.ts` calcula la matriz de cada cara. El movimiento (agitar, caer, rebotar) se
extrajo a `src/hooks/use-die-motion.ts` y lo comparten el cubo y los poliedros. Desde 4 dados
(`FLAT_FROM_COUNT`) se usan dados planos 2D (`src/components/die-2d.tsx`) porque con muchos
cubos Skia se notaba la bajada de rendimiento. Se probó cachear el arte de las caras como
`SkPicture`, pero deformaba los cubos y se revirtió. Esta parte quedó cerrada y verificada en
el teléfono (diciembre de 2026).

## Otras mejoras pendientes

- ✅ Traducir la app a inglés (hecho y probado en el teléfono con el idioma en inglés): módulo `src/i18n/` con `es.ts` (fuente de
  verdad), `en.ts` (mismo tipo, así `tsc` avisa si falta una cadena) e `index.ts` (`useStrings()` para
  componentes, `getStrings()` para reglas). Sin librería extra, solo `expo-localization`. Cualquier idioma
  distinto del español se muestra en inglés. Las reglas (`games.ts`, `rpg.ts`) ya no llevan texto: solo ids.
  Nombres en inglés (genéricos por las marcas): Colonists, Real Estate, Yacht y Farkle. **Pendiente:** el
  nombre de la app en el launcher sigue siendo "Dados" en ambos idiomas (falta la clave `locales` de
  `app.json`), y la ficha de Play Store habrá que escribirla en los dos idiomas.
- ✅ **Teclado de la ruleta** (`src/app/decide.tsx`; hecho y probado en el teléfono): al editar las opciones había
  un hueco enorme entre el campo y el teclado. Causa: en Android a borde de pantalla `useSafeAreaInsets().bottom`
  **ya incluye el teclado** (pasó de 47 a 302 dp con un teclado de 255), así que el botón Lanzar se rellenaba con
  ese valor y `KeyboardAvoidingView` sumaba el teclado otra vez. Se quitó `KeyboardAvoidingView`: el relleno de
  abajo es lo que el teclado tapa (`overlap`: `insets.bottom` si ya lo incluye, o la altura del teclado más la
  barra si no; en iOS, la altura del teclado), menos lo que la ventana se encoja sola, y con el teclado abierto
  el botón deja 12 dp debajo. Además, tocar cualquier hueco de la pantalla cierra el teclado (`Pressable` que
  envuelve el contenido, con `keyboardShouldPersistTaps="handled"`) y **Lanzar** también lo cierra.
- ✅ **Aleatoriedad revisada** (diciembre de 2026): `rollTarget`, `rollDie` y `rollKind` salen de un único
  `Math.floor(Math.random() * n)`. Con un millón de tiradas por caso (ruleta de 2 a 20 opciones, moneda, sí/no
  y d6) las frecuencias cuadran y el chi-cuadrado queda por debajo del límite. Es normal ver rachas con pocas
  opciones: con 3, en 10 tiradas hay un 53 % de probabilidad de ver 3 iguales seguidas. `Math.random()` no es
  criptográfico; basta para esta app.
- ~~Subir el historial de tiradas~~ (hecho: ahora guarda 12).
- Si algún día hay juego competitivo entre jugadores, revisar `Math.random()` en
  `src/lib/dice3d.ts`.

## Checklist de publicación en Play Store

- [x] Quitar permisos que no se usan (micrófono, servicio en primer plano).
- [x] Quitar dependencias y assets sobrantes de la plantilla de Expo.
- [x] Nombre de paquete definitivo: `com.andresglez.dados` (no se puede
      cambiar después de publicar).
- [x] **Sonidos sin copyright:** el audio antiguo (`sonido-dado.mp3`, sin origen conocido) se
      sustituyó por dos sonidos CC0 documentados en `assets/audios/LICENSES.md`: `dice-roll.wav`
      (Freesound, PatriGrief) para dados, moneda y sí/no, y `wheel-tick.wav` (Kenney, UI Audio) para la
      ruleta. La ruleta ya no usa el sonido de dados: suena un clic por sector que pasa bajo la flecha
      (`src/hooks/use-tick-sound.ts`, 4 reproductores en rotación, mínimo 35 ms entre clics), así que con
      más opciones suena más rápido. **Pendiente:** probarlo en el teléfono (volumen, que no se corten los
      clics a toda velocidad, que el bucle de agitado de los dados siga bien con el nuevo sonido).
- [ ] Probar un APK real (aplazado hasta tener la v2 para aprovechar el cupo de builds de EAS): `npx eas-cli@latest build -p android --profile preview`
      (Skia, Reanimated 4 y React Compiler; revisar el rendimiento en gama baja).
- [ ] Ficha de Play Console: ícono 512 px, imagen destacada 1024×500, capturas,
      política de privacidad, formulario de seguridad de datos y clasificación de contenido.
- [ ] Si la cuenta de desarrollador es personal y nueva, completar la prueba cerrada que
      pida Google antes de pasar a producción (confirmar requisitos vigentes en Play Console).
- [ ] Generar el `.aab` de producción: `npx eas-cli@latest build -p android --profile production`.

## Estado para retomar en otra sesión

- Permisos verificados en el manifest: solo `INTERNET`, `VIBRATE` y `MODIFY_AUDIO_SETTINGS`.
- `tsc`, lint y `expo-doctor` pasaban (20/20) tras alinear versiones con `npx expo install --fix`.
- `npm audit` reporta 5 vulnerabilidades, todas en herramientas de compilación. No usar
  `npm audit fix --force`: bajaría Expo a la versión 52.
- Dados de rol (diciembre de 2026): `tsc`, lint y el bundle de Android pasan, y la geometría y las
  reglas se comprobaron con scripts (caras, planaridad del d10, resultado arriba, texto sin espejo,
  ventaja, críticos, d100). **Probados en el teléfono con Expo Go y dados por buenos** (el usuario
  vio bien los dados). Tras la prueba se corrigieron los contadores de `/rpg` (mantener pulsado ya
  no se queda repitiendo) y el agitado: hacen falta 2 picos seguidos para empezar y, al pasar de
  agitar a caer, los dados caen desde el aire sin volver a subir y el sonido no se reinicia
  (antes parecía una segunda tirada). La caída tras agitar sigue siendo algo distinta a la del
  botón; el usuario lo prefirió así.
  Decisiones: el d100 son dos d10 (decenas y unidades, máximo 3 tiradas); la ventaja solo existe
  en el d20 y fija un dado de juego (dos físicos); desde 4 dados físicos se usan fichas planas.
- Presets por juego (diciembre de 2026): `tsc`, lint y las reglas (probadas con un script: puntos de
  Farkle, jugadas de Yahtzee, puntos de las fichas de Catán) pasan, y los flujos de Farkle, Yahtzee,
  Catán y Monopoly se vieron funcionando en la versión web. **Sin probar en el teléfono**: cubos 3D de
  Catán y Monopoly, agitado y vibraciones. Decisiones: cada dado tiene su `rollKey`, así que al
  relanzar solo se mueven los sueltos; en Farkle lo retenido se fija en cada tirada (`FIJO`) y todos
  los dados retenidos tienen que puntuar (si no, el botón se desactiva); con los 6 puntuando se vuelve
  a tirar con todos (dados calientes); Yahtzee enseña la mejor jugada y las demás que valen; Monopoly
  manda a la cárcel con 3 dobles seguidos. Quedan fuera a propósito el marcador y el multijugador (ver 5).
  `useShake` ya no toca el acelerómetro en la web (antes fallaba al abrir una tirada ahí); los cubos
  Skia siguen sin dibujarse en la web (falta CanvasKit), así que allí solo se ven los dados planos.
- Nombres: Catán, Monopoly y Yahtzee son marcas registradas de terceros, así que la app usa nombres
  genéricos: Colonos, Bienes raíces y Generala; Farkle conserva su nombre (es un juego tradicional). Están en `GAMES`, en
  `src/lib/games.ts`; los ids internos (`catan`, `monopoly`…) no se ven. Para la ficha de Play Store,
  no nombrar las marcas ni en el título, ni en la descripción, ni en las capturas.
- Con 3 dados 3D (d6 y de rol) se colocan en triángulo (2 arriba y 1 abajo centrado) para que no se
  toquen; `layoutFor` devuelve `overlap` para acercar las filas. Verificado en el teléfono
  (diciembre de 2026): se ve bien.
- Rendimiento de los poliedros (gama media-baja, 3 dados 3D): antes d12 ~48 fps y d20 ~37 fps. Se recortó
  el trabajo por fotograma de `DiePoly`: las caras traseras (más de la mitad) van con una matriz fuera
  del lienzo en lugar de opacidad 0, la matriz de cada cara se calcula sin matrices intermedias y el d20
  no dibuja la sombra del número. Medido tras el cambio: d20 ~41 fps de promedio en 10 tiradas; el d12
  se da por bueno (~50 fps o más). Se deja así. Si en el futuro hiciera falta más: un solo `Canvas` para todos los dados (hoy es uno por
  dado) o fichas planas desde 3 dados d12/d20.
- Siguiente paso sugerido: más temas (6) y la pantalla de Temas; después, con la versión casi definitiva, el APK de `preview` y la ficha de Play Store. Sin publicar hasta entonces y sin backend: todo
  se guarda en el teléfono (`AsyncStorage`).

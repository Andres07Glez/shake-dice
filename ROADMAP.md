# Hoja de ruta

Ideas para ampliar el público objetivo de la app más allá de "tirar 1 o 2 dados".
Ordenadas de mayor a menor impacto frente al esfuerzo.

## Ideas de funcionalidades

1. **Dados de rol (D&D, Pathfinder):** d4, d6, d8, d10, d12, d20 y d100, con ventaja y
   desventaja en el d20 y modificadores tipo `2d6+3`. Es el nicho más grande y con más
   usuarios que buscan en Play Store.
2. ✅ **Más de 2 dados (hasta 6):** sirve para Yahtzee, Risk y Catán. Hecho: selector 1–6 en
   `src/app/index.tsx` y layout por filas en `src/app/roll.tsx`. Probado en un teléfono real
   con Expo Go: tamaños, fluidez y giro de los dados al cambiar la cantidad.
3. **Presets por juego:** Catán (2d6), Monopoly (2d6 con aviso de dobles), Yahtzee
   (5 dados con retener y relanzar) y Farkle.
4. **Dados con símbolos o personalizados:** caras con texto propio ("¿quién lava los
   platos?"), dado de decisiones sí/no y moneda al aire.
5. **Modo multijugador local:** turnos con nombres, marcador acumulado y quién va ganando.
6. **Personalización:** temas de colores (madera, neón, cristal), volumen y sonidos
   distintos. Buen lugar para monetizar con una compra única "Pro".
7. **Estadísticas:** frecuencia de cada resultado, para quien quiere comprobar que sus
   dados "no están cargados".
8. **Detalles útiles:** pantalla siempre encendida mientras se juega, widget de lanzamiento
   rápido y compartir el resultado.
9. ✅ **Agitado continuo:** mientras se agita el teléfono los dados siguen girando en el aire y
   caen al dejar de agitar (`src/hooks/use-shake.ts`, prop `shaking` de `Die3D`/`Die2D`).
   Ajustado y probado en el teléfono: `SHAKE_THRESHOLD = 2.4`, `STOP_MS = 650` y 1,2 s de
   `SHAKE_COOLDOWN_MS` en `roll.tsx` tras aterrizar (la vibración de la caída se leía como
   un agitado nuevo y contaba dos tiradas por un solo gesto).

**Recomendación:** publicar primero la versión actual ya limpia y, como versión 2, sumar los
dados de rol (1) junto con el selector de cantidad de dados (2).

**Estado de la v2:** el selector de cantidad (2) y el agitado continuo (9) están hechos. Falta
la idea 1 (dados de rol): se hará con poliedros 3D reales en Skia, aprovechando que ahora cada
dado calcula una sola matriz base (`dieSides` en `src/lib/dice3d.ts`). Desde 4 dados
(`FLAT_FROM_COUNT`) se usan dados planos 2D (`src/components/die-2d.tsx`) porque con muchos
cubos Skia se notaba la bajada de rendimiento. Se probó cachear el arte de las caras como
`SkPicture`, pero deformaba los cubos y se revirtió. Esta parte quedó cerrada y verificada en
el teléfono (diciembre de 2026).

## Otras mejoras pendientes

- Traducir la app a inglés (hoy solo está en español); es lo que más alcance da.
- ~~Subir el historial de tiradas~~ (hecho: ahora guarda 12).
- Si algún día hay juego competitivo entre jugadores, revisar `Math.random()` en
  `src/lib/dice3d.ts`.

## Checklist de publicación en Play Store

- [x] Quitar permisos que no se usan (micrófono, servicio en primer plano).
- [x] Quitar dependencias y assets sobrantes de la plantilla de Expo.
- [x] Nombre de paquete definitivo: `com.andresglez.dados` (no se puede
      cambiar después de publicar).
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
- Siguiente paso sugerido: dados de rol (d4–d100) como poliedros 3D en Skia, con
  modificadores y ventaja/desventaja; después presets por juego, traducción a inglés y,
  con la v2 lista, el APK de `preview` y la ficha de Play Store.

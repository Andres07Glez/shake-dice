# Dados

Lanzador de dados 3D para Android (Expo / React Native). Elige 1 o 2 dados, toca **Lanzar** o
agita el teléfono, y mira la tirada con animación, sonido y vibración.

## Desarrollo

```bash
npm install
npx expo start        # servidor de desarrollo
npx expo lint         # lint
npx tsc --noEmit      # typecheck
npx expo-doctor       # diagnóstico de dependencias y configuración
```

Instala paquetes nuevos siempre con `npx expo install <paquete>` para que la versión sea
compatible con el SDK.

## Builds (EAS)

```bash
npx eas-cli@latest build -p android --profile preview      # APK para probar en un dispositivo
npx eas-cli@latest build -p android --profile production   # AAB para Play Store
```

## Estructura

- `src/app/` — pantallas (Expo Router): `index.tsx` (elegir dados) y `roll.tsx` (lanzar).
- `src/components/` — dado 3D (`die-3d.tsx`, `die-face.tsx`).
- `src/hooks/` — sonido (`use-dice-sound.ts`) y agitar el teléfono (`use-shake.ts`).
- `src/lib/` — lógica de dados y almacenamiento local.

## Próximos pasos

Ver [ROADMAP.md](ROADMAP.md): ideas de funcionalidades y checklist de publicación.

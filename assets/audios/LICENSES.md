# Origen y licencia de los audios

Todos los sonidos de la app son **CC0 1.0 (dominio público)**: se pueden copiar, modificar y
distribuir, también con fines comerciales, sin pedir permiso ni dar crédito.
Licencia: https://creativecommons.org/publicdomain/zero/1.0/

| Archivo en la app | Se usa en | Origen | Autor | Licencia |
| --- | --- | --- | --- | --- |
| `dice-roll.wav` | Dados, juegos, rol, moneda y sí/no | https://freesound.org/people/PatriGrief/sounds/572660/ ("Dice1.wav", ID 572660, subido el 26-05-2021) | PatriGrief | CC0 (la página de Freesound la muestra como "Creative Commons 0", comprobada el 15-12-2026) |
| `wheel-tick.wav` | Clic de cada sector de la ruleta | `click5.ogg` del pack "UI Audio" de Kenney, https://kenney.nl/assets/ui-audio | Kenney Vleugels (Kenney.nl) | CC0 (`License.txt` incluido en el pack) |

## Cambios hechos a los originales

- `dice-roll.wav`: del original (WAV de 24 bits, estéreo, 2 s) se pasó a mono de 16 bits, se recortó
  la parte con sonido (de 0,45 s a 1,6 s), se normalizó el volumen y se añadieron fundidos de entrada y
  salida muy cortos. Se hizo así porque el original pesa 517 KB y los WAV de 24 bits no se reproducen bien en
  todos los Android.
- `wheel-tick.wav`: se decodificó de Ogg a WAV mono de 16 bits (iOS no reproduce Ogg).

## Pruebas para la ficha de Play Store

- Página de Freesound del sonido de dados (URL de arriba): muestra autor, ID y licencia CC0.
- `License.txt` del pack de Kenney (pack "UI Audio"): conservar la descarga original fuera del repo.
- Si se añade un audio nuevo, sumarlo a esta tabla antes de subirlo, con URL, autor y licencia
  comprobada en su página.

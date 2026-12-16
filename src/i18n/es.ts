/**
 * Textos de la app en español. Es la fuente de verdad: `Strings` sale de aquí y el resto de
 * idiomas (ver `en.ts`) tienen que tener exactamente la misma forma, así que el compilador avisa
 * si a una traducción le falta una cadena. Lo que lleva datos es una función (plurales incluidos).
 */

export const es = {
  /** Etiqueta de accesibilidad compartida por las vistas previas. */
  previewRoll: 'Lanzar vista previa',
  tapToRoll: 'Toca lanzar o agita el teléfono',
  muteOn: 'Silenciar sonido',
  muteOff: 'Activar sonido',
  roll: 'Lanzar',
  shaking: 'Agitando…',
  rolling: 'Rodando…',
  continue: 'Continuar',
  classicDice: '‹  Dados clásicos',

  diceCount: (n: number) => `${n} ${n === 1 ? 'dado' : 'dados'}`,
  advantageName: { none: '', adv: 'ventaja', dis: 'desventaja' },

  select: {
    kicker: 'LANZADOR DE DADOS',
    title: '¿Con cuántos\ndados juegas?',
    chooseCount: 'Elige cuántos',
    chooseHint: 'De 1 a 6 dados, según el juego',
    range: (n: number) => (n === 1 ? 'Un solo lanzamiento, del 1 al 6' : `Suma de los ${n} dados, del ${n} al ${n * 6}`),
    gamesLabel: 'Juegos de mesa',
    gamesTitle: 'Juegos',
    rpgLabel: 'Dados de rol',
    rpgTitle: 'Rol',
    pickOption: 'Elige una opción',
    decideLabel: 'Dados de decisión',
    decideTitle: 'Decidir',
    settingsLabel: 'Ajustes',
  },

  settings: {
    back: '‹  Volver',
    backLabel: 'Volver al inicio',
    kicker: 'AJUSTES',
    title: 'A tu manera',
    soundTitle: 'Sonido',
    soundHelp: 'Los dados y la ruleta suenan al lanzar. También puedes silenciarlo con el 🔊 de cada pantalla.',
    volumeTitle: 'Volumen',
    volumeLevels: { low: 'Bajo', medium: 'Medio', high: 'Alto' },
    hapticsTitle: 'Vibración',
    hapticsHelp: 'El teléfono vibra al lanzar, al aterrizar los dados y al pasar cada sector de la ruleta.',
    keepAwakeTitle: 'Pantalla encendida',
    keepAwakeHelp: 'No se apaga sola mientras tiras los dados, juegas o decides.',
    historyTitle: 'Mostrar historial',
    historyHelp: 'Enseña las últimas tiradas bajo los dados. Si lo apagas, tampoco se guardan.',
    clearHistory: 'Borrar historial',
    historyCleared: 'Historial borrado',
  },

  decide: {
    backLabel: 'Volver a los dados clásicos',
    kicker: 'DECISIONES',
    title: 'Que decida\nel azar',
    modes: { coin: 'Moneda', yesno: 'Sí / No', custom: 'Personalizado' },
    heads: 'Cara',
    tails: 'Cruz',
    yes: 'Sí',
    no: 'No',
    facesSection: 'CARAS DEL DADO',
    faceLabel: (n: number) => `Cara ${n}`,
    addFace: 'Añadir cara',
    removeFace: (n: number) => `Quitar la cara ${n}`,
    needTwo: 'Escribe al menos 2 caras para tirar',
    resultLabel: (face: string) => `Resultado: ${face}`,
  },

  rollScreen: {
    changeLabel: 'Cambiar número de dados',
    change: '‹  Cambiar dados',
    critical: '¡Crítico!',
    fumble: '¡Pifia!',
    recent: 'ÚLTIMAS TIRADAS',
    rollLabel: 'Lanzar dados',
    dropped: (kept: number, dropped: number) => `${kept}  (descartado ${dropped})`,
  },

  rpg: {
    backLabel: 'Volver a los dados clásicos',
    kicker: 'DADOS DE ROL',
    title: 'Prepara\ntu tirada',
    sidesLabel: (n: number) => `Dado de ${n} caras`,
    count: 'Cantidad',
    modifier: 'Modificador',
    less: (label: string) => `Menos ${label.toLowerCase()}`,
    more: (label: string) => `Más ${label.toLowerCase()}`,
    advantageSection: 'VENTAJA / DESVENTAJA · SOLO D20',
    advantageOptions: { none: 'Normal', adv: 'Ventaja', dis: 'Desventaja' },
    withAdvantage: (name: string) => `Con ${name}`,
  },

  gamesScreen: {
    back: 'Volver',
    kicker: 'JUEGOS DE MESA',
    title: '¿A qué\njugamos?',
    subtitle: 'Los dados y las reglas de cada juego, listos para tirar.',
  },

  /** Nombres genéricos: los juegos reales son marcas de terceros (ver ROADMAP). */
  games: {
    catan: { name: 'Colonos', help: 'Con los puntos de probabilidad y el aviso del ladrón' },
    monopoly: { name: 'Bienes raíces', help: 'Cuenta los dobles seguidos y avisa de la cárcel' },
    yahtzee: { name: 'Generala', help: 'Retén dados, relanza y mira qué jugada llevas' },
    farkle: { name: 'Farkle', help: 'Retén lo que puntúa, suma el turno o plántate' },
  },

  table: {
    backLabel: 'Volver a los juegos',
    back: '‹  Juegos',
    newTurn: 'Nuevo turno',
    releaseDie: 'Suelta algún dado',
    rerollLeft: (left: number) => `Relanzar · ${left} ${left === 1 ? 'tiro' : 'tiros'}`,
    pickDice: 'Elige dados',
    rerollAll: (n: number) => `Relanzar los ${n}`,
    rerollFree: (n: number) => `Relanzar ${n} ${n === 1 ? 'dado' : 'dados'}`,
    stand: 'Plantarse',
    finish: 'Terminar',
  },

  dieState: {
    die: (value: number, state: 'free' | 'held' | 'locked') =>
      `Dado ${value}${state === 'locked' ? ', fijado' : state === 'held' ? ', retenido' : ''}`,
    locked: 'FIJO',
    held: 'RETENIDO',
  },

  panels: {
    catanRobber: '¡Ladrón! Mueve el ladrón; con más de 7 cartas, descartas la mitad',
    catanProduce: 'Producen las casillas con este número',
    monopolyJail: '¡Tres dobles seguidos! Directo a la cárcel',
    monopolyDoubles: '¡Dobles! Mueve y vuelve a tirar',
    monopolyMove: (n: number) => `Avanza ${n} casillas`,
    doublesRow: 'DOBLES SEGUIDOS',
    doublesLabel: (streak: number, max: number) => `Dobles seguidos: ${streak} de ${max}`,
    rollsRow: 'TIROS',
    rollsLeft: (n: number) => `Te quedan ${n} ${n === 1 ? 'tiro' : 'tiros'}`,
    points: (n: number) => `${n} ${n === 1 ? 'punto' : 'puntos'}`,
    noRollsLeft: 'Sin tiros: apunta la jugada',
    releaseToReroll: 'Suelta algún dado para relanzar',
    tapToKeep: 'Toca los dados que quieras guardar',
    farkle: '¡Farkle!',
    farkleLost: 'Ningún dado puntúa: pierdes los puntos del turno',
    standsWith: 'TE PLANTAS CON',
    turnPoints: 'PUNTOS DEL TURNO',
    standNote: 'Apunta los puntos y pasa el turno',
    hotDice: '¡Dados calientes! Tiras otra vez los 6',
    tapScoring: 'Toca los dados que puntúan para retenerlos',
    kept: (n: number) => `Retenidos: +${n}`,
    notScoring: 'Esos dados no puntúan juntos',
    farkleLegend: '1 = 100 · 5 = 50 · trío = n×100 (tres 1 = 1000)',
  },

  combos: {
    yahtzee: 'Generala',
    large: 'Escalera grande',
    small: 'Escalera pequeña',
    full: 'Full',
    four: 'Póker',
    three: 'Trío',
    chance: 'Azar',
  },
};

export type Strings = typeof es;

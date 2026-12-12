import type { Strings } from './es';

/** English texts. Same shape as `es.ts`: the compiler flags any missing or extra string. */
export const en: Strings = {
  previewRoll: 'Roll preview',
  tapToRoll: 'Tap roll or shake your phone',
  muteOn: 'Mute sound',
  muteOff: 'Turn sound on',
  roll: 'Roll',
  shaking: 'Shaking…',
  rolling: 'Rolling…',
  continue: 'Continue',
  classicDice: '‹  Classic dice',

  diceCount: (n) => `${n} ${n === 1 ? 'die' : 'dice'}`,
  advantageName: { none: '', adv: 'advantage', dis: 'disadvantage' },

  select: {
    kicker: 'DICE ROLLER',
    title: 'How many\ndice are you using?',
    chooseCount: 'Choose how many',
    chooseHint: 'From 1 to 6 dice, depending on the game',
    range: (n) => (n === 1 ? 'A single roll, from 1 to 6' : `Sum of the ${n} dice, from ${n} to ${n * 6}`),
    gamesLabel: 'Board games',
    gamesTitle: 'Games',
    gamesSubtitle: 'Colonists, Yacht…',
    rpgLabel: 'Role-playing dice',
    rpgTitle: 'RPG',
    rpgSubtitle: 'd4 to d100',
    pickOption: 'Pick an option',
  },

  rollScreen: {
    changeLabel: 'Change number of dice',
    change: '‹  Change dice',
    critical: 'Critical hit!',
    fumble: 'Critical fail!',
    recent: 'RECENT ROLLS',
    rollLabel: 'Roll dice',
    dropped: (kept, dropped) => `${kept}  (dropped ${dropped})`,
  },

  rpg: {
    backLabel: 'Back to classic dice',
    kicker: 'ROLE-PLAYING DICE',
    title: 'Set up\nyour roll',
    sidesLabel: (n) => `${n}-sided die`,
    count: 'Quantity',
    modifier: 'Modifier',
    less: (label) => `Decrease ${label.toLowerCase()}`,
    more: (label) => `Increase ${label.toLowerCase()}`,
    advantageSection: 'ADVANTAGE / DISADVANTAGE · D20 ONLY',
    advantageOptions: { none: 'Normal', adv: 'Advantage', dis: 'Disadvantage' },
    withAdvantage: (name) => `With ${name}`,
  },

  gamesScreen: {
    back: 'Back',
    kicker: 'BOARD GAMES',
    title: 'What shall\nwe play?',
    subtitle: 'The dice and rules of each game, ready to roll.',
  },

  /** Generic names: the real games are third-party trademarks (see ROADMAP). */
  games: {
    catan: { name: 'Colonists', help: 'With probability dots and the robber alert' },
    monopoly: { name: 'Real Estate', help: 'Tracks doubles in a row and warns you about jail' },
    yahtzee: { name: 'Yacht', help: 'Hold dice, reroll and see what hand you have' },
    farkle: { name: 'Farkle', help: 'Hold what scores, add up your turn or bank it' },
  },

  table: {
    backLabel: 'Back to the games',
    back: '‹  Games',
    newTurn: 'New turn',
    releaseDie: 'Release a die',
    rerollLeft: (left) => `Reroll · ${left} ${left === 1 ? 'roll' : 'rolls'} left`,
    pickDice: 'Pick dice',
    rerollAll: (n) => `Reroll all ${n}`,
    rerollFree: (n) => `Reroll ${n} ${n === 1 ? 'die' : 'dice'}`,
    stand: 'Bank it',
    finish: 'Finish',
  },

  dieState: {
    die: (value, state) => `Die ${value}${state === 'locked' ? ', locked' : state === 'held' ? ', held' : ''}`,
    locked: 'LOCKED',
    held: 'HELD',
  },

  panels: {
    catanRobber: 'Robber! Move the robber; with more than 7 cards, discard half',
    catanProduce: 'Tiles with this number produce',
    monopolyJail: 'Three doubles in a row! Straight to jail',
    monopolyDoubles: 'Doubles! Move and roll again',
    monopolyMove: (n) => `Move ${n} spaces`,
    doublesRow: 'DOUBLES IN A ROW',
    doublesLabel: (streak, max) => `Doubles in a row: ${streak} of ${max}`,
    rollsRow: 'ROLLS',
    rollsLeft: (n) => `${n} ${n === 1 ? 'roll' : 'rolls'} left`,
    points: (n) => `${n} ${n === 1 ? 'point' : 'points'}`,
    noRollsLeft: 'No rolls left: score your hand',
    releaseToReroll: 'Release a die to reroll',
    tapToKeep: 'Tap the dice you want to keep',
    farkle: 'Farkle!',
    farkleLost: 'No die scores: you lose the turn points',
    standsWith: 'YOU BANK',
    turnPoints: 'TURN POINTS',
    standNote: 'Write down the points and pass the turn',
    hotDice: 'Hot dice! Roll all 6 again',
    tapScoring: 'Tap the scoring dice to hold them',
    kept: (n) => `Held: +${n}`,
    notScoring: "Those dice don't score together",
    farkleLegend: '1 = 100 · 5 = 50 · three of a kind = n×100 (three 1s = 1000)',
  },

  combos: {
    yahtzee: 'Yacht',
    large: 'Large straight',
    small: 'Small straight',
    full: 'Full house',
    four: 'Four of a kind',
    three: 'Three of a kind',
    chance: 'Chance',
  },
};

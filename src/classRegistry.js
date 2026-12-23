// Реєстр класів і рас: усе, що потрібно вікну (Classes.jsx), зібрано в один об’єкт на клас або расу.
import * as cult from './cultivatorData'
import { PATHS as CULT_PATHS } from './cultivatorPaths'
import * as pup from './puppeteerData'
import { PATHS as PUP_PATHS } from './puppeteerPaths'
import * as gam from './gamerData'
import { PATHS as GAM_PATHS } from './gamerPaths'
import * as soul from './sealedSoulData'
import * as beast from './primalBeastData'
import { SPIRITS } from './primalSpirits'
import * as vamp from './ancientVampireData'
import * as demon from './demonData'

const T = (uk, ru) => ({ uk, ru })

// Вкладки: [ключ, вигляд, підпис]; вигляд 'blocks' бере блоки з поля blocks класу
const OVERVIEW = ['overview', 'overview', T('Огляд', 'Обзор')]
const TABLE = ['table', 'table', T('Таблиця', 'Таблица')]
const FEATS = ['features', 'features', T('Риси', 'Черты')]
const PATHS_TAB = ['paths', 'paths', T('Підкласи', 'Подклассы')]

export const CLASSES = [
  {
    meta: cult.CLASS,
    intro: cult.INTRO,
    basics: cult.BASICS,
    levels: cult.LEVELS,
    features: cult.FEATURES,
    paths: CULT_PATHS,
    pathSpells: T(cult.UI.uk.pathSpells, cult.UI.ru.pathSpells),
    table: {
      rank: cult.rankLabel,
      marks: new Set(cult.TRIALS.map((t) => t.lv)),
      mark: T(cult.UI.uk.mark, cult.UI.ru.mark),
      prepared: T(cult.UI.uk.prepared, cult.UI.ru.prepared),
      note: T(cult.UI.uk.tableNote, cult.UI.ru.tableNote),
    },
    tabs: [OVERVIEW, TABLE, FEATS, ['ranks', 'ranks', T(cult.UI.uk.tabs.ranks, cult.UI.ru.tabs.ranks)], ['trials', 'trials', T(cult.UI.uk.tabs.trials, cult.UI.ru.tabs.trials)], PATHS_TAB],
    focus: '50% 12%',
    fx: 'qi',
  },
  {
    meta: pup.CLASS,
    intro: pup.INTRO,
    basics: pup.BASICS,
    levels: pup.LEVELS,
    features: pup.FEATURES,
    paths: PUP_PATHS,
    table: {
      cols: pup.COLS,
      marks: [5, 11, 17],
      note: T(
        'Нитки — скільки всього можна тримати водночас: Лялька займає 1, Мертвий 2, Живий 3. Удари — скільки ударів за хід роблять усі маріонетки разом. Готові Ляльки — скільки їх у вашій скрині.',
        'Нити — сколько всего можно держать одновременно: Кукла занимает 1, Мёртвый 2, Живой 3. Удары — сколько ударов за ход делают все марионетки вместе. Готовые Куклы — сколько их в вашем сундуке.'
      ),
    },
    tabs: [OVERVIEW, TABLE, FEATS, ['puppets', 'blocks', pup.TAB.label], ['paths', 'paths', T('Школи', 'Школы')]],
    blocks: pup.TAB.blocks,
    focus: '50% 40%',
    fx: 'strings',
  },
  {
    meta: gam.CLASS,
    intro: gam.INTRO,
    basics: gam.BASICS,
    levels: gam.LEVELS,
    features: gam.FEATURES,
    paths: GAM_PATHS,
    pathSpells: T('Заклинання Гри (завжди підготовлені)', 'Заклинания Игры (всегда подготовлены)'),
    table: {
      extra: { uk: gam.EXTRA_COL.uk, ru: gam.EXTRA_COL.ru, values: gam.EXTRA_COL.values },
      prepared: T('Заклинання', 'Заклинания'),
      note: T(
        'Фішки = половина рівня (вгору) + модифікатор Харизми. Комірки — стандартна таблиця повного заклинача; кожна комірка — це Карта.',
        'Фишки = половина уровня (вверх) + модификатор Харизмы. Ячейки — стандартная таблица полного заклинателя; каждая ячейка — это Карта.'
      ),
    },
    tabs: [OVERVIEW, TABLE, FEATS, ['cards', 'blocks', gam.TAB.label], PATHS_TAB],
    blocks: gam.TAB.blocks,
    focus: '50% 14%',
    fx: 'cards',
  },
  {
    meta: soul.CLASS,
    intro: soul.INTRO,
    basics: soul.BASICS,
    levels: soul.LEVELS,
    features: soul.FEATURES,
    table: {
      cols: soul.COLS,
      marks: [12, 18],
      note: T(
        'Комірок заклинань немає. Відлуння — кількість атак і кістка шкоди; Дар — бонус, який отримує носій; Написи — скільки заклинань ви можете кинути по одному разу на день. Заряди всіх вмінь зібрані на вкладці «Заряди й пара».',
        'Ячеек заклинаний нет. Отзвук — количество атак и кость урона; Дар — бонус, который получает носитель; Надписи — сколько заклинаний вы можете прочитать по одному разу в день. Заряды всех умений собраны на вкладке «Заряды и пара».'
      ),
    },
    tabs: [OVERVIEW, TABLE, FEATS, ['forms', 'blocks', soul.FORMS_TAB.label], ['pair', 'blocks', soul.PAIR_TAB.label]],
    blocksBy: { forms: soul.FORMS_TAB.blocks, pair: soul.PAIR_TAB.blocks },
    focus: '12% 50%',
    ratio: '1 / 1',
    fx: 'soul',
  },
  {
    meta: beast.CLASS,
    intro: beast.INTRO,
    basics: beast.BASICS,
    levels: beast.LEVELS,
    features: beast.FEATURES,
    spirits: SPIRITS,
    stageLabel: { uk: (n) => ['I етап · 3–9 рівні', 'II етап · 10–16 рівні', 'III етап · 17–20 рівні'][n - 1], ru: (n) => ['I этап · 3–9 уровни', 'II этап · 10–16 уровни', 'III этап · 17–20 уровни'][n - 1] },
    table: {
      cols: beast.COLS,
      marks: [3, 10, 17],
      note: T(
        'Перлини — заряди, що повертаються після короткого відпочинку. Лініями позначено рівні, на яких Дух еволюціонує.',
        'Жемчужины — заряды, которые возвращаются после короткого отдыха. Линиями отмечены уровни, на которых Дух эволюционирует.'
      ),
    },
    tabs: [OVERVIEW, TABLE, FEATS, ['spirits', 'spirits', T('Духи й еволюції', 'Духи и эволюции')], ['human', 'blocks', beast.HUMAN_TAB.label]],
    blocksBy: { human: beast.HUMAN_TAB.blocks },
    focus: '50% 22%',
    fx: 'beast',
  },
]

export const RACES = [
  {
    meta: vamp.RACE,
    intro: vamp.INTRO,
    basics: vamp.BASICS,
    levels: vamp.LEVELS,
    features: vamp.FEATURES,
    table: {
      cols: vamp.COLS,
      marks: [3, 7, 11, 15, 20],
      note: T(
        'Рівень — це рівень персонажа, а не класу. Кров — запас, з якого оплачуються всі сили раси. Лініями позначено нові перетворення.',
        'Уровень — это уровень персонажа, а не класса. Кровь — запас, из которого оплачиваются все силы расы. Линиями отмечены новые превращения.'
      ),
    },
    tabs: [OVERVIEW, TABLE, FEATS, ['blood', 'blocks', vamp.BLOOD_TAB.label], ['shapes', 'blocks', vamp.SHAPES_TAB.label]],
    blocksBy: { blood: vamp.BLOOD_TAB.blocks, shapes: vamp.SHAPES_TAB.blocks },
    focus: '70% 0%',
    fx: 'blood',
  },
  {
    meta: demon.RACE,
    intro: demon.INTRO,
    basics: demon.BASICS,
    levels: demon.LEVELS,
    features: demon.FEATURES,
    table: {
      cols: demon.COLS,
      marks: [3, 5, 7, 10],
      note: T(
        'Рівень — це рівень персонажа, а не класу. Перше число біля Вогняної Кулі та Клейма показує, скільки разів їх можна застосувати до довгого відпочинку.',
        'Уровень — это уровень персонажа, а не класса. Первое число у Огненного Шара и Клейма показывает, сколько раз их можно применить до долгого отдыха.'
      ),
    },
    tabs: [OVERVIEW, TABLE, FEATS],
    focus: '50% 10%',
    fx: 'fire',
  },
]

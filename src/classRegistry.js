// Реєстр класів: усе, що потрібно вікну «Класи» (Classes.jsx), зібрано в один об’єкт на клас.
import * as cult from './cultivatorData'
import { PATHS as CULT_PATHS } from './cultivatorPaths'
import * as pup from './puppeteerData'
import { PATHS as PUP_PATHS } from './puppeteerPaths'
import * as gam from './gamerData'
import { PATHS as GAM_PATHS } from './gamerPaths'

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
    pathSpells: T('Заклинання Школи (завжди підготовлені)', 'Заклинания Школы (всегда подготовлены)'),
    table: {
      extra: { uk: pup.EXTRA_COL.uk, ru: pup.EXTRA_COL.ru, values: pup.EXTRA_COL.values },
      prepared: T('Заклинання', 'Заклинания'),
      note: T(
        'Ляльки — скільки Ляльок ви тримаєте одночасно (бонус майстерності − 1). Комірки — стандартна таблиця повного заклинача.',
        'Куклы — сколько Кукол вы держите одновременно (бонус мастерства − 1). Ячейки — стандартная таблица полного заклинателя.'
      ),
    },
    tabs: [OVERVIEW, TABLE, FEATS, ['puppets', 'blocks', pup.TAB.label], PATHS_TAB],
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
]

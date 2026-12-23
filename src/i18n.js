import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

const resources = {
  uk: {
    translation: {
      brand: 'Таверна Пригод',
      nav: { gods: 'Боги', newGods: 'Нові боги', artifacts: 'Артефакти', weapons: 'Зброя', armor: 'Броня', worlds: 'Світи', pets: 'Питомці', classes: 'Класи', races: 'Раси', casino: 'Казино', dice: 'Кубик', menu: 'Меню' },
      skip: 'Перейти до вмісту',
      title: 'Твоя легенда починається тут',
      text: 'Світи, герої та дракони вже чекають. Кинь кубик і дізнайся, що приготувала доля.',
      cta: 'Почати пригоду',
      roll: 'Кинути d20',
      hint: 'Натисни на кубик, щоб кинути',
      hold: 'Утримуй 5 секунд — відкриються всі кубики',
      crit: 'Критичний успіх!',
      fail: 'Критичний провал…',
      footer: 'Нехай щастить на кубиках.',
      tray: { title: 'Кубики', hint: 'Обери кубик, щоб кинути', close: 'Закрити', history: 'Останні кидки' },
    },
  },
  ru: {
    translation: {
      brand: 'Таверна Приключений',
      nav: { gods: 'Боги', newGods: 'Новые боги', artifacts: 'Артефакты', weapons: 'Оружие', armor: 'Броня', worlds: 'Миры', pets: 'Питомцы', classes: 'Классы', races: 'Расы', casino: 'Казино', dice: 'Кубик', menu: 'Меню' },
      skip: 'Перейти к содержимому',
      title: 'Твоя легенда начинается здесь',
      text: 'Миры, герои и драконы уже ждут. Брось кубик и узнай, что приготовила судьба.',
      cta: 'Начать приключение',
      roll: 'Бросить d20',
      hint: 'Нажми на кубик, чтобы бросить',
      hold: 'Удерживай 5 секунд — откроются все кубики',
      crit: 'Критический успех!',
      fail: 'Критический провал…',
      footer: 'Пусть везёт на кубиках.',
      tray: { title: 'Кубики', hint: 'Выбери кубик, чтобы бросить', close: 'Закрыть', history: 'Последние броски' },
    },
  },
}

let saved = 'uk'
try {
  saved = localStorage.getItem('lang') || 'uk'
} catch {
  // localStorage may be unavailable; fall back to Ukrainian
}

i18n.use(initReactI18next).init({
  resources,
  lng: saved,
  fallbackLng: 'uk',
  interpolation: { escapeValue: false },
})

export default i18n

import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

const resources = {
  uk: {
    translation: {
      brand: 'Таверна Пригод',
      nav: { gods: 'Боги', newGods: 'Нові боги', artifacts: 'Артефакти', weapons: 'Зброя', worlds: 'Світи', dice: 'Кубик' },
      title: 'Твоя легенда починається тут',
      text: 'Світи, герої та дракони вже чекають. Кинь кубик і дізнайся, що приготувала доля.',
      cta: 'Почати пригоду',
      roll: 'Кинути d20',
      hint: 'Натисни на кубик, щоб кинути',
      crit: 'Критичний успіх!',
      fail: 'Критичний провал…',
      footer: 'Нехай щастить на кубиках.',
      tray: { title: 'Кубики', hint: 'Обери кубик, щоб кинути', close: 'Закрити', history: 'Останні кидки' },
    },
  },
  ru: {
    translation: {
      brand: 'Таверна Приключений',
      nav: { gods: 'Боги', newGods: 'Новые боги', artifacts: 'Артефакты', weapons: 'Оружие', worlds: 'Миры', dice: 'Кубик' },
      title: 'Твоя легенда начинается здесь',
      text: 'Миры, герои и драконы уже ждут. Брось кубик и узнай, что приготовила судьба.',
      cta: 'Начать приключение',
      roll: 'Бросить d20',
      hint: 'Нажми на кубик, чтобы бросить',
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

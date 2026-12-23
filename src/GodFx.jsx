import SceneCanvas from './SceneCanvas'
import { asterod, chronaar, demonic, elisara, grondar, jarrok, krovar, liorella, logrian, veleziva } from './godScenesOld'
import { LOOK } from './sceneLook'
import { azhepshnik, grikk, ogreh, tarven, vehta, velma, vesperea } from './godScenesNew'

/* Вхідна анімація бога: грає один раз, коли відкрито його сторінку (або перемкнуто стрілкою на нього). */
export const GOD_SCENES = {
  chronaar, // час: годинник перемотує назад
  veleziva, // земля й урожай: колоски виростають
  logrian, // мандрівник між світами: портал і сторінки
  liorella, // азарт: кубики й монети
  krovar, // лють битви: криваві удари
  jarrok, // свобода й гра: завіса, конфеті
  grondar, // ковальство: молот і іскри
  elisara, // краса: квітка й пелюстки
  demonic, // хаос: вир і глітч
  asterod, // астрономія: сузір’я й орбіти
  ogreh, // невдача: розбите дзеркало
  grikk, // самозванці: корони й фальшиві монети
  velma, // мертві: свічки й душі
  vehta, // дороги: компас і шлях
  tarven, // стійкість: стіна щитів
  azhepshnik, // простір: диригент, сітка, мотузки
  vesperea, // свята: два келихи, стрічка вина, іскри
}

export default function GodIntro({ id }) {
  return <SceneCanvas make={GOD_SCENES[id]} look={LOOK[id]} />
}

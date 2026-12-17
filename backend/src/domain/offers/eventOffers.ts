/**
 * Рекомендації флориста до кожної події: упаковка, шаблони привітань,
 * декор, палітра та квіти, які пасують до свята.
 */
export interface EventOffer {
  eventCode: string;
  packaging: { optionCode: string; reason: string };
  greeting: { optionCode: string; texts: string[] };
  decor: { optionCodes: string[]; palette: string[]; flowerHints: string[]; advice: string };
}

const OFFERS: Record<string, EventOffer> = {
  wedding: {
    eventCode: 'wedding',
    packaging: { optionCode: 'pack-silk', reason: 'Шовкова обмотка ніжки — класика букета нареченої' },
    greeting: { optionCode: 'card-premium', texts: ['Нехай ваше кохання цвіте щодня!', 'Щастя, гармонії та довгих років разом!'] },
    decor: {
      optionCodes: ['ribbon-satin-white', 'extra-pearls'],
      palette: ['#ffffff', '#fdf1f3', '#f7d6e0', '#c8d5b9'],
      flowerHints: ['Троянда біла', 'Півонія', 'Гіпсофіла', 'Евкаліпт'],
      advice: 'Компактна округла форма, світла палітра, перлинні шпильки.',
    },
  },
  birthday: {
    eventCode: 'birthday',
    packaging: { optionCode: 'pack-hatbox', reason: 'Капелюшна коробка — ефектний подарунок, не потребує вази' },
    greeting: {
      optionCode: 'card-classic',
      texts: ['З днем народження! Нехай кожен день буде яскравим, як цей букет!', 'Усмішок, натхнення та здійснення мрій!'],
    },
    decor: {
      optionCodes: ['ribbon-satin-color', 'extra-topper'],
      palette: ['#ff7f50', '#ffd166', '#ef476f', '#06d6a0'],
      flowerHints: ['Гербера', 'Хризантема кущова', 'Альстромерія', 'Троянда червона'],
      advice: 'Яскраві контрастні кольори, топпер «Happy Birthday».',
    },
  },
  valentine: {
    eventCode: 'valentine',
    packaging: { optionCode: 'pack-heartbox', reason: 'Коробка-серце підкреслює романтичний настрій' },
    greeting: { optionCode: 'card-premium', texts: ['Ти — моє найкраще «так»!', 'Кохаю тебе більше, ніж квіти люблять сонце.'] },
    decor: {
      optionCodes: ['ribbon-satin-red', 'extra-topper'],
      palette: ['#c1121f', '#e5383b', '#ffccd5', '#ffffff'],
      flowerHints: ['Троянда червона', 'Тюльпан', 'Гіпсофіла'],
      advice: 'Червоні троянди непарною кількістю, топпер-серце.',
    },
  },
  funeral: {
    eventCode: 'funeral',
    packaging: { optionCode: 'pack-none', reason: 'Траурні квіти зазвичай без яскравої упаковки' },
    greeting: { optionCode: 'card-mourning', texts: ['Світла памʼять', 'Сумуємо разом із вами'] },
    decor: {
      optionCodes: ['ribbon-mourning'],
      palette: ['#ffffff', '#6c757d', '#2b2d42', '#adb5bd'],
      flowerHints: ['Хризантема біла', 'Лілія', 'Троянда біла'],
      advice: 'Парна кількість квітів, стримана біло-зелена гама, траурна стрічка.',
    },
  },
  anniversary: {
    eventCode: 'anniversary',
    packaging: { optionCode: 'pack-basket', reason: 'Кошик — солідний подарунок до ювілею' },
    greeting: { optionCode: 'card-premium', texts: ['З ювілеєм! Міцного здоровʼя та щасливих років!'] },
    decor: {
      optionCodes: ['ribbon-satin-color'],
      palette: ['#9d4edd', '#ffb703', '#fb8500', '#ffffff'],
      flowerHints: ['Лілія', 'Троянда червона', 'Хризантема кущова'],
      advice: 'Обʼємна композиція у кошику, насичені кольори.',
    },
  },
  universal: {
    eventCode: 'universal',
    packaging: { optionCode: 'pack-craft', reason: 'Крафт-папір — універсальний і екологічний варіант' },
    greeting: { optionCode: 'card-classic', texts: ['Просто так — щоб ти усміхнулась 🙂', 'Гарного дня!'] },
    decor: {
      optionCodes: [],
      palette: ['#e75480', '#ffffff', '#8bc34a'],
      flowerHints: ['Тюльпан', 'Альстромерія', 'Евкаліпт'],
      advice: 'Будь-яка сезонна палітра.',
    },
  },
};

/** Рекомендації до події; для невідомої події або букета без події — універсальні. */
export function getEventOffer(eventCode: string | null | undefined): EventOffer {
  return (eventCode && OFFERS[eventCode]) || OFFERS.universal;
}

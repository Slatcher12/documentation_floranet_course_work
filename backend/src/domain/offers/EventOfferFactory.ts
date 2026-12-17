/**
 * GoF Abstract Factory — "сімейства" супутніх товарів і порад під подію.
 *
 * Для кожної події (весілля, день народження, День Валентина, похорон…)
 * фабрика створює узгоджений набір обʼєктів: рекомендовану упаковку,
 * шаблон листівки та декор і палітру. Продукти однієї фабрики гарантовано
 * поєднуються між собою (наприклад, траурна стрічка ніколи не потрапить
 * у весільний набір).
 */
export interface PackagingSuggestion {
  optionCode: string;
  reason: string;
}

export interface GreetingTemplate {
  optionCode: string;
  texts: string[];
}

export interface DecorSuggestion {
  optionCodes: string[];
  palette: string[];
  flowerHints: string[];
  advice: string;
}

export interface EventOfferFactory {
  readonly eventCode: string;
  createPackaging(): PackagingSuggestion;
  createGreeting(): GreetingTemplate;
  createDecor(): DecorSuggestion;
}

class WeddingOfferFactory implements EventOfferFactory {
  readonly eventCode = 'wedding';
  createPackaging(): PackagingSuggestion {
    return { optionCode: 'pack-silk', reason: 'Шовкова обмотка ніжки — класика букета нареченої' };
  }
  createGreeting(): GreetingTemplate {
    return {
      optionCode: 'card-premium',
      texts: ['Нехай ваше кохання цвіте щодня!', 'Щастя, гармонії та довгих років разом!'],
    };
  }
  createDecor(): DecorSuggestion {
    return {
      optionCodes: ['ribbon-satin-white', 'extra-pearls'],
      palette: ['#ffffff', '#fdf1f3', '#f7d6e0', '#c8d5b9'],
      flowerHints: ['Троянда біла', 'Півонія', 'Гіпсофіла', 'Евкаліпт'],
      advice: 'Компактна округла форма, світла палітра, перлинні шпильки.',
    };
  }
}

class BirthdayOfferFactory implements EventOfferFactory {
  readonly eventCode = 'birthday';
  createPackaging(): PackagingSuggestion {
    return { optionCode: 'pack-hatbox', reason: 'Капелюшна коробка — ефектний подарунок, не потребує вази' };
  }
  createGreeting(): GreetingTemplate {
    return {
      optionCode: 'card-classic',
      texts: ['З днем народження! Нехай кожен день буде яскравим, як цей букет!', 'Усмішок, натхнення та здійснення мрій!'],
    };
  }
  createDecor(): DecorSuggestion {
    return {
      optionCodes: ['ribbon-satin-color', 'extra-topper'],
      palette: ['#ff7f50', '#ffd166', '#ef476f', '#06d6a0'],
      flowerHints: ['Гербера', 'Хризантема кущова', 'Альстромерія', 'Троянда червона'],
      advice: 'Яскраві контрастні кольори, топпер «Happy Birthday».',
    };
  }
}

class ValentineOfferFactory implements EventOfferFactory {
  readonly eventCode = 'valentine';
  createPackaging(): PackagingSuggestion {
    return { optionCode: 'pack-heartbox', reason: 'Коробка-серце підкреслює романтичний настрій' };
  }
  createGreeting(): GreetingTemplate {
    return { optionCode: 'card-premium', texts: ['Ти — моє найкраще «так»!', 'Кохаю тебе більше, ніж квіти люблять сонце.'] };
  }
  createDecor(): DecorSuggestion {
    return {
      optionCodes: ['ribbon-satin-red', 'extra-topper'],
      palette: ['#c1121f', '#e5383b', '#ffccd5', '#ffffff'],
      flowerHints: ['Троянда червона', 'Тюльпан', 'Гіпсофіла'],
      advice: 'Червоні троянди непарною кількістю, топпер-серце.',
    };
  }
}

class FuneralOfferFactory implements EventOfferFactory {
  readonly eventCode = 'funeral';
  createPackaging(): PackagingSuggestion {
    return { optionCode: 'pack-none', reason: 'Траурні квіти зазвичай без яскравої упаковки' };
  }
  createGreeting(): GreetingTemplate {
    return { optionCode: 'card-mourning', texts: ['Світла памʼять', 'Сумуємо разом із вами'] };
  }
  createDecor(): DecorSuggestion {
    return {
      optionCodes: ['ribbon-mourning'],
      palette: ['#ffffff', '#6c757d', '#2b2d42', '#adb5bd'],
      flowerHints: ['Хризантема біла', 'Лілія', 'Троянда біла'],
      advice: 'Парна кількість квітів, стримана біло-зелена гама, траурна стрічка.',
    };
  }
}

class AnniversaryOfferFactory implements EventOfferFactory {
  readonly eventCode = 'anniversary';
  createPackaging(): PackagingSuggestion {
    return { optionCode: 'pack-basket', reason: 'Кошик — солідний подарунок до ювілею' };
  }
  createGreeting(): GreetingTemplate {
    return { optionCode: 'card-premium', texts: ['З ювілеєм! Міцного здоровʼя та щасливих років!'] };
  }
  createDecor(): DecorSuggestion {
    return {
      optionCodes: ['ribbon-satin-color'],
      palette: ['#9d4edd', '#ffb703', '#fb8500', '#ffffff'],
      flowerHints: ['Лілія', 'Троянда червона', 'Хризантема кущова'],
      advice: 'Обʼємна композиція у кошику, насичені кольори.',
    };
  }
}

/** Фабрика за замовчуванням — для універсальних букетів без події. */
class UniversalOfferFactory implements EventOfferFactory {
  readonly eventCode = 'universal';
  createPackaging(): PackagingSuggestion {
    return { optionCode: 'pack-craft', reason: 'Крафт-папір — універсальний і екологічний варіант' };
  }
  createGreeting(): GreetingTemplate {
    return { optionCode: 'card-classic', texts: ['Просто так — щоб ти усміхнулась 🙂', 'Гарного дня!'] };
  }
  createDecor(): DecorSuggestion {
    return {
      optionCodes: [],
      palette: ['#e75480', '#ffffff', '#8bc34a'],
      flowerHints: ['Тюльпан', 'Альстромерія', 'Евкаліпт'],
      advice: 'Будь-яка сезонна палітра.',
    };
  }
}

const FACTORIES: Record<string, () => EventOfferFactory> = {
  wedding: () => new WeddingOfferFactory(),
  birthday: () => new BirthdayOfferFactory(),
  valentine: () => new ValentineOfferFactory(),
  funeral: () => new FuneralOfferFactory(),
  anniversary: () => new AnniversaryOfferFactory(),
};

export function getEventOfferFactory(eventCode: string | null | undefined): EventOfferFactory {
  return (eventCode && FACTORIES[eventCode]?.()) || new UniversalOfferFactory();
}

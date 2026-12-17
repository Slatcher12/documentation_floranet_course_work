import { money } from '../api/client';
import { ProductOption } from '../api/types';

const GROUPS: { kind: ProductOption['kind']; title: string; single: boolean }[] = [
  { kind: 'packaging', title: 'Упаковка', single: true },
  { kind: 'ribbon', title: 'Стрічка', single: true },
  { kind: 'card', title: 'Листівка', single: true },
  { kind: 'extra', title: 'Доповнення', single: false },
];

/** Вибір опцій-декораторів (одна упаковка/стрічка/листівка, будь-яка кількість доповнень). */
export function OptionPicker({
  options,
  selected,
  onChange,
  recommended = [],
}: {
  options: ProductOption[];
  selected: number[];
  onChange: (ids: number[]) => void;
  recommended?: string[];
}) {
  const toggle = (opt: ProductOption, single: boolean) => {
    if (selected.includes(opt.id)) return onChange(selected.filter((id) => id !== opt.id));
    const sameKind = single ? options.filter((o) => o.kind === opt.kind).map((o) => o.id) : [];
    onChange([...selected.filter((id) => !sameKind.includes(id)), opt.id]);
  };
  return (
    <div className="option-groups">
      {GROUPS.map((g) => (
        <div key={g.kind} className="option-group">
          <div className="option-group-title">{g.title}</div>
          <div className="option-list">
            {options
              .filter((o) => o.kind === g.kind)
              .map((o) => (
                <button
                  type="button"
                  key={o.id}
                  className={`option ${selected.includes(o.id) ? 'selected' : ''}`}
                  onClick={() => toggle(o, g.single)}
                >
                  {recommended.includes(o.code) && <span className="rec" title="Рекомендовано для події">★</span>}
                  {o.name}
                  <span className="muted small">{o.price ? `+${money(o.price)}` : 'безкоштовно'}</span>
                </button>
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// Расчёт цены. Один и тот же файл использует экран заказа и сервер.
export const ORDER_LEVELS = ['bronze', 'silver', 'gold', 'premium'];
export const levelOf = (levels, ltv) => [...levels].sort((a, b) => b.from - a.from).find(l => ltv >= l.from) || levels[0];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export const gear = (cat, service) => (cat.equipment || []).filter(x => x.on !== false).map(x => ({ ...x, fixed: (x.services || []).includes(service) }));

// Средства магазина. forSale: клиент покупает. forUse: мастер использует в уборке. Скрытый товар и товар без остатка выбрать нельзя.
const inStock = cat => (cat.products || []).filter(x => x.on !== false && x.stock > 0);
export const forSale = cat => inStock(cat).filter(x => x.buy !== false);
export const forUse = cat => inStock(cat).filter(x => x.use);

export function quote(cat, d, client) {
  const s = cat.services.find(x => x.id === d.service) || cat.services[0], S = cat.settings;
  const level = levelOf(S.levels, client?.ltv || 0), lines = [], area = clamp(Math.round(+d.area || S.baseArea), 10, 1000);
  let sum = 0, hours = 0, furniture = 0;
  const add = (t, v, q) => { lines.push({ t, v, q }); sum += v; };
  if (s.kind === 'area') {
    add(s.title, s.price, null);
    const over = Math.max(0, area - S.baseArea), baths = clamp(+d.baths || 1, 1, 9);
    if (over) add({ ru: 'Площадь сверх {n} м²'.replace('{n}', S.baseArea), kk: '{n} м²-ден артық аудан'.replace('{n}', S.baseArea) }, over * s.perM2, `+${over} м²`);
    if (baths > 1) add({ ru: 'Дополнительный санузел', kk: 'Қосымша санторап' }, (baths - 1) * s.bath, `× ${baths - 1}`);
    hours = s.hours[0] + (s.hours[1] - s.hours[0]) * clamp(over / 80, 0, 1);
    for (const x of cat.extras) { const n = clamp(+d.extras?.[x.id] || 0, 0, x.max || 1); if (n && x.on !== false) { const free = x.id === 'eco' && level.eco; add(x.title, free ? 0 : x.price * n, n > 1 ? `× ${n}` : free ? { ru: 'бесплатно', kk: 'тегін' } : null); hours += x.hours * n; } }
  }
  for (const x of cat.furniture) { const n = clamp(+d.items?.[x.id] || 0, 0, 50); if (n && x.on !== false) { const v = x.price * n; furniture += v; add(x.title, v, x.unit === 'm2' ? `${n} м²` : `× ${n}`); hours += x.hours * n; } }
  if (s.kind === 'items') {
    if (sum && sum < s.price) add({ ru: 'Доплата до минимального заказа', kk: 'Ең аз тапсырысқа дейінгі қосымша' }, s.price - sum, null);
    hours = Math.max(s.hours[0], hours);
  }
  const crew = s.kind === 'area' ? Math.max(s.crew, Math.ceil(area / s.crewArea)) : 1;
  if (s.kind === 'area' && hours > s.hours[1]) hours = Math.min(hours, s.hours[1] + 2);
  hours = Math.round(hours * 2) / 2;
  // Оборудование: входит в услугу или выбрано клиентом. Без тарифа сумма не меняется.
  const equip = gear(cat, s.id).filter(x => x.fixed || d.equip?.[x.id]).map(x => x.id);
  for (const x of gear(cat, s.id)) if (equip.includes(x.id) && x.price) add(x.title, Math.round(x.price * (x.unit === 'hour' ? hours : x.unit === 'm2' ? (s.kind === 'area' ? area : 1) : 1)), x.unit === 'hour' ? { ru: `× ${hours} ч`, kk: `× ${hours} сағ` } : x.unit === 'm2' && s.kind === 'area' ? `× ${area} м²` : null);
  const off = [];
  const combo = s.kind === 'area' && furniture ? Math.round(furniture * S.combo / 100) : 0;
  if (combo) off.push({ t: { ru: `Комбо-скидка на химчистку ${S.combo}%`, kk: `Химиялық тазалауға комбо-жеңілдік ${S.combo}%` }, v: combo });
  const base = sum - combo, best = [
    { p: level.discount, t: { ru: `Скидка ${level.name} ${level.discount}%`, kk: `${level.name} жеңілдігі ${level.discount}%` } },
    { p: S.repeat[d.repeat]?.off || 0, t: { ru: `Скидка за регулярность ${S.repeat[d.repeat]?.off}%`, kk: `Тұрақтылық жеңілдігі ${S.repeat[d.repeat]?.off}%` } },
    { p: d.promoPct || 0, t: { ru: `Промокод ${d.promoPct}%`, kk: `Промокод ${d.promoPct}%` } },
  ].sort((a, b) => b.p - a.p)[0];
  if (best.p && base) off.push({ t: best.t, v: Math.round(base * best.p / 100) });
  let total = base - (best.p ? Math.round(base * best.p / 100) : 0);
  // Товары магазина. Скидки уборки на товары не действуют.
  let goods = 0; for (const x of cat.products || []) { const n = clamp(Math.round(+d.products?.[x.id] || 0), 0, 99); if (n && x.on !== false && x.buy !== false) { goods += x.price * n; add(x.title, x.price * n, `× ${n}`); } }
  // Средства, которые клиент выбрал для своей уборки. Цена за одну уборку. Остаток не меняется.
  const use = forUse(cat).filter(x => d.use?.[x.id]).map(x => ({ id: x.id, t: x.title, v: x.usePrice || 0 }));
  for (const x of use) { goods += x.v; add(x.t, x.v, x.v ? { ru: 'для уборки', kk: 'тазалыққа' } : { ru: 'для уборки, без доплаты', kk: 'тазалыққа, қосымша ақысыз' }); }
  total += goods;
  const points = d.usePoints ? Math.min(client?.points || 0, Math.floor(total * S.pointsMax / 100)) : 0;
  if (points) { off.push({ t: { ru: 'Оплата баллами', kk: 'Ұпаймен төлеу' }, v: points }); total -= points; }
  return { service: s.id, lines, off, sum, total, goods, use, equip, points, hours, crew, level: level.id, cashback: Math.round(Math.max(0, total - goods) * level.cashback / 100), ok: sum - goods > 0 };
}

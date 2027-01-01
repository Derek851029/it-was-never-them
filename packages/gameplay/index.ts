import { items, shelves, waterId } from "../content";
import { random } from "../shared";
import { shops, type Building } from "../world";
export const empty = () => items.map(() => 0);
export const catalog = (name: string) => shelves[shops.indexOf(name)] ?? [];
const staple = (id: number) => [0, 3, waterId, 6, 8].includes(id);
export function stock(name: string, r: () => number) {
  const goods = empty();
  // Keep the original starting rolls and world RNG sequence, with a floor
  // for the stock left on the shelves when play begins at 14:00.
  for (const id of catalog(name))
    goods[id] = Math.max(staple(id) ? 10 : 8, 5 + Math.floor(r() * 8));
  return goods;
}

// One slot starts at 06:00, the other at 18:00. Absolute world minutes
// (including the date) and saved counts fully determine the next delivery.
const slot = (minute: number) => Math.floor((minute - 360) / 720);
export function deliveryLabel(minute: number) {
  const next = slot(minute) + 1;
  const left = 360 + next * 720 - minute;
  const hours = Math.floor(left / 60),
    minutes = left % 60;
  return (
    "下次補貨 " +
    (next % 2 ? "18:00" : "06:00") +
    " · 還有 " +
    (hours ? hours + " 小時" : "") +
    (minutes ? " " + minutes + " 分" : "")
  );
}

export function restock(
  seed: number,
  blocks: Building[],
  inventory: number[][],
  before: number,
  now: number,
) {
  const last = slot(now);
  // A morning reset supersedes any older deliveries, even across a time jump.
  for (let i = Math.max(slot(before) + 1, last - (last % 2)); i <= last; i++) {
    const roll = random(seed ^ Math.imul(i + 1, 0x9e3779b1));
    for (const b of blocks) {
      if (!b.store) continue;
      const goods = inventory[b.id];
      for (const id of catalog(b.kind)) {
        const priority = staple(id);
        if (i % 2) {
          goods[id] += priority
            ? 4 + Math.floor(roll() * 2)
            : 3 + Math.floor(roll() * 3);
        } else {
          goods[id] = priority
            ? 12 + Math.floor(roll() * 4)
            : 8 + Math.floor(roll() * 8);
        }
      }
    }
  }
}

const valid = (n: number) => Number.isSafeInteger(n) && n > 0;
export class Pack {
  cash = 420;
  bag = empty();
  selected = 0;
  charge = 100;
  durability = 6;
  constructor() {
    this.bag[12] = 1;
  }
  get chargePercent() {
    // Reserve 0% for an exhausted lamp.
    return Math.ceil(this.charge);
  }
  get feedLabel() {
    return this.selected === waterId ? "給水" : "餵食";
  }
  get weight() {
    return this.bag.reduce((w, n, i) => w + n * items[i][2], 0);
  }
  private capacityError(id: number, n: number) {
    if (!Number.isInteger(id) || !items[id] || !valid(n))
      return "物品或數量無效";
    if (this.weight + items[id][2] * n > 14 + 1e-10)
      return "超過背包負重上限 14 kg";
    if (!this.bag[id] && this.bag.filter(Boolean).length >= 11)
      return "背包欄位已滿，最多 11 種物品";
    return "";
  }
  add(id: number, n = 1) {
    if (this.capacityError(id, n)) return false;
    this.bag[id] += n;
    return true;
  }
  take(id: number, n = 1) {
    if (!valid(n) || !Number.isInteger(id) || !this.bag[id] || this.bag[id] < n)
      return false;
    this.bag[id] -= n;
    return true;
  }
  buy(goods: number[], id: number, n = 1) {
    if (!Number.isInteger(id) || !items[id]) return "商品無效";
    if (!valid(n)) return "購買數量無效";
    const [name, price] = items[id];
    if (!goods[id]) return name + "已售罄";
    if (goods[id] < n) return "庫存不足，" + name + "只剩 " + goods[id] + " 份";
    if (price * n > this.cash)
      return "餘額不足，還差 $" + (price * n - this.cash);
    const why = this.capacityError(id, n);
    if (why) return why;
    this.bag[id] += n;
    goods[id] -= n;
    this.cash -= price * n;
    return "取得 " + name + " × " + n;
  }
}

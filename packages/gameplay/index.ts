import { items, shelves, waterId } from "../content";
import { shops } from "../world";
export const empty = () => items.map(() => 0);
export function stock(name: string, r: () => number) {
  const goods = empty();
  for (const id of shelves[shops.indexOf(name)] ?? [])
    goods[id] = 5 + Math.floor(r() * 8);
  return goods;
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
  get feedLabel() {
    return this.selected === waterId ? "給水" : "餵食";
  }
  get weight() {
    return this.bag.reduce((w, n, i) => w + n * items[i][2], 0);
  }
  add(id: number, n = 1) {
    if (
      !Number.isInteger(id) ||
      !valid(n) ||
      !items[id] ||
      this.weight + items[id][2] * n > 14 + 1e-10 ||
      (!this.bag[id] && this.bag.filter(Boolean).length >= 11)
    )
      return false;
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
    if (!Number.isInteger(id) || !items[id] || !valid(n)) return "數量無效";
    if (!goods[id] || goods[id] < n) return "缺貨";
    const [name, price] = items[id];
    if (price * n > this.cash) return "餘額不足";
    if (!this.add(id, n)) return "背包已滿";
    goods[id] -= n;
    this.cash -= price * n;
    return "取得 " + name + " × " + n;
  }
}

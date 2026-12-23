import { items, shelves } from "../content";
import { shops } from "../world";
export const empty = () => items.map(() => 0);
export function stock(name: string, r: () => number) {
  const goods = empty();
  for (const id of shelves[shops.indexOf(name)] ?? [])
    goods[id] = 5 + Math.floor(r() * 8);
  return goods;
}
export class Pack {
  cash = 420;
  bag = empty();
  selected = 0;
  charge = 100;
  durability = 6;
  constructor() {
    this.bag[12] = 1;
  }
  get weight() {
    return this.bag.reduce((w, n, i) => w + n * items[i][2], 0);
  }
  add(id: number) {
    if (
      !items[id] ||
      this.weight + items[id][2] > 14 ||
      (!this.bag[id] && this.bag.filter(Boolean).length >= 11)
    )
      return false;
    this.bag[id]++;
    return true;
  }
  take(id: number) {
    if (!this.bag[id]) return false;
    this.bag[id]--;
    return true;
  }
  buy(goods: number[], id: number) {
    if (!goods[id]) return "缺貨";
    const [name, price] = items[id];
    if (price > this.cash) return "餘額不足";
    if (!this.add(id)) return "背包已滿";
    goods[id]--;
    this.cash -= price;
    return "取得 " + name;
  }
}

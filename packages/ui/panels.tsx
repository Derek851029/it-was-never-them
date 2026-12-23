import { touch, instructions } from "./touch";
import { Game } from "../simulation";
import { items, breeds } from "../content";
export function Panels({ g, paint }: { g: Game; paint: () => void }) {
  const { pack: b, panel } = g;
  const buy = panel === "商店";
  const run = (fn: () => void) => () => {
    fn();
    paint();
  };
  if (buy || panel === "背包")
    return (
      <>
        <p>
          $ {b.cash}　負重 {b.weight.toFixed(1)} / 14 kg　電量{" "}
          {Math.floor(b.charge)}%
        </p>
        {buy && (
          <p>
            點選商品購買一份。數字為店內庫存。
            {touch
              ? "關閉後點「離開」回到戶外。"
              : "Esc 關閉商店，Q 回到戶外。"}
          </p>
        )}
        <div className="goods">
          {items.map(([name, price], i) => {
            const count = (buy ? g.goods : b.bag)[i];
            return count || (!buy && i === b.selected) ? (
              <button
                key={i}
                onClick={run(() => (buy ? g.purchase(i) : g.use(i)))}
              >
                {buy ? "$" + price : i === b.selected ? "◆" : "使用"}　{name} ×{" "}
                {count}
              </button>
            ) : null;
          })}
        </div>
        {!buy && (
          <details>
            <summary>丟棄物品</summary>
            {items.map(([name], i) =>
              i !== 12 && b.bag[i] > 0 ? (
                <button
                  key={i}
                  onClick={run(() => {
                    if (b.take(i)) g.say("已丟棄 " + name);
                  })}
                >
                  丟棄一份{name}
                </button>
              ) : null,
            )}
          </details>
        )}
        <p>{instructions(g.message)}</p>
      </>
    );
  if (panel === "觀察筆記")
    return (
      <>
        {Object.entries(g.notes).map(([id, n]) => (
          <section key={id}>
            <h3>{n.name}</h3>
            <select
              value={n.mark}
              onChange={(e) => {
                n.mark = e.target.value;
                paint();
              }}
            >
              {[
                "未調查",
                "需要進一步觀察",
                "可能正常",
                "可能異常",
                "已確認危險",
              ].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
            {n.history.map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </section>
        ))}
        <h3>動物圖鑑</h3>
        {breeds.map((b, i) => (
          <p key={i}>
            {g.pets.some((a) => a.visits && a.breed === i) ? b : "尚未發現"}
          </p>
        ))}
      </>
    );
  return null;
}

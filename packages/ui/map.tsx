import { Game } from "../simulation";
export function MapView({ g }: { g: Game }) {
  const p = g.room?.door ?? g.p;
  return (
    <>
      <p>北 ↑　橙色為目前位置　● 已拜訪</p>
      <div className="map">
        {g.blocks.map((b) => (
          <div
            key={b.id}
            style={{ left: 50 + b.x + "%", top: 50 - b.z * 1.02 + "%" }}
          >
            {b.visited ? "●" : ""}
            {b.house ? (b.id % 8) + 1 : b.kind}
          </div>
        ))}
        <b
          style={{
            left: 50 + p.x + "%",
            top: 50 - p.z * 1.02 + "%",
            transform: "translate(-50%,-50%) rotate(" + g.p.yaw + "rad)",
          }}
        >
          ▲
        </b>
      </div>
      <p>
        西北 海棠里　東北 青田里
        <br />
        西南 松川里　東南 南港里
      </p>
    </>
  );
}

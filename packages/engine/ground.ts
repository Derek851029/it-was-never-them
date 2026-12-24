import type { Building } from "../world";

// Match city.ts surface tops in metres. These offsets never change navigation.
export function groundHeight(x: number, z: number, room?: Building) {
  if (room) {
    const onRug =
      (room.house || room.kind === "住所") &&
      Math.abs(x) < 1.76 &&
      Math.abs(z + 1) < 1.81;
    return onRug ? 0.082 : 0.055;
  }
  if (Math.abs(x) < 5 || Math.abs(x) > 45) return 0;
  const edge = Math.min(Math.abs(Math.abs(z) - 11), Math.abs(Math.abs(z) - 31));
  return edge <= 7.5 ? 0.063 : edge <= 7.835 ? 0.031 : 0;
}

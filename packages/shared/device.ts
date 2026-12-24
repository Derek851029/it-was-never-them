export const touch =
  navigator.maxTouchPoints > 0 || matchMedia("(pointer: coarse)").matches;

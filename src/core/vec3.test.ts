import { describe, it, expect } from "vitest";
import { vec3, ZERO, sub, scale, lengthSq, length, allFinite } from "./vec3";

describe("vec3 helpers", () => {
  it("vec3() constructs an {x,y,z} object", () => {
    expect(vec3(1, 2, 3)).toEqual({ x: 1, y: 2, z: 3 });
  });

  it("ZERO is the origin", () => {
    expect(ZERO).toEqual({ x: 0, y: 0, z: 0 });
  });

  it("sub computes a − b component-wise", () => {
    expect(sub(vec3(5, 7, 9), vec3(1, 2, 3))).toEqual(vec3(4, 5, 6));
  });

  it("scale multiplies each component by s", () => {
    expect(scale(vec3(1, -2, 3), 4)).toEqual(vec3(4, -8, 12));
  });

  it("lengthSq returns x²+y²+z²", () => {
    expect(lengthSq(vec3(3, 4, 0))).toBe(25);
    expect(lengthSq(vec3(1, 2, 2))).toBe(9);
  });

  it("length returns √(x²+y²+z²)", () => {
    expect(length(vec3(3, 4, 0))).toBe(5);
    expect(length(vec3(1, 2, 2))).toBe(3);
  });

  it("allFinite is true only when every component is finite", () => {
    expect(allFinite(vec3(1, 2, 3))).toBe(true);
    expect(allFinite(vec3(NaN, 0, 0))).toBe(false);
    expect(allFinite(vec3(0, Infinity, 0))).toBe(false);
    expect(allFinite(vec3(0, 0, -Infinity))).toBe(false);
  });
});

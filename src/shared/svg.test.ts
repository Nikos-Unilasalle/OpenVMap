import { describe, expect, test } from "vitest";
import { parseSvgAspectRatio, resolveSvgRasterSize } from "./svg";

describe("parseSvgAspectRatio", () => {
  test("reads width/height attributes when present", () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200"></svg>`;

    expect(parseSvgAspectRatio(svg)).toBeCloseTo(2);
  });

  test("tolerates px units on width/height", () => {
    const svg = `<svg width="100px" height="50px"></svg>`;

    expect(parseSvgAspectRatio(svg)).toBeCloseTo(2);
  });

  test("falls back to viewBox when width/height are absent", () => {
    // The common case: many SVGs (e.g. from Figma/Illustrator exports) only
    // declare a viewBox. Without this fallback the aspect ratio would be
    // wrong (or worse, default to the browser's 300x150 <img> fallback).
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 900"></svg>`;

    expect(parseSvgAspectRatio(svg)).toBeCloseTo(1 / 3);
  });

  test("prefers width/height over viewBox when both are present", () => {
    const svg = `<svg width="10" height="10" viewBox="0 0 300 900"></svg>`;

    expect(parseSvgAspectRatio(svg)).toBeCloseTo(1);
  });

  test("tolerates comma or mixed whitespace separators in viewBox", () => {
    const svg = `<svg viewBox="0,0,400,100"></svg>`;

    expect(parseSvgAspectRatio(svg)).toBeCloseTo(4);
  });

  test("ignores percentage width/height, which are not a physical size", () => {
    const svg = `<svg width="100%" height="100%" viewBox="0 0 50 100"></svg>`;

    expect(parseSvgAspectRatio(svg)).toBeCloseTo(0.5);
  });

  test("returns null when nothing usable is declared", () => {
    expect(parseSvgAspectRatio(`<svg></svg>`)).toBeNull();
  });

  test("returns null for malformed markup rather than throwing", () => {
    expect(parseSvgAspectRatio("not an svg at all")).toBeNull();
    expect(parseSvgAspectRatio("")).toBeNull();
  });

  test("returns null for a zero or negative viewBox dimension", () => {
    expect(parseSvgAspectRatio(`<svg viewBox="0 0 0 100"></svg>`)).toBeNull();
    expect(parseSvgAspectRatio(`<svg viewBox="0 0 -50 100"></svg>`)).toBeNull();
  });
});

describe("resolveSvgRasterSize", () => {
  test("caps the longest side and derives the other from the aspect ratio", () => {
    const wide = resolveSvgRasterSize(`<svg viewBox="0 0 400 100"></svg>`);
    expect(wide.width).toBe(2048);
    expect(wide.height).toBe(512);

    const tall = resolveSvgRasterSize(`<svg viewBox="0 0 100 400"></svg>`);
    expect(tall.height).toBe(2048);
    expect(tall.width).toBe(512);
  });

  test("defaults to a square when no ratio can be determined", () => {
    const size = resolveSvgRasterSize(`<svg></svg>`);
    expect(size.width).toBe(size.height);
  });
});

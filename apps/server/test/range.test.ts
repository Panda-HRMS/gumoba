import { describe, expect, it } from "vitest";
import { parseRange } from "../src/controllers/buildController";

describe("parseRange", () => {
  it("handles open, closed and suffix ranges", () => {
    expect(parseRange("bytes=100-", 1000)).toEqual({ start: 100, end: 999 });
    expect(parseRange("bytes=0-99", 1000)).toEqual({ start: 0, end: 99 });
    expect(parseRange("bytes=-200", 1000)).toEqual({ start: 800, end: 999 });
    expect(parseRange("bytes=900-5000", 1000)).toEqual({ start: 900, end: 999 });
  });
  it("rejects ranges past the end and ignores what it can't read", () => {
    expect(parseRange("bytes=1000-", 1000)).toBe("invalid");
    expect(parseRange(undefined, 1000)).toBeUndefined();
    expect(parseRange("bytes=0-1,5-9", 1000)).toBeUndefined();
  });
});

import { isPrivateAddress } from "../src/controllers/toolController";
describe("isPrivateAddress", () => {
  it("blocks local networks and allows public ones", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.20.0.5", "192.168.1.1", "169.254.169.254", "::1", "fd00::1", "::ffff:10.0.0.1"]) expect(isPrivateAddress(ip)).toBe(true);
    for (const ip of ["202.155.18.138", "8.8.8.8", "172.32.0.1", "2606:4700::1111"]) expect(isPrivateAddress(ip)).toBe(false);
  });
});

import { pngSize } from "../src/controllers/assetController";
describe("pngSize", () => {
  it("reads the PNG header and rejects other files", () => {
    const png = Buffer.alloc(33);
    Buffer.from("89504e470d0a1a0a", "hex").copy(png, 0);
    png.writeUInt32BE(13, 8);
    png.write("IHDR", 12, "ascii");
    png.writeUInt32BE(1024, 16);
    png.writeUInt32BE(512, 20);
    expect(pngSize(png)).toEqual({ width: 1024, height: 512 });
    expect(pngSize(Buffer.from("GIF89a"))).toBeNull();
  });
});

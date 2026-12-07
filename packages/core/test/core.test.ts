import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { decrypt, encrypt, hashPassword, mask, parseKey, verifyPassword } from "../src";

const key = parseKey(randomBytes(32).toString("base64"));

describe("secrets", () => {
  it("enkripsi lalu dekripsi menghasilkan teks asal", () => {
    expect(decrypt(encrypt("rahasia", key), key)).toBe("rahasia");
  });
  it("payload yang diubah ditolak", () => {
    const [iv, tag, data] = encrypt("rahasia", key).split(".");
    const tampered = [iv, tag, Buffer.from("x").toString("base64") + data].join(".");
    expect(() => decrypt(tampered, key)).toThrow();
  });
  it("kunci bukan 32 byte ditolak", () => {
    expect(() => parseKey("YQ==")).toThrow();
  });
  it("mask menyisakan 4 karakter terakhir", () => {
    expect(mask("abcdefgh")).toBe("••••efgh");
  });
});

describe("password", () => {
  it("verifikasi benar dan salah", async () => {
    const hash = await hashPassword("kata-sandi-kuat");
    expect(await verifyPassword("kata-sandi-kuat", hash)).toBe(true);
    expect(await verifyPassword("salah", hash)).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import {
  computeTotals,
  formatDisplayAddress,
  formatPkPhoneDisplay,
  normalizePkPhone,
} from "./format";

describe("Pakistani phone numbers", () => {
  it("accepts 03XX formats and +92 formats, normalising to 03XXXXXXXXX", () => {
    expect(normalizePkPhone("0300-1234567")).toBe("03001234567");
    expect(normalizePkPhone("+92 300 1234567")).toBe("03001234567");
    expect(normalizePkPhone("3001234567")).toBe("03001234567");
  });
  it("rejects non-mobile or short numbers", () => {
    expect(normalizePkPhone("042-1234567")).toBeNull();
    expect(normalizePkPhone("0300123")).toBeNull();
  });
  it("formats digits as the user types", () => {
    expect(formatPkPhoneDisplay("0300")).toBe("0300");
    expect(formatPkPhoneDisplay("03001234567")).toBe("0300 1234567");
    expect(formatPkPhoneDisplay("0300 1234 56789")).toBe("0300 1234567");
  });
});

describe("Order totals", () => {
  const fees = { cod: 200, easypaisa: 200 };

  it("COD Single: price + Rs 200 delivery, advance Rs 200, balance = product price", () => {
    expect(computeTotals({ price: 2950, pieces: 1, free_delivery: false }, 1, fees, "cod")).toEqual({
      subtotal: 2950,
      delivery: 200,
      total: 3150,
      pieces: 1,
      advanceDue: 200,
      balanceDue: 2950,
    });
  });
  it("Easypaisa Single: price + Rs 200 delivery, full total due now, nothing on delivery", () => {
    expect(
      computeTotals({ price: 2950, pieces: 1, free_delivery: false }, 1, fees, "easypaisa"),
    ).toEqual({
      subtotal: 2950,
      delivery: 200,
      total: 3150,
      pieces: 1,
      advanceDue: 3150,
      balanceDue: 0,
    });
  });
  it("COD Double x2: fee stays flat per order, not per pack", () => {
    expect(computeTotals({ price: 5450, pieces: 2, free_delivery: false }, 2, fees, "cod")).toEqual({
      subtotal: 10900,
      delivery: 200,
      total: 11100,
      pieces: 4,
      advanceDue: 200,
      balanceDue: 10900,
    });
  });
  it("Easypaisa Double: fee is Rs 200 even on a bigger pack", () => {
    expect(
      computeTotals({ price: 5450, pieces: 2, free_delivery: false }, 1, fees, "easypaisa"),
    ).toEqual({
      subtotal: 5450,
      delivery: 200,
      total: 5650,
      pieces: 2,
      advanceDue: 5650,
      balanceDue: 0,
    });
  });
  it("COD Trio (free delivery): total stays the pack price, Rs 200 advance comes off it", () => {
    expect(computeTotals({ price: 7850, pieces: 3, free_delivery: true }, 1, fees, "cod")).toEqual({
      subtotal: 7850,
      delivery: 0,
      total: 7850,
      pieces: 3,
      advanceDue: 200,
      balanceDue: 7650,
    });
  });
  it("Easypaisa Trio (free delivery): no delivery fee, full pack price due now", () => {
    expect(
      computeTotals({ price: 7850, pieces: 3, free_delivery: true }, 1, fees, "easypaisa"),
    ).toEqual({
      subtotal: 7850,
      delivery: 0,
      total: 7850,
      pieces: 3,
      advanceDue: 7850,
      balanceDue: 0,
    });
  });
  it("COD Trio x2 (free delivery): advance stays Rs 200 per order, balance = total − 200", () => {
    expect(computeTotals({ price: 7850, pieces: 3, free_delivery: true }, 2, fees, "cod")).toEqual({
      subtotal: 15700,
      delivery: 0,
      total: 15700,
      pieces: 6,
      advanceDue: 200,
      balanceDue: 15500,
    });
  });
});

describe("formatDisplayAddress", () => {
  it("does not repeat the city when the address already ends with it", () => {
    expect(
      formatDisplayAddress("House 12, Street 3, Satellite Town, Rawalpindi", "Rawalpindi"),
    ).toBe("House 12, Street 3, Satellite Town, Rawalpindi");
  });
  it("is case-insensitive and ignores trailing punctuation and spaces", () => {
    expect(formatDisplayAddress("House 12, rawalpindi. ", "Rawalpindi")).toBe(
      "House 12, rawalpindi",
    );
    expect(formatDisplayAddress("House 12, Rawalpindi,", "Rawalpindi")).toBe(
      "House 12, Rawalpindi",
    );
  });
  it("returns the city alone when the address is just the city", () => {
    expect(formatDisplayAddress("Rawalpindi", "Rawalpindi")).toBe("Rawalpindi");
  });
  it("keeps the city when it is not at the end of the address", () => {
    expect(formatDisplayAddress("House 12, Rawalpindi Road", "Rawalpindi")).toBe(
      "House 12, Rawalpindi Road, Rawalpindi",
    );
    expect(formatDisplayAddress("House 12, Street 4, Gulberg III", "Lahore")).toBe(
      "House 12, Street 4, Gulberg III, Lahore",
    );
  });
  it("does not treat a city as the suffix of a longer word", () => {
    expect(formatDisplayAddress("House 12, Rawalpindi", "Pindi")).toBe(
      "House 12, Rawalpindi, Pindi",
    );
  });
  it("handles empty parts", () => {
    expect(formatDisplayAddress("House 12", "")).toBe("House 12");
    expect(formatDisplayAddress("", "Rawalpindi")).toBe("Rawalpindi");
  });
});

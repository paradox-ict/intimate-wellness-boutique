import { describe, expect, it } from "vitest";
import {
  PAKISTAN_CITIES,
  PROVINCES,
  findPakistanCity,
  searchPakistanCities,
} from "./pakistan-locations";

describe("pakistan locations (checkout city picker)", () => {
  it("has a big list covering all 7 provinces", () => {
    expect(PAKISTAN_CITIES.length).toBeGreaterThan(180);
    for (const p of PROVINCES) {
      expect(PAKISTAN_CITIES.some((c) => c.province === p)).toBe(true);
    }
  });

  it("maps well-known cities to the right province", () => {
    expect(findPakistanCity("Rawalpindi")?.province).toBe("Punjab");
    expect(findPakistanCity("Karachi")?.province).toBe("Sindh");
    expect(findPakistanCity("Peshawar")?.province).toBe("Khyber Pakhtunkhwa");
    expect(findPakistanCity("Quetta")?.province).toBe("Balochistan");
    expect(findPakistanCity("Islamabad")?.province).toBe("Islamabad Capital Territory");
    expect(findPakistanCity("Gilgit")?.province).toBe("Gilgit-Baltistan");
    expect(findPakistanCity("Muzaffarabad")?.province).toBe("Azad Jammu & Kashmir");
  });

  it("empty search returns suggestions immediately (big cities in list)", () => {
    const r = searchPakistanCities("", 250);
    expect(r.length).toBe(PAKISTAN_CITIES.length);
    expect(r.some((c) => c.city === "Lahore")).toBe(true);
  });

  it("starts-with matches rank before contains matches", () => {
    const r = searchPakistanCities("rawal");
    expect(r[0]?.city).toBe("Rawalpindi");
    const khan = searchPakistanCities("khan");
    expect(khan[0]?.city.toLowerCase().startsWith("khan")).toBe(true);
  });

  it("search is case-insensitive and trims", () => {
    expect(searchPakistanCities("  LAHORE ")[0]?.city).toBe("Lahore");
  });

  it("unknown place returns no matches (picker offers free-text instead)", () => {
    expect(searchPakistanCities("zzzznotacity")).toEqual([]);
  });
});

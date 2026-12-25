import { describe, expect, it } from "vitest";
import { placeOrderSchema } from "./store.functions";

const base = {
  bundleId: "123e4567-e89b-12d3-a456-426614174000",
  quantity: 1,
  customerName: "Ayesha Khan",
  phone: "03001234567",
  city: "Rawalpindi",
  address: "House 12, Street 3, Satellite Town",
  paymentMethod: "cod" as const,
  txnId: "3456789012",
  proof: { base64: "aGVsbG8=", contentType: "image/png" },
};

describe("placeOrderSchema email (optional, GrabnGear-style checkout)", () => {
  it("accepts an order with no email at all", () => {
    expect(placeOrderSchema.safeParse(base).success).toBe(true);
  });

  it("accepts an empty-string email", () => {
    expect(placeOrderSchema.safeParse({ ...base, email: "" }).success).toBe(true);
  });

  it("accepts a valid email", () => {
    expect(placeOrderSchema.safeParse({ ...base, email: "ayesha@example.com" }).success).toBe(
      true,
    );
  });

  it("rejects a typed-but-invalid email", () => {
    expect(placeOrderSchema.safeParse({ ...base, email: "not-an-email" }).success).toBe(false);
  });
});

describe("placeOrderSchema payment slip (mandatory)", () => {
  it("rejects COD advance order without payment screenshot", () => {
    const { proof: _proof, ...noProof } = base;
    expect(placeOrderSchema.safeParse(noProof).success).toBe(false);
  });
  it("rejects Easypaisa order without payment screenshot even with TID", () => {
    const { proof: _proof, ...noProof } = base;
    expect(
      placeOrderSchema.safeParse({ ...noProof, paymentMethod: "easypaisa" }).success,
    ).toBe(false);
  });
  it("rejects non-03 / short phone numbers", () => {
    expect(placeOrderSchema.safeParse({ ...base, phone: "0300123456" }).success).toBe(false);
    expect(placeOrderSchema.safeParse({ ...base, phone: "04001234567" }).success).toBe(false);
  });
});

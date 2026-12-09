import { describe, expect, it } from "vitest";
import { checkFile, documentsSchema, uploadPath } from "./documents";

const f = "00000000-0000-4000-8000-000000000001";

describe("documents", () => {
  it("accepts images and PDFs up to 5 MB only", () => {
    expect(checkFile({ type: "image/jpeg", size: 1000 })).toBeNull();
    expect(checkFile({ type: "application/pdf", size: 5 * 1024 * 1024 })).toBeNull();
    expect(checkFile({ type: "image/gif", size: 10 })).toMatch(/JPG/);
    expect(checkFile({ type: "image/png", size: 6 * 1024 * 1024 })).toMatch(/5 MB/);
  });
  it("builds paths the bucket policy accepts", () => {
    expect(uploadPath("cnic_front", "image/png", f)).toBe(`pending/${f}/cnic_front.png`);
  });
  it("requires both CNIC sides", () => {
    const front = { doc_type: "cnic_front", path: uploadPath("cnic_front", "image/jpeg", f) };
    const back = { doc_type: "cnic_back", path: uploadPath("cnic_back", "image/jpeg", f) };
    expect(documentsSchema.safeParse(JSON.stringify([front, back])).success).toBe(true);
    expect(documentsSchema.safeParse(JSON.stringify([front])).success).toBe(false);
    expect(documentsSchema.safeParse("not json").success).toBe(false);
  });
});

import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  PRIVATE_UPLOAD_MAX_BYTES,
  validatePrivateImageBuffer,
} from "@/lib/storage/private-bucket";

describe("private upload magic-bytes & size validation", () => {
  it("accepts valid JPEG, PNG, and WebP buffers", () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const webp = Buffer.from("RIFF\x24\x00\x00\x00WEBPVP8 ", "binary");

    expect(validatePrivateImageBuffer(jpeg).mimeType).toBe("image/jpeg");
    expect(validatePrivateImageBuffer(png).mimeType).toBe("image/png");
    expect(validatePrivateImageBuffer(webp).mimeType).toBe("image/webp");
  });

  it("rejects spoofed scripts, HTML, empty buffers, and oversized files", () => {
    const fakeSvg = Buffer.from("<svg><script>alert(1)</script></svg>", "utf8");
    expect(() => validatePrivateImageBuffer(fakeSvg)).toThrow(
      /Unsupported file content/,
    );
    expect(() => validatePrivateImageBuffer(Buffer.alloc(0))).toThrow(/empty/);

    const oversized = Buffer.alloc(PRIVATE_UPLOAD_MAX_BYTES + 1);
    oversized[0] = 0xff;
    oversized[1] = 0xd8;
    oversized[2] = 0xff;
    expect(() => validatePrivateImageBuffer(oversized)).toThrow(/5MB/);
  });
});

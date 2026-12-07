import assert from "node:assert/strict";
import { test } from "node:test";
import { chapterPathNumber, normalizeText, vietnameseTitlePattern } from "../src/server/stories/schema.mts";
import { rankingDay } from "../src/server/stories/ranking-period.mts";
import { signInTarget } from "../src/features/account/sign-in-target.ts";
import { relativePublication } from "../src/features/stories/publication-time.ts";

test("chuẩn hóa tìm tiếng Việt, khoảng trắng và ký tự regex", () => {
  assert.equal(normalizeText("  ĐẾN\t  hiên Truyện  "), "den hien truyen");
  assert.match("Ngoại truyện", new RegExp(vietnameseTitlePattern("ngoai  truyen"), "i"));
  assert.match("Chương [2.5]", new RegExp(vietnameseTitlePattern("[2.5]"), "i"));
  assert.doesNotMatch("Chương bí mật", new RegExp(vietnameseTitlePattern(".*")));
});

test("số chương tương thích số cũ và vẫn sắp xếp thập phân", () => {
  const inputs = ["10", "2", "2.5", "1", "0"];
  assert.deepEqual(inputs.map((value) => chapterPathNumber.parse(value)).sort((a, b) => a - b), [0, 1, 2, 2.5, 10]);
  for (const value of ["1e2", "2.5001", "-1", "2,5"]) assert.equal(chapterPathNumber.safeParse(value).success, false);
});

test("mốc xếp hạng và nhãn thời gian ở múi giờ Việt Nam", () => {
  const now = Date.parse("2026-12-01T17:10:00.000Z");
  assert.equal(rankingDay("day", now), "2026-12-02");
  assert.equal(rankingDay("week", now), "2026-11-26");
  assert.equal(rankingDay("month", now), "2026-11-03");
  assert.equal(rankingDay("all", now), undefined);
  assert.equal(relativePublication("2026-12-01T17:05:00.000Z", now)?.label, "5 phút trước");
  assert.equal(relativePublication("2026-12-01T16:55:00.000Z", now)?.label.toLocaleLowerCase("vi"), "hôm qua");
  assert.equal(relativePublication("invalid", now), null);
});

test("đích sau đăng nhập chỉ đi đến đường dẫn nội bộ được phép", () => {
  assert.equal(signInTarget("/truyen/mau/chuong/2.5?tiep=1"), "/truyen/mau/chuong/2.5?tiep=1");
  assert.equal(signInTarget("/tu-sach?xem=lich-su"), "/tu-sach?xem=lich-su");
  for (const value of ["//example.test", "/\\example.test", "https://example.test", "/api/v1/me", "/%2Fexample.test"]) {
    assert.equal(signInTarget(value), "/tai-khoan");
  }
});

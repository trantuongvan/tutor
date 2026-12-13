import { test, expect } from "@playwright/test";

test("trang chủ, ghim gia sư, tìm địa chỉ và đổi bán kính", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("link", { name: "Mở bản đồ gia sư" }).click();
  const map = page.getByRole("region", { name: "Bản đồ đường phố" });
  await expect(map).toBeVisible();
  await expect
    .poll(() =>
      map
        .locator(".leaflet-image-layer")
        .first()
        .evaluate((el) => (el as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(1000);
  await map.locator('.map-tutor-pin[title*="Hoàng Thị Mai"]').click();
  await map.getByRole("link", { name: /Hoàng Thị Mai/ }).click();
  await expect(page).toHaveURL(/\/tutors\/2$/);
  await page.goBack();
  await page.getByRole("link", { name: /Đổi vị trí/ }).click();
  await page.getByLabel("Tìm địa chỉ hoặc đường phố").fill("ben thanh");
  await page
    .getByRole("button", {
      name: "Chợ Bến Thành, TP. Hồ Chí Minh",
      exact: true,
    })
    .first()
    .click();
  await page.getByRole("button", { name: "Xác nhận địa chỉ" }).click();
  await expect(
    page.getByRole("link", { name: /Chợ Bến Thành.*Đổi vị trí/ }),
  ).toBeVisible();
  await expect(
    page.getByText("Chưa tìm thấy gia sư phù hợp.", { exact: false }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page
        .locator('img[alt="Bản đồ đường phố TP. Hồ Chí Minh"]')
        .evaluate((el) => (el as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(1000);
  await page
    .locator(".map-controls select")
    .first()
    .selectOption("Cầu Giấy, Hà Nội");
  await page.getByLabel("Bán kính").selectOption("2");
  await expect(
    page.locator(".person", { hasText: "Hoàng Thị Mai" }),
  ).toBeVisible();
  await expect(
    page.locator(".person", { hasText: "Nguyễn Ánh Ngọc" }),
  ).toHaveCount(0);
  await page.getByLabel("Bán kính").selectOption("10");
  await expect(
    page.locator(".person", { hasText: "Nguyễn Ánh Ngọc" }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Bán kính")).toHaveValue("10");
});
test("lưu địa chỉ riêng và vị trí dạy đúng tài khoản", async ({ page }) => {
  for (const [account, kind, route, label] of [
    ["hocvien", "home", "/account/location", "Điểm học thử"],
    ["ngoc", "teaching", "/profile/location", "Điểm dạy thử"],
  ] as const) {
    await page.request.post("/api/login", {
      data: { login: account + "@demo.vn", password: "TutorDemo123!" },
    });
    await page.goto(route);
    await page
      .getByRole("region", { name: "Bản đồ đường phố" })
      .click({ position: { x: 170, y: 180 } });
    await page
      .getByLabel(kind === "home" ? "Địa chỉ đã chọn" : "Địa chỉ dạy công khai")
      .fill(label);
    await page
      .getByRole("button", {
        name: kind === "home" ? "Xác nhận địa chỉ" : "Xác nhận vị trí dạy",
        exact: true,
      })
      .click();
    await expect(page).toHaveURL(
      new RegExp(kind === "home" ? "/account$" : "/profile$"),
    );
    await page.goto(route);
    await expect(
      page.getByLabel(
        kind === "home" ? "Địa chỉ đã chọn" : "Địa chỉ dạy công khai",
      ),
    ).toHaveValue(label);
    const saved = await (
      await page.request.get("/api/map-points/" + kind)
    ).json();
    expect(Number.isFinite(saved.point.lat)).toBe(true);
    const publicTutors = await (await page.request.get("/api/tutors")).json();
    expect(JSON.stringify(publicTutors)).not.toContain("Điểm học thử");
    if (kind === "home")
      expect(
        (
          await page.request.put("/api/map-points/teaching", {
            data: saved.point,
          })
        ).status(),
      ).toBe(403);
    else
      expect(
        publicTutors.find((t: { area: string }) => t.area === label).lat,
      ).toBe(saved.point.lat);
    expect(
      (
        await page.request.put("/api/map-points/" + kind, {
          data: { lat: 300, lon: 20, label },
        })
      ).status(),
    ).toBe(400);
  }
});

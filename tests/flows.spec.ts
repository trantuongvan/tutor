import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
async function login(page: Page, role: string) {
  await page.goto("/login");
  await page.getByRole("button", { name: role, exact: true }).click();
  await page.getByRole("button", { name: "Đăng nhập ngay" }).click();
  await expect(page).toHaveURL(/\/$/);
}
for (const width of [390, 820, 1440]) {
  test(
    "hai tài khoản và bố cục " + width,
    async ({ page, browser, baseURL }) => {
      await page.setViewportSize({ width, height: 900 });
      await login(page, "Học viên");
      const fit = async () =>
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
      await fit();
      await page
        .getByRole("link", { name: "Xem tất cả", exact: true })
        .first()
        .click();
      await page.getByLabel("Tìm theo tên hoặc môn học").fill("khongcoai");
      await expect(
        page.getByText("Chưa tìm thấy gia sư phù hợp.", { exact: false }),
      ).toBeVisible();
      await page.getByLabel("Tìm theo tên hoặc môn học").fill("Hoang Thi Mai");
      await page
        .getByRole("link", { name: "Hoàng Thị Mai", exact: true })
        .last()
        .click();
      await page.getByRole("link", { name: "Gửi yêu cầu học" }).click();
      await page.getByLabel("Số điện thoại").fill("abc");
      await page.getByRole("button", { name: "Gửi yêu cầu học" }).click();
      await expect(page.getByLabel("Số điện thoại")).toBeFocused();
      await page.getByLabel("Số điện thoại").fill("0927182911");
      const date = new Date(
        Date.now() + ({ 390: 8, 820: 9, 1440: 10 }[width] || 1) * 86400000,
      )
        .toISOString()
        .slice(0, 10);
      await page.getByLabel("Ngày học", { exact: true }).fill(date);
      await page
        .getByLabel("Mục tiêu học tập và ghi chú")
        .fill("Ôn tập cùng cô");
      await fit();
      await page.getByRole("button", { name: "Gửi yêu cầu học" }).click();
      await expect(
        page.getByRole("heading", { name: "Đã gửi yêu cầu" }),
      ).toBeVisible();
      const url = page.url().split("?")[0];
      await page.reload();
      await expect(
        page.getByText("Chờ xác nhận", { exact: true }),
      ).toBeVisible();
      const ctx = await browser.newContext({
        baseURL,
        viewport: { width, height: 900 },
      });
      const teacher = await ctx.newPage();
      try {
        await login(teacher, "Gia sư");
        await teacher
          .getByRole("link", { name: "Xem yêu cầu", exact: true })
          .click();
        await teacher
          .locator('a[href="' + new URL(url).pathname + '"]')
          .click();
        await teacher.getByRole("button", { name: "Xác nhận lịch" }).click();
        await teacher.getByRole("button", { name: "Đồng ý" }).click();
        await expect(
          teacher.getByText("Đã xác nhận", { exact: true }),
        ).toBeVisible();
        await page.reload();
        await expect(
          page.getByText("Đã xác nhận", { exact: true }),
        ).toBeVisible();
        await fit();
        await page.getByRole("link", { name: "Nhắn tin cho gia sư" }).click();
        await page.getByLabel("Nội dung tin nhắn").fill("Hẹn gặp cô " + width);
        await page.getByRole("button", { name: "Gửi tin nhắn" }).click();
        await expect(
          page.getByText("Hẹn gặp cô " + width, { exact: true }),
        ).toBeVisible();
        await page.reload();
        await expect(
          page.getByText("Hẹn gặp cô " + width, { exact: true }),
        ).toBeVisible();
      } finally {
        await ctx.close();
      }
    },
  );
}

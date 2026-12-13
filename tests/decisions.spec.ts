import { test, expect } from "@playwright/test";
test("học viên thấy lý do từ chối và gia sư thấy lịch học viên đã hủy", async ({
  page,
  browser,
  baseURL,
}) => {
  await page.request.post("/api/login", {
    data: { login: "hocvien@demo.vn", password: "TutorDemo123!" },
  });
  const ctx = await browser.newContext({ baseURL });
  const teacher = await ctx.newPage();
  try {
    await teacher.request.post("/api/login", {
      data: { login: "giasu@demo.vn", password: "TutorDemo123!" },
    });
    for (const status of ["declined", "cancelled"]) {
      await page.goto("/tutors/2/book");
      const date = new Date(Date.now() + 14 * 86400000)
        .toISOString()
        .slice(0, 10);
      await page.getByLabel("Ngày học", { exact: true }).fill(date);
      await page.getByLabel("Khung giờ trống").selectOption("14:00");
      await page.getByRole("button", { name: "Gửi yêu cầu học" }).click();
      await expect(
        page.getByRole("heading", { name: "Đã gửi yêu cầu" }),
      ).toBeVisible();
      await teacher.goto(page.url().split("?")[0]);
      const actor = status === "declined" ? teacher : page,
        viewer = status === "declined" ? page : teacher;
      await actor
        .getByRole("button", {
          name: status === "declined" ? "Từ chối yêu cầu" : "Hủy lịch",
          exact: true,
        })
        .click();
      await actor.getByRole("button", { name: "Đồng ý" }).click();
      await expect(actor.getByLabel("Lý do")).toBeFocused();
      await actor.getByLabel("Lý do").fill("Cần đổi buổi học");
      await actor.getByRole("button", { name: "Đồng ý" }).click();
      const label = status === "declined" ? "Đã từ chối" : "Đã hủy";
      await expect(actor.getByText(label, { exact: true })).toBeVisible();
      await viewer.reload();
      await expect(viewer.getByText(label, { exact: true })).toBeVisible();
      await expect(viewer.getByText("Lý do · Cần đổi buổi học")).toBeVisible();
      await viewer.getByRole("link", { name: "Quay lại", exact: true }).click();
      await expect(viewer).toHaveURL(/\/bookings$/);
    }
  } finally {
    await ctx.close();
  }
});

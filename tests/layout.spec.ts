import { test, expect } from "@playwright/test";
for (const width of [360, 820, 1440]) {
  test(
    "khung nhìn, ảnh và lỗi render trên các route ở " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      const shared = [
        "/",
        "/account",
        "/bookings",
        "/messages",
        "/password",
        "/support",
        "/terms",
      ];
      for (const [account, paths] of [
        [
          "hocvien",
          [
            ...shared,
            "/login",
            "/register",
            "/reset",
            "/favorites",
            "/nearby",
            "/tutors",
            "/tutors/2",
            "/tutors/2/book",
            "/bookings/1",
            "/bookings/2",
            "/messages/2",
          ],
        ],
        [
          "giasu",
          [
            ...shared,
            "/profile",
            "/availability",
            "/verification",
            "/messages/1",
          ],
        ],
      ] as const) {
        const response = await page.request.post("/api/login", {
          data: { login: account + "@demo.vn", password: "TutorDemo123!" },
        });
        expect(response.ok()).toBe(true);
        for (const route of paths) {
          await page.goto(route);
          await page.locator("main").waitFor();
          await page.waitForFunction(() => !document.querySelector(".loading"));
          await page.evaluate(() => document.fonts.ready);
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
            route,
          ).toBeLessThanOrEqual(width);
          expect(
            await page
              .locator("img")
              .evaluateAll((images) =>
                images.every((el) => (el as HTMLImageElement).naturalWidth > 0),
              ),
            route,
          ).toBe(true);
        }
      }
      expect(errors).toEqual([]);
    },
  );
}

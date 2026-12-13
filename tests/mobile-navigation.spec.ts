import { expect, test } from "@playwright/test";

for (const role of ["hocvien", "giasu"]) {
  test("menu dưới theo đúng trang đang mở · " + role, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const login = await page.request.post("/api/login", {
      data: { login: role + "@demo.vn", password: "TutorDemo123!" },
    });
    expect(login.ok()).toBe(true);
    await page.goto("/");
    const menu = page.getByRole("navigation", { name: "Điều hướng di động" });
    const selected = menu.locator('a[aria-current="page"]');
    async function checkTab(href: string) {
      await expect(selected).toHaveCount(1);
      await expect(selected).toHaveAttribute("href", href);
      if (role === "hocvien") {
        await expect(menu.locator(".search-disc")).toHaveCSS(
          "background-color",
          "rgb(0, 109, 91)",
        );
        await expect(menu.locator(".search-disc")).toHaveCSS(
          "border-radius",
          "50%",
        );
        await expect(menu.locator(".search-disc img")).toHaveAttribute(
          "src",
          "/assets/search.svg",
        );
      }
      for (const [route, icon] of [
        ["/", "home"],
        ["/bookings", "calendar"],
        ["/messages", "message"],
        ["/account", "account"],
      ]) {
        const tab = menu.locator('a[href="' + route + '"]');
        const asset =
          icon === "home"
            ? route === href
              ? "home"
              : "home-outline"
            : route === href
              ? icon + "-filled"
              : icon;
        await expect(tab.locator(".bottom-nav-icon")).toHaveCSS(
          "mask-image",
          new RegExp("/assets/" + asset + "\\.svg"),
        );
        await expect(tab).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      }
    }
    await checkTab("/");
    const tabs =
      role === "hocvien"
        ? ["/bookings", "/tutors", "/messages", "/account"]
        : ["/bookings", "/messages", "/account"];
    for (const href of tabs) {
      await menu.locator('a[href="' + href + '"]').click();
      await checkTab(href);
    }
    await page.getByRole("link", { name: "Đổi mật khẩu", exact: true }).click();
    await page.reload();
    await checkTab("/account");
    await menu.locator('a[href="/bookings"]').click();
    await page.goBack();
    await checkTab("/account");
    await page.goto("/bookings/1");
    await checkTab("/bookings");
  });
}

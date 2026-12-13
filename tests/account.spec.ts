import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { tmpdir } from "node:os";
import type { Page } from "@playwright/test";

async function enter(page: Page, role: string) {
  await page.goto("/login");
  await page.getByRole("button", { name: role, exact: true }).click();
  await page.getByRole("button", { name: "Đăng nhập ngay" }).click();
  await expect(page).toHaveURL(/\/$/);
}
test("đăng ký, OTP, sửa liên hệ, mật khẩu, hỗ trợ và đóng tài khoản", async ({
  page,
}) => {
  const mail = "test-ui@example.com",
    original = "DemoBrowser123!";
  const code = () =>
    readFileSync(
      path.join(tmpdir(), "tutorconnect-playwright", "demo-mailbox.txt"),
      "utf8",
    )
      .trim()
      .split(" ")
      .at(-1)!;
  await page.goto("/register");
  await page.getByLabel("Họ tên").fill("Người học thử nghiệm");
  await page.getByLabel("Số điện thoại").fill("0903456789");
  await page.getByLabel("Email", { exact: true }).fill(mail);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(original);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Nhận mã xác minh" }).click();
  await page.getByLabel("Mã xác minh", { exact: true }).fill("000000");
  await page.getByRole("button", { name: "Xác minh", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("chưa đúng");
  await page.getByLabel("Mã xác minh", { exact: true }).fill(code());
  await page.getByRole("button", { name: "Xác minh", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Hoàn tất" })).toBeVisible();
  await page.goto("/reset");
  await page.getByLabel("Email", { exact: true }).fill(mail);
  await page.getByRole("button", { name: "Nhận mã xác minh" }).click();
  await page.getByLabel("Mã xác minh", { exact: true }).waitFor();
  await page.getByLabel("Mã xác minh", { exact: true }).fill(code());
  await page.getByLabel("Mật khẩu mới").fill(original + "2");
  await page.getByRole("button", { name: "Xác minh", exact: true }).click();
  await page.getByRole("link", { name: "Đăng nhập ngay" }).click();
  await page.getByLabel("Số điện thoại hoặc Email").fill(mail);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(original);
  await page.getByRole("button", { name: "Đăng nhập ngay" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await page.getByLabel("Mật khẩu", { exact: true }).fill(original + "2");
  await page.getByRole("button", { name: "Đăng nhập ngay" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/account");
  await page.getByLabel("Địa chỉ").fill("Cầu Giấy, Hà Nội");
  await page.getByRole("button", { name: "Lưu thông tin" }).click();
  await expect(page.getByRole("status")).toContainText("Đã lưu");
  await page.reload();
  await expect(page.getByLabel("Địa chỉ")).toHaveValue("Cầu Giấy, Hà Nội");
  await page.getByRole("link", { name: "Đổi mật khẩu", exact: true }).click();
  await page.getByLabel("Mật khẩu hiện tại").fill(original + "2");
  await page.getByLabel("Mật khẩu mới", { exact: true }).fill(original + "3");
  await page.getByLabel("Nhập lại mật khẩu mới").fill(original + "3");
  await page.getByRole("button", { name: "Lưu mật khẩu" }).click();
  await expect(page.getByRole("status")).toContainText("Đã đổi");
  await page.goto("/support");
  await page.getByLabel("Nội dung cần hỗ trợ").fill("Tôi cần đổi lịch.");
  await page.getByRole("button", { name: "Gửi yêu cầu hỗ trợ" }).click();
  await expect(page.getByRole("status")).toContainText("Đã ghi nhận");
  await page.goto("/account");
  await page
    .getByRole("button", { name: "Đóng tài khoản", exact: true })
    .click();
  await page.getByLabel("Nhập mật khẩu để xác nhận").fill(original + "3");
  await page.getByRole("button", { name: "Xác nhận đóng tài khoản" }).click();
  await expect(page).toHaveURL(/login/);
});
test("học viên lưu gia sư, tra theo vị trí, lịch tháng, đánh giá và lỗi mạng", async ({
  page,
  context,
}) => {
  await enter(page, "Học viên");
  await page
    .getByRole("button", { name: "Lưu Hoàng Thị Mai", exact: true })
    .click();
  await page
    .getByRole("link", { name: "Gia sư yêu thích", exact: true })
    .click();
  await expect(
    page.getByRole("link", { name: "Hoàng Thị Mai", exact: true }).last(),
  ).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Bỏ lưu Hoàng Thị Mai" }).click();
  await expect(
    page.getByText("Chưa tìm thấy gia sư phù hợp.", { exact: false }),
  ).toBeVisible();
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 21.036, longitude: 105.79 });
  await page.goto("/nearby");
  await page.getByRole("button", { name: "Bật GPS" }).click();
  await expect(page.locator(".person", { hasText: "Hoàng Thị Mai" })).toBeVisible();
  await page.goto("/bookings");
  await page.getByLabel("Kiểu lịch").selectOption("month");
  await page.getByRole("button", { name: "Kỳ sau" }).click();
  await page.getByRole("button", { name: "Kỳ trước" }).click();
  await page
    .getByLabel("Trạng thái", { exact: true })
    .selectOption("completed");
  await page.getByRole("link", { name: /Đã hoàn thành/ }).click();
  await page.getByLabel("Chia sẻ cảm nhận").fill("Giảng dễ hiểu");
  await page.getByRole("button", { name: "Gửi đánh giá" }).click();
  await expect(page.getByText("5 sao · Giảng dễ hiểu")).toBeVisible();
  await page.reload();
  await expect(page.getByText("5 sao · Giảng dễ hiểu")).toBeVisible();
  await page.route("**/api/tutors", (r) =>
    r.fulfill({ status: 503, json: { error: "Tạm mất kết nối" } }),
  );
  await page.goto("/tutors");
  await expect(page.getByRole("alert")).toContainText("Tạm mất kết nối");
  await page.unroute("**/api/tutors");
  await page.getByRole("button", { name: "Thử lại" }).click();
  await expect(
    page.getByRole("link", { name: "Hoàng Thị Mai", exact: true }).last(),
  ).toBeVisible();
});
test("gia sư cập nhật hồ sơ, lịch rảnh và gửi hồ sơ xác minh", async ({
  page,
}) => {
  await enter(page, "Gia sư");
  await page.goto("/profile");
  await page
    .getByLabel("Giới thiệu bản thân")
    .fill("Dạy tiếng Anh theo mục tiêu học tập.");
  await page.getByRole("button", { name: "Lưu hồ sơ" }).click();
  await page.getByRole("link", { name: /Xem hồ sơ công khai/ }).click();
  await expect(
    page.getByText("Dạy tiếng Anh theo mục tiêu học tập."),
  ).toBeVisible();
  await page.goto("/availability");
  const hour = page.getByRole("group", { name: "Thứ Hai" }).getByLabel("20:00");
  await hour.check();
  await page.getByRole("button", { name: "Lưu lịch nhận dạy" }).click();
  await expect(page.getByRole("status")).toContainText("Đã lưu");
  await page.reload();
  await expect(hour).toBeChecked();
  await page.goto("/verification");
  await page.getByLabel("Họ tên trên giấy tờ").fill("Hoàng Thị Mai");
  await page.getByLabel("Mặt trước").setInputFiles("public/assets/mai.png");
  await page.getByLabel("Mặt sau").setInputFiles("public/assets/ngoc.png");
  await page.getByRole("button", { name: "Gửi hồ sơ xác minh" }).click();
  await expect(page.getByText("Đã nhận hồ sơ · Chờ kiểm tra")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Đã nhận hồ sơ · Chờ kiểm tra")).toBeVisible();
});

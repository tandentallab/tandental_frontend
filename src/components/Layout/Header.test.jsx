import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { vi } from "vitest";
import Header from "./Header";
import { api } from "../../config/api";

vi.mock("react-redux", () => ({
  useSelector: () => ({ isAuthenticated: true, user: null }),
}));
vi.mock("react-router-dom", () => ({ useNavigate: () => vi.fn() }));
vi.mock("../../config/permissions", () => ({ hasRouteAccess: () => true }));
vi.mock("../../config/api", () => ({
  API_URL: "",
  api: { get: vi.fn(), patch: vi.fn() },
}));
vi.mock("./HeaderUser", () => ({ default: () => null }));
vi.mock("./QuickAddMenu", () => ({ default: () => null }));
vi.mock("../Login/LoginModal", () => ({ default: () => null }));
vi.mock("../GhiChu/GhiChuAddModal", () => ({
  default: ({ open }) => open ? <div role="dialog">Tạo ghi chú</div> : null,
}));

test("filters notes and completes selected items while leaving failed items available", async () => {
  const notes = [
    { _id: "1", noiDung: "Gửi hàng sáng mai", trangThai: "Chưa hoàn thành" },
    { _id: "2", noiDung: "Gửi hàng buổi chiều", trangThai: "Chưa hoàn thành" },
    { _id: "3", noiDung: "Thu tiền", trangThai: "Chưa hoàn thành" },
  ];
  api.get.mockImplementation(async () => ({
    data: { success: true, data: notes.map((note) => ({ ...note })) },
  }));
  api.patch.mockImplementation(async (path, { trangThai }) => {
    if (path.includes("/2/")) throw new Error("Request failed");
    notes[0].trangThai = trangThai;
    return { data: { success: true } };
  });
  render(<Header />);
  fireEvent.click(screen.getByTitle("Ghi chú cần xử lý"));
  const popover = within(screen.getByRole("region", { name: /Ghi chú cần xử lý/ }));
  await popover.findByText("Gửi hàng sáng mai");

  fireEvent.click(popover.getByRole("button", { name: "Lọc ghi chú" }));
  fireEvent.change(popover.getByRole("combobox"), { target: { value: "Gửi hàng" } });
  expect(popover.queryByText("Thu tiền")).not.toBeInTheDocument();
  for (const checkbox of popover.getAllByRole("checkbox")) fireEvent.click(checkbox);
  expect(popover.getByText("Đã chọn 2/2")).toBeInTheDocument();
  expect(api.patch).not.toHaveBeenCalled();

  fireEvent.click(popover.getByRole("button", { name: "Đánh dấu đã xong", exact: true }));
  await waitFor(() => expect(popover.queryByText("Gửi hàng sáng mai")).not.toBeInTheDocument());
  expect(popover.getByRole("checkbox")).toBeChecked();
  expect(api.patch).toHaveBeenCalledTimes(2);
  expect(notes[2].trangThai).toBe("Chưa hoàn thành");

  expect(popover.queryByRole("button", { name: "Thêm nhanh" })).not.toBeInTheDocument();
  expect(popover.queryByRole("button", { name: "Đánh dấu đã xong tất cả" })).not.toBeInTheDocument();
  fireEvent.click(popover.getByRole("button", { name: "Thêm ghi chú" }));
  expect(screen.getByRole("dialog")).toHaveTextContent("Tạo ghi chú");
});

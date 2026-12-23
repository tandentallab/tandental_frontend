import { fireEvent, render, screen } from "@testing-library/react";
import { vi } from "vitest";
import { api } from "../../config/api";
import PhuKienModal from "./PhuKienModal";

vi.mock("../../config/api", () => ({ api: { get: vi.fn() } }));

async function openAccessories(initialSelected = []) {
  api.get.mockResolvedValue({ data: { data: [{ _id: "pk", tenPhuKien: "Khớp cắn" }] } });
  const onSave = vi.fn();
  const onClose = vi.fn();
  const { unmount } = render(
    <PhuKienModal
      compactCreate applyCatalogOrder initialSelected={initialSelected}
      implantEnabled={false} initialImplant={[]} reservedImplant={[]}
      onSave={onSave} onClose={onClose}
    />
  );
  const choose = await screen.findByRole("button", { name: "Chọn Khớp cắn" });
  return { choose, onSave, onClose, unmount };
}

test("mobile accessory quantity and ownership survive confirmation and reopening", async () => {
  const { choose, onSave, onClose, unmount } = await openAccessories();
  fireEvent.click(choose);
  expect(choose).toBeDisabled();
  expect(screen.getByLabelText("Nha khoa")).toBeChecked();
  const increase = screen.getByLabelText("Tăng số lượng Khớp cắn");
  const decrease = screen.getByLabelText("Giảm số lượng Khớp cắn");
  const quantity = screen.getByLabelText("Số lượng Khớp cắn");
  expect(quantity).toHaveValue(1);
  expect(decrease).toBeDisabled();
  fireEvent.click(increase);
  fireEvent.click(increase);
  expect(quantity).toHaveValue(3);
  fireEvent.click(decrease);
  fireEvent.click(screen.getByLabelText("Lab"));
  fireEvent.click(screen.getByRole("button", { name: "Đồng ý" }));
  expect(onSave).toHaveBeenCalledWith([{ tenPhuKien: "Khớp cắn", soLuong: 2, soHuu: "Lab" }], []);
  expect(onClose).toHaveBeenCalledOnce();

  unmount();
  const reopened = await openAccessories(onSave.mock.calls[0][0]);
  expect(reopened.choose).toBeDisabled();
  expect(screen.getByLabelText("Số lượng Khớp cắn")).toHaveValue(2);
  expect(screen.getByLabelText("Lab")).toBeChecked();
});

test("mobile accessories reject invalid quantities and can be removed", async () => {
  const { choose, onSave } = await openAccessories();
  fireEvent.click(choose);
  const quantity = screen.getByLabelText("Số lượng Khớp cắn");
  const confirm = screen.getByRole("button", { name: "Đồng ý" });
  for (const value of ["0", "1.5"]) {
    fireEvent.change(quantity, { target: { value } });
    expect(confirm).toBeDisabled();
  }
  fireEvent.change(quantity, { target: { value: "3" } });
  expect(confirm).toBeEnabled();
  fireEvent.click(screen.getByLabelText("Bỏ Khớp cắn khỏi đơn hàng"));
  expect(choose).toBeEnabled();
  fireEvent.click(confirm);
  expect(onSave).toHaveBeenCalledWith([], []);
});

test("search and catalog management keep the selected accessory and quantity", async () => {
  const { choose } = await openAccessories();
  fireEvent.click(choose);
  fireEvent.click(screen.getByLabelText("Tăng số lượng Khớp cắn"));
  fireEvent.change(screen.getByLabelText("Tìm kiếm phụ kiện"), { target: { value: "khay" } });
  expect(screen.getByText("Không có phụ kiện phù hợp.")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Tìm kiếm phụ kiện"), { target: { value: "KHỚP" } });
  fireEvent.click(screen.getByText("Quản lý danh mục"));
  expect(screen.getByLabelText("Sửa Khớp cắn")).toBeEnabled();
  fireEvent.click(screen.getByText("Xong quản lý danh mục"));
  expect(screen.getByLabelText("Số lượng Khớp cắn")).toHaveValue(2);
});

test("implant stock and regular accessories still save in separate lists", async () => {
  const onSave = vi.fn();
  const part = { _id: "implant", tenVatLieu: "Trụ mẫu", soLuong: 2, donViTinh: "cái" };
  api.get.mockImplementation(async (url) => ({
    data: { data: url === "/donhang/phu-kien-implant" ? [part] : [{ _id: "pk", tenPhuKien: "Khay" }] },
  }));
  render(
    <PhuKienModal compactCreate implantEnabled initialSelected={[]} initialImplant={[]}
      reservedImplant={[]} onSave={onSave} onClose={vi.fn()} />
  );
  fireEvent.click(await screen.findByLabelText("Chọn Khay"));
  fireEvent.click(await screen.findByLabelText("Chọn phụ kiện implant Trụ mẫu"));
  fireEvent.change(screen.getByLabelText("Số lượng implant Trụ mẫu"), { target: { value: "2" } });
  fireEvent.click(screen.getByText("Đồng ý"));
  expect(onSave).toHaveBeenCalledWith(
    [{ tenPhuKien: "Khay", soLuong: 1, soHuu: "Nha khoa" }],
    [{ vatLieu: "implant", tenVatLieu: "Trụ mẫu", soLuong: 2, donViTinh: "cái" }]
  );
});

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { vi } from "vitest";
import { api } from "../../config/api";
import { store } from "../../redux/store";
import DonHangForm from "./DonHangForm";

vi.mock("../../config/api", () => ({
  API_URL: "",
  api: { get: vi.fn(), post: vi.fn() },
}));

// Avoid importing the entire icon catalog for the closed date and note dialogs.
vi.mock("@mui/icons-material", () => ({
  ChevronLeft: () => null,
  ChevronRight: () => null,
  Close: () => null,
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function renderOrder(width = 390, path = "/donhang/create") {
  vi.stubGlobal("innerWidth", width);
  vi.stubGlobal("matchMedia", (media) => ({
    media, matches: media === "(min-width: 768px)" && width >= 768,
    addEventListener() {}, removeEventListener() {},
  }));
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    disconnect() {}
  });
  const rows = {
    "/nhakhoa": [{ _id: "nk", tenGiaoDich: "Nha khoa mẫu" }],
    "/nguoilienhe": [],
    "/benhnhan": [{ _id: "bn", hoVaTen: "Bệnh nhân mẫu", nhaKhoa: "nk" }],
    "/sanpham": [
      { _id: "sp", tenSanPham: "Mão sứ", loaiTinh: "Răng" },
      { _id: "mg", tenSanPham: "Mua giùm", nhomSanPham: "Mua giùm nha khoa", loaiTinh: "Khác" },
    ],
    "/donhang/dh": { _id: "dh", danhSachSanPham: [], ghiChuChung: "Ghi chú cũ" },
    "/donhang/phu-kien": [{ _id: "pk", tenPhuKien: "Khay lấy dấu" }],
    "/phieu-bao-hanh/don-hang/dh": [],
  };
  api.get.mockImplementation(async (url) => ({ data: { data: rows[url], hasMore: false } }));
  api.post.mockResolvedValue({ data: { data: { _id: "dh" } } });
  const onCreated = vi.fn();
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/donhang/create" element={<DonHangForm inDialog onCreated={onCreated} />} />
          <Route path="/donhang/:id/edit" element={<DonHangForm inDialog />} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );

  return onCreated;
}

test("mobile order preserves tooth positions, try-in requests and notes when saving with F3", async () => {
  const onCreated = renderOrder();
  const save = () => fireEvent.keyDown(window, { key: "F3" });
  save();
  expect(api.post).not.toHaveBeenCalled();

  async function choose(input, option) {
    fireEvent.focus(input);
    fireEvent.click(await screen.findByText(option));
  }
  await choose(screen.getByLabelText("Tên nha khoa"), "Nha khoa mẫu");
  expect(screen.queryByText(/^(Địa chỉ|Điện thoại|Mô tả):$/)).not.toBeInTheDocument();
  await choose(screen.getByLabelText("Bệnh nhân"), "Bệnh nhân mẫu");

  // Both desktop and mobile product inputs are mounted in jsdom.
  const products = within(screen.getByRole("group", { name: "Sản phẩm" }));
  await choose(products.getByPlaceholderText("Tìm sản phẩm..."), "Mão sứ");
  fireEvent.click(products.getByText("Chọn răng..."));
  const chart = within(screen.getByRole("dialog", { name: "Vị trí răng" }));
  expect(chart.queryByText(/Hàm (trên|dưới)/)).not.toBeInTheDocument();
  const teeth = chart.getAllByRole("img").map((img) => img.alt);
  expect(teeth.join(" ")).toBe(
    "18 17 16 15 14 13 12 11 21 22 23 24 25 26 27 28 48 47 46 45 44 43 42 41 31 32 33 34 35 36 37 38"
  );
  expect(chart.getAllByText(/^\d{2}$/).map((node) => node.textContent)).toEqual(teeth);
  for (const number of ["11", "21"]) {
    const tooth = screen.getByAltText(number);
    fireEvent.touchStart(tooth);
    fireEvent.touchEnd(tooth);
  }
  fireEvent.click(screen.getByText("Đồng ý"));
  expect(products.getByLabelText("Số lượng")).toHaveValue(2);
  fireEvent.change(products.getByLabelText("Màu"), { target: { value: "A2" } });
  fireEvent.change(products.getByLabelText("Ghi chú sản phẩm"), { target: { value: "Mờ" } });
  fireEvent.click(products.getByRole("button", { name: "Yêu cầu thử" }));
  fireEvent.click(screen.getByText("+ Thử Sườn"));
  fireEvent.click(screen.getByText("Xác nhận"));

  fireEvent.click(products.getByText("Thêm sản phẩm"));
  save();
  expect(api.post).not.toHaveBeenCalled();
  fireEvent.click(products.getByRole("button", { name: "Xóa sản phẩm #2" }));

  const notes = {
    chiDinhBacSi: "Chỉ định BS",
    ghiChuChung: "Ghi chú chung",
    ghiChuTaiChinh: "Tài chính",
    ghiChuSanXuat: "Sản xuất",
  };
  for (const name of Object.values(notes)) {
    const tab = screen.getByRole("tab", { name });
    fireEvent.click(tab);
    expect(tab).toHaveAttribute("aria-selected", "true");
    expect(tab).toHaveAttribute("data-filled", "false");
    const panel = screen.getByRole("tabpanel", { name });
    fireEvent.change(within(panel).getByRole("textbox"), { target: { value: name } });
    expect(tab).toHaveAttribute("data-filled", "true");
  }
  fireEvent.click(screen.getByRole("tab", { name: "Chỉ định BS" }));
  expect(screen.getByLabelText("Chỉ định của bác sĩ")).toHaveValue(notes.chiDinhBacSi);
  expect(screen.getAllByRole("tabpanel")).toHaveLength(1);

  fireEvent.click(screen.getByRole("button", { name: /^Sở hữu/ }));
  const accessories = within(screen.getByRole("dialog", { name: "Phụ kiện" }));
  fireEvent.click(await accessories.findByLabelText("Chọn Khay lấy dấu"));
  fireEvent.click(accessories.getByLabelText("Tăng số lượng Khay lấy dấu"));
  fireEvent.click(accessories.getByLabelText("Lab"));
  fireEvent.click(accessories.getByText("Đồng ý"));
  save();
  await waitFor(() => expect(onCreated).toHaveBeenCalledWith("dh"));
  expect(api.post).toHaveBeenCalledTimes(1);
  expect(api.post).toHaveBeenCalledWith("/donhang", expect.objectContaining({
    ...notes,
    nhaKhoa: "nk",
    benhNhan: "bn",
    danhSachPhuKien: [{ tenPhuKien: "Khay lấy dấu", soLuong: 2, soHuu: "Lab" }],
    danhSachSanPham: [expect.objectContaining({
      sanPham: "sp",
      soLuong: 2,
      mau: "A2",
      ghiChu: "Mờ",
      viTri: [{ kieu: "Rời", soRang: [11] }, { kieu: "Rời", soRang: [21] }],
      yeuCauThu: [expect.objectContaining({ congDoan: "Thử Sườn" })],
    })],
  }));
});

test("mobile FDI keeps a bridge across the midline and discards edits on close", () => {
  renderOrder(320);
  const products = within(screen.getByRole("group", { name: "Sản phẩm" }));
  fireEvent.click(products.getByText("Chọn răng..."));
  const start = screen.getByText("42");
  const end = screen.getByAltText("32");
  const original = Object.getOwnPropertyDescriptor(document, "elementFromPoint");
  Object.defineProperty(document, "elementFromPoint", { configurable: true, value: () => end });
  try {
    fireEvent.touchStart(start);
    fireEvent.touchMove(start, { touches: [{ clientX: 180, clientY: 140 }] });
    fireEvent.touchEnd(start);
  } finally {
    if (original) Object.defineProperty(document, "elementFromPoint", original);
    else delete document.elementFromPoint;
  }
  fireEvent.click(screen.getByText("Đồng ý"));
  expect(products.getByLabelText("Số lượng")).toHaveValue(4);
  fireEvent.click(products.getByText("42->32"));
  const inside = screen.getByAltText("41");
  fireEvent.touchStart(inside);
  fireEvent.touchEnd(inside);
  expect(screen.getByText("Chưa chọn răng nào")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Đóng" }));
  expect(products.getByText("42->32")).toBeInTheDocument();
  expect(products.getByLabelText("Số lượng")).toHaveValue(4);
});

test("date and time pickers open, and closing a changed order still asks for confirmation", async () => {
  renderOrder();
  fireEvent.click(screen.getByRole("button", { name: /^Hẹn giao / }));
  fireEvent.click(await screen.findByText("Áp dụng"));
  await waitFor(() => expect(screen.queryByText("Áp dụng")).not.toBeInTheDocument());

  const clocks = screen.getAllByRole("button", { name: /choose time/i });
  expect(clocks).toHaveLength(3);
  fireEvent.click(clocks[2]);
  fireEvent.click(await screen.findByRole("button", { name: /cancel/i }));
  await waitFor(() => expect(screen.queryByText(/cancel/i)).not.toBeInTheDocument());

  fireEvent.click(screen.getByRole("button", { name: "Đóng đơn hàng" }));
  fireEvent.click(await screen.findByText("Ở lại"));
  expect(screen.getByRole("button", { name: "Lưu (F3)" })).toBeEnabled();
  expect(api.post).not.toHaveBeenCalled();
});

test("the existing purchase-only fields appear only for Mua giùm nha khoa", async () => {
  renderOrder(320);
  const products = within(screen.getByRole("group", { name: "Sản phẩm" }));
  expect(products.queryByLabelText("Đơn giá")).not.toBeInTheDocument();
  fireEvent.focus(products.getByPlaceholderText("Tìm sản phẩm..."));
  fireEvent.click(await products.findByText("Mua giùm"));
  expect(products.getByLabelText("Đơn giá")).toBeEnabled();
  expect(products.getByLabelText("Ghi chú (tên món hàng)")).toBeEnabled();
  expect(products.queryByLabelText("Yêu cầu thử")).not.toBeInTheDocument();
  expect(products.queryByLabelText("Màu")).not.toBeInTheDocument();
});

test.each([[1024, "/donhang/create"], [390, "/donhang/dh/edit"]])(
  "at %ipx, %s keeps the original clinic details and four note fields",
  async (width, path) => {
    renderOrder(width, path);
    expect(await screen.findByText("Địa chỉ:")).toBeInTheDocument();
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
    for (const label of ["Chỉ định của bác sĩ", "Ghi chú", "Ghi chú về tài chính", "Ghi chú sản xuất"]) {
      expect(screen.getByLabelText(label)).toBeVisible();
    }
    fireEvent.click(screen.getByRole("button", { name: /^Sở hữu/ }));
    const accessories = within(screen.getByRole("dialog", { name: "Phụ kiện" }));
    fireEvent.click(await accessories.findByLabelText("Chọn Khay lấy dấu"));
    expect(accessories.queryByLabelText("Tăng số lượng Khay lấy dấu")).not.toBeInTheDocument();
    expect(accessories.getByLabelText("Số lượng Khay lấy dấu")).toHaveValue(1);
  }
);

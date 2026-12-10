import { toast } from "sonner";

export async function createExcelWorkbook() {
  const { default: ExcelJS } = await import("exceljs");
  return new ExcelJS.Workbook();
}

export function reportExcelExportError() {
  toast.error("Không thể xuất Excel. Vui lòng thử lại.");
}

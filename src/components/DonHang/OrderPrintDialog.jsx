import { useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Dialog, DialogContent, DialogTitle } from "@mui/material";

export default function OrderPrintDialog({ title, delivery = false, onClose, children }) {
  const titleId = useId();
  const frameRef = useRef(null);
  const contentRef = useRef(null);
  const [printDocument, setPrintDocument] = useState(null);

  useLayoutEffect(() => {
    const frame = frameRef.current;
    const frameWindow = printDocument?.defaultView;
    const content = contentRef.current;
    if (!frame || !frameWindow || !content) return;

    let pendingFrame;
    const resize = () => {
      const height = Math.max(content.scrollHeight, Math.ceil(content.getBoundingClientRect().height));
      frame.style.height = `${Math.max(56, height)}px`;
    };
    const scheduleResize = () => {
      window.cancelAnimationFrame(pendingFrame);
      pendingFrame = window.requestAnimationFrame(resize);
    };

    resize();
    const observer = frameWindow.ResizeObserver ? new frameWindow.ResizeObserver(scheduleResize) : null;
    observer?.observe(content);
    // The portal can replace its loading state after the dialog has already opened.
    const mutationObserver = new frameWindow.MutationObserver(scheduleResize);
    mutationObserver.observe(content, { childList: true, subtree: true, characterData: true });
    printDocument.head.addEventListener("load", scheduleResize, true);
    window.addEventListener("resize", scheduleResize);
    return () => {
      window.cancelAnimationFrame(pendingFrame);
      observer?.disconnect();
      mutationObserver.disconnect();
      printDocument.head.removeEventListener("load", scheduleResize, true);
      window.removeEventListener("resize", scheduleResize);
    };
  }, [printDocument, children]);

  const prepareFrame = (event) => {
    const frameDocument = event.currentTarget.contentDocument;
    if (!frameDocument?.body) return;
    document.head.querySelectorAll('style, link[rel="stylesheet"]').forEach((stylesheet) => {
      frameDocument.head.appendChild(stylesheet.cloneNode(true));
    });
    setPrintDocument(frameDocument);
  };

  const print = () => {
    const frame = frameRef.current;
    if (frame?.contentDocument?.querySelector(".print-area")) frame.contentWindow.print();
  };

  return (
    <Dialog
      open
      onClose={onClose}
      aria-labelledby={titleId}
      maxWidth={false}
      slotProps={{ paper: { sx: { width: delivery ? "348px" : "148mm", maxWidth: "calc(100% - 24px)", m: 1.5 } } }}
    >
      <DialogTitle id={titleId} className="flex items-center justify-between gap-2 bg-[#00a8ff] text-white">
        {title}
        <div className="flex shrink-0 items-center gap-3">
          <button
            type="button"
            className="rounded bg-white px-3 py-1 text-sm font-semibold text-sky-700 hover:bg-sky-50"
            onClick={print}
          >
            In phiếu
          </button>
          <button type="button" aria-label="Đóng phiếu" className="text-2xl leading-none" onClick={onClose}>
            &times;
          </button>
        </div>
      </DialogTitle>
      <DialogContent sx={{ p: 0 }}>
        <iframe
          ref={frameRef}
          srcDoc={'<!doctype html><html lang="vi"><head><meta charset="utf-8"></head><body style="margin:0"></body></html>'}
          onLoad={prepareFrame}
          title={title}
          className="block h-14 max-h-[75dvh] w-full border-0"
        />
        {printDocument && createPortal(
          <div ref={contentRef} style={{ display: "flow-root" }}>{children}</div>,
          printDocument.body,
        )}
      </DialogContent>
    </Dialog>
  );
}

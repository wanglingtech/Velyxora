import React, { useEffect } from "react";

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface SavedPageState {
  bodyOverflow: string;
  bodyPosition: string;
  bodyTop: string;
  bodyWidth: string;
  bodyPaddingRight: string;
  htmlOverflow: string;
  htmlOverscroll: string;
  scrollY: number;
}

let activeLocks = 0;
let savedPageState: SavedPageState | null = null;

function acquireScrollLock() {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (activeLocks === 0) {
    const body = document.body;
    const html = document.documentElement;
    const scrollBarWidth = window.innerWidth - html.clientWidth;

    savedPageState = {
      bodyOverflow: body.style.overflow,
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyWidth: body.style.width,
      bodyPaddingRight: body.style.paddingRight,
      htmlOverflow: html.style.overflow,
      htmlOverscroll: html.style.overscrollBehavior,
      scrollY: window.scrollY,
    };

    // position: fixed is the reliable cross-browser way to stop the page
    // behind a dialog from scrolling, including iOS Safari where overflow:
    // hidden alone does not lock the document.
    body.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${savedPageState.scrollY}px`;
    body.style.width = "100%";
    if (scrollBarWidth > 0) body.style.paddingRight = `${scrollBarWidth}px`;
    html.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
  }
  activeLocks += 1;
}

function releaseScrollLock() {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  activeLocks = Math.max(0, activeLocks - 1);
  if (activeLocks !== 0 || !savedPageState) return;

  const body = document.body;
  const html = document.documentElement;
  const previous = savedPageState;
  savedPageState = null;

  body.style.overflow = previous.bodyOverflow;
  body.style.position = previous.bodyPosition;
  body.style.top = previous.bodyTop;
  body.style.width = previous.bodyWidth;
  body.style.paddingRight = previous.bodyPaddingRight;
  html.style.overflow = previous.htmlOverflow;
  html.style.overscrollBehavior = previous.htmlOverscroll;
  window.scrollTo(0, previous.scrollY);
}

/**
 * Locks the whole document while at least one dialog is open. The lock is
 * reference-counted so nested dialogs (for example, a support prompt over the
 * app or a QR dialog over the support page) restore scrolling only once the
 * last one closes. It also compensates the scrollbar width to avoid jumps.
 */
export function useScrollLock(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    acquireScrollLock();
    return releaseScrollLock;
  }, [active]);
}

export function useEscapeToClose(active: boolean, onClose: () => void): void {
  useEffect(() => {
    if (!active) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [active, onClose]);
}

/**
 * Keeps keyboard focus inside a dialog and restores it to the previously
 * focused element when the dialog closes. The dialog itself receives a
 * temporary tabindex so it can be focused when it has no focusable children.
 */
export function useFocusTrap(
  dialogRef: React.RefObject<HTMLElement | null>,
  active: boolean,
  initialFocusRef?: React.RefObject<HTMLElement | null>,
): void {
  useEffect(() => {
    if (!active || !dialogRef.current) return;
    const dialog = dialogRef.current;
    const previouslyFocused = document.activeElement as HTMLElement | null;

    const getFocusable = () =>
      Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (element) => !element.hasAttribute("disabled") && element.getAttribute("aria-hidden") !== "true",
      );

    if (!dialog.hasAttribute("tabindex")) dialog.setAttribute("tabindex", "-1");
    const initial = initialFocusRef?.current ?? getFocusable()[0] ?? dialog;
    initial.focus?.();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const focusable = getFocusable();
      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (previouslyFocused?.isConnected) previouslyFocused.focus();
    };
  }, [dialogRef, active, initialFocusRef]);
}

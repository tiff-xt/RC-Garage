/*
 * Lets a button elsewhere on the page put the cursor in the chat bar at the
 * bottom, so the page points at the one bar instead of adding another box.
 */

const focusDockEvent = "rcfleets:focus-dock";

/** Puts the cursor in the chat bar, which then shows things to say. */
export function focusDock() {
  window.dispatchEvent(new Event(focusDockEvent));
}

/** Calls `onFocus` whenever something asks for the chat bar. */
export function onFocusDock(onFocus: () => void): () => void {
  window.addEventListener(focusDockEvent, onFocus);
  return () => {
    window.removeEventListener(focusDockEvent, onFocus);
  };
}

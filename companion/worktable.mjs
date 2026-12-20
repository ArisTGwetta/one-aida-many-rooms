// Isolated M9 prototype. Only the host can open a display session.
// Capture the returned presenter when starting work, never on reply.
export function worktable(element) {
  let active;
  function clear() {
    active = undefined;
    element.textContent = "";
    element.hidden = true;
  }
  function open(mayDisplay) {
    clear();
    const session = active = Symbol();
    return result => {
      if (session !== active) return false;
      if (mayDisplay() !== true) {
        clear();
        return false;
      }
      if (session !== active) return false;
      const {title, location} = result ?? {};
      if (typeof title !== "string" || !title.trim() || title.length > 120 ||
          typeof location !== "string" || !location.trim() || location.length > 300)
        throw Error("Invalid document preview");
      element.textContent = title + "\n" + location;
      element.hidden = false;
      return true;
    };
  }
  clear();
  return {open, clear};
}

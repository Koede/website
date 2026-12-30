// Arrow keys / WASD move through the open menu, Enter picks, Esc (handled elsewhere) backs out.
const DIRS = {
  ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down",
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
};

export function createMenuNav({ items, selected, select, mirrored }) {
  const $ = (id) => document.getElementById(id);
  const shown = (el) => el.getClientRects().length > 0;
  const focusables = (root) => [...root.querySelectorAll("button, a[href]")].filter((el) => el.id !== "panel-back" && shown(el));
  const focus = (el) => {
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: "nearest", inline: "nearest" });
  };
  const wrap = (i, n) => (i + n) % n;
  // Where a panel with no list starts: its first control, or the current tab.
  const start = (all) => all.find((el) => !el.closest(".subtabs")) || all.find((el) => el.classList.contains("on")) || all[0];

  function pick(i) {
    if (selected() !== i) select(i);
    focus(items()[i]);
  }

  // Nearest control in the pressed direction, judged by screen position.
  function neighbour(all, from, dir) {
    const mid = (el) => {
      const r = el.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    };
    const [x, y] = mid(from);
    let best = null,
      score = Infinity;
    for (const el of all) {
      if (el === from) continue;
      const [ex, ey] = mid(el);
      const along = dir === "left" ? x - ex : dir === "right" ? ex - x : dir === "up" ? y - ey : ey - y;
      const across = dir === "left" || dir === "right" ? Math.abs(ey - y) : Math.abs(ex - x);
      if (along <= 4) continue;
      const s = along + across * 3;
      if (s < score) (best = el), (score = s);
    }
    return best;
  }

  function lightbox(box, e, dir) {
    const [prev, next] = box.querySelectorAll(".lb-bar button");
    // Left and right arrows are already handled by the lightbox itself.
    if (e.code === "ArrowLeft" || e.code === "ArrowRight") return;
    (dir === "up" || dir === "left" ? prev : next)?.click();
  }

  function onKey(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (/INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || "")) return;
    const dir = DIRS[e.code];
    const enter = e.code === "Enter" || e.code === "NumpadEnter";
    if (!dir && !enter) return;
    const done = () => (e.preventDefault(), e.stopPropagation());

    const box = $("lightbox");
    if (box) return lightbox(box, e, dir), done();

    const pop = $("skypop");
    const panel = $("panel");
    const scope = pop && !pop.hidden ? pop : panel && !panel.hidden ? panel : null;
    if (!scope) return;
    // In the guided tour the left and right arrows keep stepping between stops.
    if (document.body.classList.contains("tour") && (e.code === "ArrowLeft" || e.code === "ArrowRight")) return;

    const all = focusables(scope);
    const cur = document.activeElement;
    const list = scope === pop ? [] : items();
    const at = list.indexOf(cur);

    if (enter) {
      if (e.repeat) return done();
      if (at >= 0) {
        done();
        if (selected() !== at) return pick(at);
        // Already picked: open its link or first photo, never close it.
        cur.parentElement.querySelector(".links a, .photos button")?.click();
        return;
      }
      if (cur && cur !== document.body) return; // a button or link: native click
      done();
      if (list.length) focus(list[Math.max(0, selected())]);
      else if (all.length) focus(start(all));
      return;
    }

    done();
    const back = dir === "up" || dir === "left";
    const tabs = all.filter((el) => el.closest(".subtabs"));
    if (list.length) {
      if (tabs.includes(cur)) {
        if (dir === "left" || dir === "right") focus(tabs[wrap(tabs.indexOf(cur) + (back ? -1 : 1), tabs.length)]);
        else if (dir === "down") pick(Math.max(0, selected()));
        return;
      }
      const from = at >= 0 ? at : selected();
      if (from < 0) return pick(back ? list.length - 1 : 0);
      if (dir === "up" && from === 0 && tabs.length) return focus(tabs.find((t) => t.classList.contains("on")) || tabs[0]);
      // The closet rail runs the other way to its list, so the right arrow means the garment to the right.
      const flip = mirrored() && (dir === "left" || dir === "right");
      return pick(wrap(from + (back !== flip ? -1 : 1), list.length));
    }

    if (!all.includes(cur)) {
      if (all.length) focus(start(all));
      return;
    }
    const next = neighbour(all, cur, dir);
    if (next) focus(next);
    else if (dir === "left" || dir === "right") focus(all[wrap(all.indexOf(cur) + (back ? -1 : 1), all.length)]);
    else $("panel-body")?.scrollBy({ top: back ? -80 : 80 });
  }

  document.addEventListener("keydown", onKey);

  return {
    // Called when a panel opens, so Enter acts on the menu and not on the close button.
    opened() {
      const body = $("panel-body");
      const all = body ? focusables(body) : [];
      const target = items()[selected()] || items()[0] || start(all);
      // Nothing to pick: leave nothing focused, so Enter does not close the panel.
      if (target) target.focus({ preventScroll: true });
      else document.activeElement?.blur();
    },
  };
}

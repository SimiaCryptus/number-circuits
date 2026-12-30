// Floating, draggable, resizable, collapsible panel manager for Number Circuits.

export function initFloatingPanels() {
  const panels = new Map();
  let topZ = 30;

  const bringToFront = (el) => {
    topZ += 1;
    // Keep floating panels below HUD (z=100) and Settings popup (z=200)
    if (topZ >= 95) {
      let z = 30;
      const ordered = [...panels.values()].sort(
        (a, b) => (parseInt(a.el.style.zIndex, 10) || 30) - (parseInt(b.el.style.zIndex, 10) || 30)
      );
      for (const p of ordered) p.el.style.zIndex = String(++z);
      topZ = z + 1;
    }
    el.style.zIndex = String(topZ);
  };

  const clampRect = (el) => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rect = el.getBoundingClientRect();
    const minTop = 58;
    const maxLeft = Math.max(8, vw - Math.min(rect.width, 160));
    const maxTop = Math.max(minTop, vh - 48);
    let left = parseFloat(el.style.left);
    let top = parseFloat(el.style.top);
    if (!Number.isFinite(left)) left = rect.left;
    if (!Number.isFinite(top)) top = rect.top;
    left = Math.max(8, Math.min(maxLeft, left));
    top = Math.max(minTop, Math.min(maxTop, top));
    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
    el.style.right = 'auto';
    el.style.bottom = 'auto';
  };

  const syncToggleBtn = (id) => {
    const p = panels.get(id);
    if (!p) return;
    const isOpen = !p.el.hidden;
    const btn = document.querySelector(`[data-panel-toggle="${id}"]`);
    if (btn) {
      btn.classList.toggle('active', isOpen);
      btn.setAttribute('aria-pressed', String(isOpen));
    }
  };

  const setCollapsed = (id, collapsed) => {
    const p = panels.get(id);
    if (!p) return;
    const isColl = Boolean(collapsed);
    if (isColl && !p.el.classList.contains('is-collapsed')) {
      p.savedHeight = p.el.style.height || `${Math.round(p.el.getBoundingClientRect().height)}px`;
      p.el.style.height = 'auto';
    } else if (!isColl && p.el.classList.contains('is-collapsed')) {
      if (p.savedHeight) p.el.style.height = p.savedHeight;
    }
    p.el.classList.toggle('is-collapsed', isColl);
    const btn = p.el.querySelector('[data-panel-collapse]');
    if (btn) {
      btn.textContent = isColl ? '▸' : '▾';
      btn.title = isColl ? 'Expand panel' : 'Collapse panel';
      btn.setAttribute('aria-expanded', String(!isColl));
    }
  };

  const open = (id, { expand = true } = {}) => {
    const p = panels.get(id);
    if (!p) return;
    p.el.hidden = false;
    if (expand) setCollapsed(id, false);
    bringToFront(p.el);
    clampRect(p.el);
    syncToggleBtn(id);
  };

  const close = (id) => {
    const p = panels.get(id);
    if (!p) return;
    p.el.hidden = true;
    syncToggleBtn(id);
  };

  const toggle = (id) => {
    const p = panels.get(id);
    if (!p) return;
    if (p.el.hidden) {
      open(id, { expand: true });
    } else if (p.el.classList.contains('is-collapsed')) {
      setCollapsed(id, false);
      bringToFront(p.el);
    } else {
      close(id);
    }
  };

  for (const el of document.querySelectorAll('.nc-float[data-panel]')) {
    const id = el.dataset.panel;
    panels.set(id, { el, savedHeight: el.style.height || '' });

    el.addEventListener('pointerdown', () => bringToFront(el));

    // Drag via header
    const head = el.querySelector('.nc-float-head');
    if (head) {
      head.addEventListener('pointerdown', (ev) => {
        if (ev.button !== 0 || ev.target.closest('button')) return;
        ev.preventDefault();
        bringToFront(el);
        const rect = el.getBoundingClientRect();
        const startX = ev.clientX;
        const startY = ev.clientY;
        const origLeft = rect.left;
        const origTop = rect.top;
        el.style.left = `${Math.round(origLeft)}px`;
        el.style.top = `${Math.round(origTop)}px`;
        el.style.right = 'auto';
        el.style.bottom = 'auto';
        head.setPointerCapture?.(ev.pointerId);
        head.classList.add('is-dragging');

        const onMove = (me) => {
          const vw = window.innerWidth;
          const vh = window.innerHeight;
          const nx = Math.max(8, Math.min(vw - 120, origLeft + (me.clientX - startX)));
          const ny = Math.max(58, Math.min(vh - 44, origTop + (me.clientY - startY)));
          el.style.left = `${Math.round(nx)}px`;
          el.style.top = `${Math.round(ny)}px`;
        };
        const onUp = (ue) => {
          head.releasePointerCapture?.(ue.pointerId);
          head.classList.remove('is-dragging');
          head.removeEventListener('pointermove', onMove);
          head.removeEventListener('pointerup', onUp);
          head.removeEventListener('pointercancel', onUp);
        };
        head.addEventListener('pointermove', onMove);
        head.addEventListener('pointerup', onUp);
        head.addEventListener('pointercancel', onUp);
      });

      head.addEventListener('dblclick', (ev) => {
        if (ev.target.closest('button')) return;
        setCollapsed(id, !el.classList.contains('is-collapsed'));
      });
    }

    // Collapse & close buttons
    el.querySelector('[data-panel-collapse]')?.addEventListener('click', () => {
      setCollapsed(id, !el.classList.contains('is-collapsed'));
    });
    el.querySelector('[data-panel-close]')?.addEventListener('click', () => close(id));

    // SE resize handle
    const handle = el.querySelector('.nc-float-resize');
    if (handle) {
      handle.addEventListener('pointerdown', (ev) => {
        if (ev.button !== 0 || el.classList.contains('is-collapsed')) return;
        ev.preventDefault();
        ev.stopPropagation();
        bringToFront(el);
        const rect = el.getBoundingClientRect();
        const startX = ev.clientX;
        const startY = ev.clientY;
        const origW = rect.width;
        const origH = rect.height;
        el.style.left = `${Math.round(rect.left)}px`;
        el.style.top = `${Math.round(rect.top)}px`;
        el.style.right = 'auto';
        el.style.bottom = 'auto';
        handle.setPointerCapture?.(ev.pointerId);

        const onMove = (me) => {
          const vw = window.innerWidth;
          const vh = window.innerHeight;
          const curLeft = parseFloat(el.style.left) || rect.left;
          const curTop = parseFloat(el.style.top) || rect.top;
          const nw = Math.max(240, Math.min(vw - curLeft - 8, origW + (me.clientX - startX)));
          const nh = Math.max(150, Math.min(vh - curTop - 8, origH + (me.clientY - startY)));
          el.style.width = `${Math.round(nw)}px`;
          el.style.height = `${Math.round(nh)}px`;
          panels.get(id).savedHeight = el.style.height;
        };
        const onUp = (ue) => {
          handle.releasePointerCapture?.(ue.pointerId);
          handle.removeEventListener('pointermove', onMove);
          handle.removeEventListener('pointerup', onUp);
          handle.removeEventListener('pointercancel', onUp);
        };
        handle.addEventListener('pointermove', onMove);
        handle.addEventListener('pointerup', onUp);
        handle.addEventListener('pointercancel', onUp);
      });
    }

    syncToggleBtn(id);
  }

  for (const btn of document.querySelectorAll('[data-panel-toggle]')) {
    btn.addEventListener('click', () => toggle(btn.dataset.panelToggle));
  }

  window.addEventListener('resize', () => {
    for (const p of panels.values()) {
      if (!p.el.hidden) clampRect(p.el);
    }
  });

  return { open, close, toggle, setCollapsed, isOpen: (id) => !panels.get(id)?.el.hidden };
}

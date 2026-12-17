function installExerciseReorder(root, canMove, onDrop) {
  let drag;
  let suppressClickUntil = 0;

  function finish(commit = false) {
    if (!drag) return;
    const { frame, ghost, rows, from, to } = drag;
    drag = null;
    cancelAnimationFrame(frame);
    ghost.remove();
    rows.forEach(row => row.classList.remove('drag-source', 'drag-target', 'drag-after'));
    suppressClickUntil = performance.now() + 400;
    if (commit && from !== to && rows[from].isConnected && rows[to].isConnected) {
      onDrop(from, to);
    }
  }

  function position() {
    const { ghost, rows, offset, y, from } = drag;
    ghost.style.top = `${y - offset}px`;
    const center = y - offset + ghost.offsetHeight / 2;
    let closest = Infinity;
    rows.forEach((row, index) => {
      if (!canMove(rows[from], row)) return;
      const rect = row.getBoundingClientRect();
      const distance = Math.abs(center - (rect.top + rect.height / 2));
      if (distance < closest) {
        closest = distance;
        drag.to = index;
      }
    });
    rows.forEach((row, index) => {
      row.classList.toggle('drag-target', index === drag.to && index !== from);
      row.classList.toggle('drag-after', index === drag.to && index > from);
    });
  }

  function scrollAtEdge() {
    if (!drag?.ghost) return;
    if (!drag.rows[drag.from].isConnected) {
      finish();
      return;
    }
    const edge = 56;
    if (drag.y < edge || drag.y > window.innerHeight - edge) {
      window.scrollBy(0, drag.y < edge ? -9 : 9);
      position();
    }
    drag.frame = requestAnimationFrame(scrollAtEdge);
  }

  function begin(target, y, id, touch) {
    if (drag) return;
    suppressClickUntil = 0;
    const handle = target.closest('.exercise-grip');
    if (!handle || handle.disabled || !canMove()) return;
    const row = handle.closest('li');
    const rows = [...root.children];
    if (rows.length < 2) return;
    const from = rows.indexOf(row);
    const rect = row.getBoundingClientRect();
    const ghost = row.cloneNode(true);
    ghost.classList.add('task-ghost');
    ghost.setAttribute('aria-hidden', 'true');
    ghost.inert = true;
    Object.assign(ghost.style, {
      left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`
    });
    drag = {rows, from, to: from, y, id, touch, offset: y - rect.top, ghost};
    document.body.append(ghost);
    row.classList.add('drag-source');
  }

  function move(y, event) {
    if (event.cancelable) event.preventDefault();
    drag.y = y;
    position();
    if (!drag.frame) drag.frame = requestAnimationFrame(scrollAtEdge);
  }

  root.addEventListener('touchstart', event => {
    if (event.touches.length !== 1) {
      finish();
      return;
    }
    const touch = event.changedTouches[0];
    begin(event.target, touch.clientY, touch.identifier, true);
  }, { passive: true });
  root.addEventListener('touchmove', event => {
    if (!drag?.touch) return;
    const touch = Array.from(event.changedTouches).find(touch => touch.identifier === drag.id);
    if (touch) move(touch.clientY, event);
  }, { passive: false });
  root.addEventListener('touchend', event => {
    if (!drag?.touch || !Array.from(event.changedTouches).some(touch => touch.identifier === drag.id)) return;
    if (event.cancelable) event.preventDefault();
    finish(true);
  }, { passive: false });
  root.addEventListener('touchcancel', () => { if (drag?.touch) finish(); });
  root.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch' && event.isPrimary && event.button === 0) {
      begin(event.target, event.clientY, event.pointerId, false);
    }
  });
  window.addEventListener('pointermove', event => {
    if (drag && !drag.touch && event.pointerId === drag.id) move(event.clientY, event);
  });
  window.addEventListener('pointerup', event => {
    if (drag && !drag.touch && event.pointerId === drag.id) finish(true);
  });
  window.addEventListener('pointercancel', event => {
    if (drag && !drag.touch && event.pointerId === drag.id) finish();
  });
  window.addEventListener('blur', () => finish());
  root.addEventListener('contextmenu', event => {
    if (event.target.closest('.exercise-grip')) event.preventDefault();
  });
  root.addEventListener('click', event => {
    if (performance.now() < suppressClickUntil) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
}

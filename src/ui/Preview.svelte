<script lang="ts">
  import { ChevronDown, CircleAlert, CircleCheck, TriangleAlert } from '@lucide/svelte';
  import { periodLabel } from '../model/codes';
  import { applyDrag, beginDrag, targetSpan, type DragMode, type DragOrigin, type DragTarget } from '../model/drag';
  import { hasTable, TABLES, type TableId } from '../model/tables';
  import { validate } from '../model/validate';
  import { pageTargets, type HitTarget } from '../layout/hit';
  import { planChart } from '../layout/plan';
  import { periodCaption } from '../layout/time';
  import { renderGanttSvg } from '../render/svg';
  import { store, type PreviewView } from '../store/project.svelte';
  import TablePreview from './TablePreview.svelte';

  const p = $derived(store.project);
  const chart = $derived(planChart(p));
  const L = $derived(chart.L);
  const G = $derived(chart.G);
  const pages = $derived(renderGanttSvg(p, L, G, { pageFrame: true }));
  const targets = $derived(G.pages.map((_, i) => pageTargets(p, L, G, i)));
  const issues = $derived(validate(p));
  const ZOOMS = [0, 0.75, 1, 1.25, 1.5];
  // 0 = fit to width. 1 = real size (96 px per inch).
  const widthCss = $derived(store.ui.zoom === 0 ? 'min(100%, calc((100vh - 190px) * ' + (G.pageW / G.pageH).toFixed(4) + '))' : `${(G.pageW / 25.4) * 96 * store.ui.zoom}px`);

  // Page budget: how much of the text block the chart uses.
  const used = $derived(Math.max(...G.pages.map((pg) => pg.height)) * G.scale);
  const over = $derived(G.fit.overflowMm > 0.01);
  const status = $derived(
    over
      ? { kind: 'bad', text: `Too long by ${Math.ceil(G.fit.overflowMm)} mm`, title: `About ${G.fit.overflowRows} row${G.fit.overflowRows === 1 ? '' : 's'} too many. See “If it does not fit” in Style and page.` }
      : G.fit.belowMinimum
        ? { kind: 'warn', text: `Font below the ${p.page.minFontSizePt} pt minimum`, title: `The chart is drawn at ${G.fit.effectiveFontPt} pt.` }
        : { kind: 'ok', text: G.pages.length === 1 ? 'Fits on one page' : `Split over ${G.pages.length} pages`, title: '' },
  );
  const notes = $derived([...G.fit.messages.map((m) => ({ level: 'info' as const, message: m, ref: undefined })), ...issues]);
  let showNotes = $state(true);

  const VIEWS = $derived<{ id: PreviewView; label: string }[]>([
    { id: 'gantt', label: 'Chart' },
    ...TABLES.filter((t) => hasTable(p, t.id) || store.ui.preview === t.id).map((t) => ({ id: t.id as PreviewView, label: t.short })),
  ]);

  // ------------------------------------------------------------ selection --
  const sel = $derived(store.selected);
  function bandsFor(i: number) {
    const s = sel;
    if (!s) return [];
    const rows = targets[i].rows.filter((r) => (s.kind === 'wp' ? r.groupId === s.id : r.ids.includes(s.id)) || targets[i].targets.some((t) => t.row === r.row && t.id === s.id));
    if (!rows.length) return [];
    const top = Math.min(...rows.map((r) => r.y));
    const bottom = Math.max(...rows.map((r) => r.y + r.h));
    return [{ y: top, h: bottom - top }];
  }

  function openInEditor(ref: string | undefined) {
    if (!ref) return;
    const kind = p.tasks.some((t) => t.id === ref) ? 'task' : p.milestones.some((m) => m.id === ref) ? 'milestone' : p.deliverables.some((d) => d.id === ref) ? 'deliverable' : null;
    if (!kind) return;
    if (kind === 'deliverable') {
      const d = p.deliverables.find((x) => x.id === ref)!;
      if (d.taskId) store.select({ kind: 'task', id: d.taskId }, true);
    } else store.select({ kind, id: ref }, true);
    store.ui.tab = 'plan';
  }

  // ----------------------------------------------------------------- drag --
  let drag = $state<{ origin: DragOrigin; mode: DragMode; x0: number; pxPerPeriod: number; delta: number; tipX: number; tipY: number; moved: boolean } | null>(null);
  let focusKey = $state<string | null>(null);

  const asTarget = (t: HitTarget): DragTarget => ({ kind: t.kind, id: t.id, seg: t.seg });

  function edge(e: PointerEvent, t: HitTarget): DragMode {
    if (!t.resizable) return 'move';
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const zone = Math.min(10, r.width / 4);
    if (e.clientX - r.left <= zone) return 'start';
    if (r.right - e.clientX <= zone) return 'end';
    return 'move';
  }

  function hover(e: PointerEvent, t: HitTarget) {
    if (drag) return;
    const m = edge(e, t);
    (e.currentTarget as HTMLElement).style.cursor = m === 'move' ? 'grab' : 'ew-resize';
  }

  function down(e: PointerEvent, t: HitTarget, pageEl: HTMLElement) {
    if (e.button !== 0) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).focus({ preventScroll: true });
    focusKey = t.key;
    const pxPerMm = pageEl.getBoundingClientRect().width / G.pageW;
    store.select(selectionOf(t), true);
    store.beginGesture();
    drag = { origin: beginDrag(p, asTarget(t)), mode: edge(e, t), x0: e.clientX, pxPerPeriod: G.periodW * G.scale * pxPerMm, delta: 0, tipX: e.clientX, tipY: e.clientY, moved: false };
    document.body.classList.add(drag.mode === 'move' ? 'dragging' : 'resizing');
  }

  function move(e: PointerEvent) {
    if (!drag) return;
    const delta = Math.round((e.clientX - drag.x0) / drag.pxPerPeriod);
    drag.tipX = e.clientX;
    drag.tipY = e.clientY;
    if (delta !== drag.delta) {
      drag.delta = delta;
      drag.moved = true;
      applyDrag(p, drag.origin, drag.mode, delta);
    }
  }

  function up(cancel = false) {
    if (!drag) return;
    if (cancel) applyDrag(p, drag.origin, drag.mode, 0);
    drag = null;
    document.body.classList.remove('dragging', 'resizing');
    store.endGesture();
  }

  function selectionOf(t: HitTarget) {
    if (t.kind === 'deliverable') {
      const d = p.deliverables.find((x) => x.id === t.id);
      if (d?.taskId) return { kind: 'task' as const, id: d.taskId };
    }
    if (t.kind === 'event') {
      const ev = p.events.find((x) => x.id === t.id);
      if (ev?.taskId) return { kind: 'task' as const, id: ev.taskId };
      if (ev?.wpId) return { kind: 'wp' as const, id: ev.wpId };
    }
    return { kind: t.kind, id: t.id } as { kind: 'task' | 'wp' | 'milestone'; id: string };
  }

  // Keyboard: arrows move by one period, Shift+arrows change the end,
  // Up/Down go to the previous/next item, Enter opens it in the editor.
  function key(e: KeyboardEvent, t: HitTarget, i: number, list: HitTarget[]) {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const d = e.key === 'ArrowRight' ? 1 : -1;
      const o = beginDrag(p, asTarget(t));
      applyDrag(p, o, e.shiftKey && t.resizable ? 'end' : e.altKey && t.resizable ? 'start' : 'move', d);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = list[i + (e.key === 'ArrowDown' ? 1 : -1)];
      if (next) {
        focusKey = next.key;
        document.querySelector<HTMLElement>(`[data-hit="${next.key}"]`)?.focus();
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      store.select(selectionOf(t), true);
      store.ui.tab = 'plan';
    }
  }

  function describe(t: HitTarget): string {
    const s = targetSpan(p, asTarget(t));
    const when = s ? (s.start === s.end ? periodLabel(p, s.start) : `${periodLabel(p, s.start)} to ${periodLabel(p, s.end)}`) : '';
    return `${t.label}, ${when}`;
  }
  const tip = $derived.by(() => {
    if (!drag) return '';
    const s = targetSpan(p, drag.origin.target);
    if (!s) return '';
    return s.start === s.end ? `${periodLabel(p, s.start)} · ${periodCaption(p, s.start)}` : `${periodLabel(p, s.start)}–${periodLabel(p, s.end)} · ${periodCaption(p, s.start).replace(/^w\/c /, '')} to ${periodCaption(p, s.end).replace(/^w\/c /, '')}`;
  });
  const pct = (mm: number, of: number) => `${((mm / of) * 100).toFixed(3)}%`;
</script>

<svelte:window onpointermove={move} onpointerup={() => up()} onpointercancel={() => up(true)} onkeydown={(e) => drag && e.key === 'Escape' && up(true)} />

<div class="preview">
  <div class="bar">
    <div class="segmented views" role="group" aria-label="What to preview">
      {#each VIEWS as v (v.id)}
        <button class:on={store.ui.preview === v.id} aria-pressed={store.ui.preview === v.id} onclick={() => (store.ui.preview = v.id)}>{v.label}</button>
      {/each}
    </div>
    {#if store.ui.preview === 'gantt'}
      <span class="status {status.kind}" role="status" title={status.title || undefined}>
        {#if status.kind === 'ok'}<CircleCheck size={16} />{:else if status.kind === 'warn'}<TriangleAlert size={16} />{:else}<CircleAlert size={16} />{/if}
        {status.text}
      </span>
      <span class="budget num" title="Height used by the chart, of the page's text block, at {G.fit.effectiveFontPt} pt">{Math.round(used)} of {Math.round(G.contentH)} mm</span>
    {/if}
  </div>
  {#if store.ui.preview === 'gantt'}
    <select class="zoom" bind:value={store.ui.zoom} aria-label="Zoom" title="Zoom">
      {#each ZOOMS as z (z)}<option value={z}>{z === 0 ? 'Fit page' : `${Math.round(z * 100)}%`}</option>{/each}
    </select>
  {/if}

  <div class="scroll" onpointerdown={(e) => e.target === e.currentTarget && store.select(null)} role="presentation">
    {#if store.ui.preview === 'gantt'}
      {#if notes.length}
        <div class="checks">
          <button class="checks-head" aria-expanded={showNotes} onclick={() => (showNotes = !showNotes)}>
            <ChevronDown size={16} />
            <span>{notes.length} note{notes.length === 1 ? '' : 's'} on this chart</span>
            {#if issues.some((i) => i.level === 'error')}<span class="chip err">{issues.filter((i) => i.level === 'error').length} to fix</span>{/if}
          </button>
          {#if showNotes}
            <ul>
              {#each notes.slice(0, 8) as n, k (k)}
                <li class={n.level}>
                  {#if n.ref}
                    <button class="link" onclick={() => openInEditor(n.ref)}>{n.message}</button>
                  {:else}{n.message}{/if}
                </li>
              {/each}
              {#if notes.length > 8}<li class="info">…and {notes.length - 8} more.</li>{/if}
            </ul>
          {/if}
        </div>
      {/if}

      <div class="pages">
        {#each pages as svg, i (i)}
          {@const T = targets[i]}
          {@const bands = bandsFor(i)}
          <div class="page-wrap" style="width:{widthCss}">
            <div class="page" style="aspect-ratio:{G.pageW} / {G.pageH}" aria-label="Page {i + 1} of {pages.length}" role="group">
              {@html svg}
              <div class="overlay" onpointerdown={(e) => e.target === e.currentTarget && store.select(null)} role="presentation">
                {#each bands as b, k (k)}
                  <div class="band" style="left:{pct(G.margins.left - 1, G.pageW)}; width:{pct(G.contentW + 2, G.pageW)}; top:{pct(b.y, G.pageH)}; height:{pct(b.h, G.pageH)}"></div>
                {/each}
                {#each T.targets as t, ti (t.key)}
                  {@const active = (focusKey ?? T.targets[0]?.key) === t.key}
                  <div
                    class="hit {t.kind}"
                    class:resizable={t.resizable}
                    class:dragging={drag && drag.origin.target.id === t.id && drag.origin.target.seg === t.seg}
                    data-hit={t.key}
                    data-id={t.id}
                    role="button"
                    tabindex={active ? 0 : -1}
                    aria-label="{describe(t)}. Arrow keys move it{t.resizable ? ', Shift and arrows change the end' : ''}; Enter opens it."
                    style="left:{pct(t.x, G.pageW)}; top:{pct(t.y, G.pageH)}; width:{pct(t.w, G.pageW)}; height:{pct(t.h, G.pageH)}"
                    onpointerdown={(e) => down(e, t, (e.currentTarget as HTMLElement).closest('.page') as HTMLElement)}
                    onpointermove={(e) => hover(e, t)}
                    onfocus={() => (focusKey = t.key)}
                    onkeydown={(e) => key(e, t, ti, T.targets)}
                  ></div>
                {/each}
              </div>
            </div>
            <!-- Page budget: the text block, how much the chart fills, and any overflow. -->
            {#if G.pages[i].rows.length}
              {@const h = G.pages[i].height * G.scale}
              <div class="rule" aria-hidden="true" style="top:{pct(G.margins.top, G.pageH)}; height:{pct(G.contentH, G.pageH)}">
                <i class="fill" style="height:{Math.min(100, (h / G.contentH) * 100).toFixed(2)}%"></i>
                {#if h > G.contentH}<i class="spill" style="top:100%; height:{Math.min(((h - G.contentH) / G.contentH) * 100, (G.margins.bottom / G.contentH) * 100).toFixed(2)}%"></i>{/if}
              </div>
            {/if}
          </div>
        {/each}
      </div>
    {:else}
      <TablePreview id={store.ui.preview as TableId} />
    {/if}
  </div>
</div>

{#if drag && drag.moved && tip}
  <div class="tip num" style="left:{drag.tipX}px; top:{drag.tipY}px">{tip}</div>
{/if}

<style>
  .preview {
    position: relative;
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  .bar {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 18px;
    flex-wrap: wrap;
    border-bottom: 1px solid var(--rule);
    background: color-mix(in srgb, var(--desk) 80%, var(--leaf));
  }
  .views {
    background: var(--leaf);
  }
  .views button {
    padding: 0 10px;
    font-size: 13px;
  }
  .views button.on {
    background: var(--cloth);
    color: var(--cloth-ink);
    box-shadow: none;
  }
  .status {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 28px;
    padding: 0 11px;
    border-radius: 999px;
    font-weight: 650;
    font-size: 13px;
  }
  .status.ok {
    background: var(--ok-wash);
    color: var(--ok);
  }
  .status.warn {
    background: var(--warn-wash);
    color: var(--warn);
  }
  .status.bad {
    background: var(--danger-wash);
    color: var(--danger);
  }
  .budget {
    font-size: 13px;
    color: var(--ink-2);
  }
  /* Floating zoom, bottom right of the desk (as in drawing tools). */
  .zoom {
    position: absolute;
    right: 18px;
    bottom: 16px;
    z-index: 5;
    height: 32px;
    border-color: transparent;
    background-color: var(--leaf);
    box-shadow: var(--lift-2);
  }
  .scroll {
    flex: 1;
    min-height: 0;
    overflow: auto;
    overscroll-behavior: contain;
    padding: 18px 26px 40px;
  }
  .checks {
    max-width: 780px;
    margin: 0 auto 16px;
    border-radius: var(--r-2);
    background: var(--leaf);
    box-shadow: var(--lift);
  }
  .checks-head {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    padding: 9px 12px;
    border: 0;
    background: transparent;
    color: var(--ink);
    font-weight: 600;
    cursor: pointer;
    text-align: left;
    border-radius: var(--r-2);
  }
  .checks-head :global(svg) {
    color: var(--ink-3);
    transition: transform 180ms var(--ease);
  }
  .checks-head[aria-expanded='false'] :global(svg) {
    transform: rotate(-90deg);
  }
  .chip.err {
    background: var(--danger-wash);
    color: var(--danger);
  }
  .checks ul {
    margin: 0;
    padding: 0 14px 12px 38px;
    font-size: 13px;
    color: var(--ink-2);
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .checks li.warning {
    color: var(--warn);
  }
  .checks li.error {
    color: var(--danger);
  }
  .link {
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    text-decoration: underline;
    text-decoration-color: color-mix(in srgb, currentColor 40%, transparent);
    text-underline-offset: 3px;
    cursor: pointer;
  }
  .link:hover {
    text-decoration-color: currentColor;
  }
  .pages {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 22px;
  }
  .page-wrap {
    position: relative;
    max-width: none;
    padding-right: 0;
  }
  .page {
    position: relative;
    width: 100%;
    background: #fff;
    box-shadow: var(--page-shadow);
  }
  .page :global(svg) {
    display: block;
    width: 100%;
    height: 100%;
  }
  .overlay {
    position: absolute;
    inset: 0;
  }
  /* The chosen line burns brightest. */
  .band {
    position: absolute;
    border-radius: 3px;
    background: rgba(200, 162, 74, 0.1);
    box-shadow: 0 0 0 2px #c8a24a;
    pointer-events: none;
    transition:
      top 160ms var(--ease),
      height 160ms var(--ease);
  }
  .hit {
    position: absolute;
    border-radius: 3px;
    touch-action: none;
    cursor: grab;
  }
  .hit:hover {
    box-shadow: 0 0 0 1.5px rgba(27, 42, 68, 0.55);
    background: rgba(27, 42, 68, 0.05);
  }
  .hit:focus-visible {
    outline: 2px solid #a9842e;
    outline-offset: 1px;
  }
  .hit.dragging {
    box-shadow: 0 0 0 2px #c8a24a;
    background: rgba(200, 162, 74, 0.12);
  }
  :global(body.dragging),
  :global(body.dragging *) {
    cursor: grabbing !important;
    user-select: none;
  }
  :global(body.resizing),
  :global(body.resizing *) {
    cursor: ew-resize !important;
    user-select: none;
  }
  /* Page budget rule. */
  .rule {
    position: absolute;
    right: -14px;
    width: 5px;
    border-radius: 3px;
    background: color-mix(in srgb, var(--ink) 14%, transparent);
  }
  .rule i {
    position: absolute;
    left: 0;
    right: 0;
    border-radius: 3px;
  }
  .fill {
    top: 0;
    background: var(--gilt);
    transition: height 200ms var(--ease);
  }
  .spill {
    background: var(--danger);
  }
  .tip {
    position: fixed;
    z-index: 120;
    transform: translate(14px, -130%);
    padding: 5px 9px;
    border-radius: var(--r-1);
    background: var(--cloth);
    color: var(--cloth-ink);
    font-size: 12.5px;
    font-weight: 600;
    white-space: nowrap;
    pointer-events: none;
    box-shadow: var(--lift-2);
  }
</style>

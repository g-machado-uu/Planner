<script lang="ts">
  import { computeCodes } from '../../model/codes';
  import { wouldCycle } from '../../model/validate';
  import type { Dependency, DepType, Id } from '../../model/types';
  import { store } from '../../store/project.svelte';
  import Help from './Help.svelte';

  let { ownerId, deps = $bindable() }: { ownerId: Id; deps: Dependency[] } = $props();
  const p = $derived(store.project);
  const codes = $derived(computeCodes(p));
  let pick = $state('');
  let type = $state<DepType>('FS');

  const TYPE_TEXT: Record<DepType, string> = {
    FS: 'starts after it finishes',
    SS: 'starts when it starts',
    FF: 'finishes when it finishes',
  };

  const nameOf = (id: Id) => {
    const t = p.tasks.find((x) => x.id === id);
    if (t) return [codes.task.get(id), t.title].filter(Boolean).join(' ');
    const m = p.milestones.find((x) => x.id === id);
    if (m) return [codes.milestone.get(id), m.title].filter(Boolean).join(' ');
    return '(deleted)';
  };

  const groups = $derived.by(() => {
    const taken = new Set(deps.map((d) => d.from));
    const ok = (id: Id) => id !== ownerId && !taken.has(id) && !wouldCycle(p, ownerId, id);
    const out: { label: string; items: { id: Id; name: string }[] }[] = [];
    for (const w of p.wps) {
      const items = p.tasks.filter((t) => t.wpId === w.id && ok(t.id)).map((t) => ({ id: t.id, name: nameOf(t.id) }));
      if (items.length) out.push({ label: [codes.wp.get(w.id), w.title].filter(Boolean).join(' '), items });
    }
    const loose = p.tasks.filter((t) => (!t.wpId || !p.wps.some((w) => w.id === t.wpId)) && ok(t.id));
    if (loose.length) out.push({ label: 'Tasks', items: loose.map((t) => ({ id: t.id, name: nameOf(t.id) })) });
    const ms = p.milestones.filter((m) => ok(m.id));
    if (ms.length) out.push({ label: 'Milestones', items: ms.map((m) => ({ id: m.id, name: nameOf(m.id) })) });
    return out;
  });

  function add() {
    if (!pick) return;
    deps = [...deps, { from: pick, type }];
    pick = '';
  }
</script>

<div class="deps">
  <div class="small muted head">
    Depends on <Help text="Draws an arrow from another task or milestone (in any work package) to this one. Use it for hand-offs: e.g. a task that needs the results of another." />
  </div>
  {#each deps as d, i (d.from)}
    <div class="dep">
      <span class="grow">{nameOf(d.from)}</span>
      <select bind:value={deps[i].type} title="How the two are linked">
        {#each Object.entries(TYPE_TEXT) as [k, v] (k)}
          <option value={k}>this {v}</option>
        {/each}
      </select>
      <button class="icon ghost danger" title="Remove link" onclick={() => (deps = deps.filter((_, j) => j !== i))}>✕</button>
    </div>
  {/each}
  {#if groups.length}
    <div class="dep">
      <select class="grow" bind:value={pick}>
        <option value="">Add a dependency…</option>
        {#each groups as g (g.label)}
          <optgroup label={g.label}>
            {#each g.items as it (it.id)}
              <option value={it.id}>{it.name}</option>
            {/each}
          </optgroup>
        {/each}
      </select>
      <select bind:value={type}>
        {#each Object.entries(TYPE_TEXT) as [k, v] (k)}
          <option value={k}>this {v}</option>
        {/each}
      </select>
      <button onclick={add} disabled={!pick}>Add</button>
    </div>
  {/if}
</div>

<style>
  .deps {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .dep {
    display: flex;
    gap: 6px;
    align-items: center;
  }
  .head {
    display: flex;
    gap: 4px;
    align-items: center;
  }
</style>

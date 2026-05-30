<script lang="ts">
  import PetScene from './lib/components/pet/PetScene.svelte';
  import { appStore } from './lib/stores/appStore';

  // Window dragging for borderless window
  function handlePointerDown(e: PointerEvent) {
    const target = e.target as HTMLElement;
    if (target.tagName === 'MAIN' || target.classList.contains('bg-area')) {
      import('@tauri-apps/api/window').then(({ getCurrentWindow }) => {
        getCurrentWindow().startDragging();
      });
    }
  }

  // Demo: cycle animation states for testing
  function cycleState() {
    const states: Array<'idle' | 'listening' | 'thinking' | 'responding' | 'success' | 'error'> = [
      'idle', 'listening', 'thinking', 'responding', 'success', 'error'
    ];
    const current = states.indexOf($appStore.animationState);
    appStore.setAnimationState(states[(current + 1) % states.length]);
  }

  $: stateLabel = $appStore.animationState;
  $: isActive = stateLabel !== 'idle';
</script>

<main onpointerdown={handlePointerDown}>
  <!-- Status indicator -->
  <div class="status-bar">
    <div class="status-dot" class:active={isActive}></div>
    <span class="status-label">{stateLabel}</span>
  </div>

  <!-- 3D Pet Area -->
  <div class="pet-area">
    <PetScene />
  </div>

  <!-- Bottom drag handle -->
  <div class="drag-handle bg-area">
    <div class="drag-indicator"></div>
  </div>

  <!-- Test button: cycle animation states -->
  <button class="test-btn" onclick={cycleState}>切换状态</button>
</main>

<style>
  :global(*) {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
  }

  :global(html, body) {
    background: transparent !important;
    overflow: hidden;
    width: 100%;
    height: 100%;
  }

  :global(#app) {
    background: transparent !important;
    width: 100%;
    height: 100%;
  }

  main {
    width: 100%;
    height: 100vh;
    background: transparent;
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    user-select: none;
    -webkit-user-select: none;
  }

  .status-bar {
    position: absolute;
    top: 6px;
    left: 12px;
    display: flex;
    align-items: center;
    gap: 6px;
    z-index: 10;
    background: rgba(0, 0, 0, 0.5);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    border-radius: 8px;
    padding: 2px 8px;
    border: 1px solid rgba(255, 215, 0, 0.2);
  }

  .status-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #666;
    transition: background 0.3s;
  }

  .status-dot.active {
    background: #ffd700;
    box-shadow: 0 0 6px #ffd700;
  }

  .status-label {
    font-size: 10px;
    color: rgba(255, 255, 255, 0.7);
    font-family: monospace;
  }

  .pet-area {
    flex: 1;
    width: 100%;
    pointer-events: auto;
  }

  .drag-handle {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    height: 24px;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: grab;
    z-index: 10;
  }

  .drag-indicator {
    width: 24px;
    height: 3px;
    background: rgba(255, 255, 255, 0.2);
    border-radius: 2px;
  }

  .test-btn {
    position: absolute;
    bottom: 30px;
    right: 10px;
    z-index: 20;
    background: rgba(0, 0, 0, 0.6);
    border: 1px solid rgba(255, 215, 0, 0.3);
    color: rgba(255, 255, 255, 0.8);
    padding: 4px 10px;
    border-radius: 6px;
    font-size: 11px;
    cursor: pointer;
    font-family: monospace;
  }

  .test-btn:hover {
    background: rgba(255, 215, 0, 0.2);
    border-color: rgba(255, 215, 0, 0.6);
    color: #ffd700;
  }
</style>

/* OrionUI — external WebUI replica of Orion's internal interface */
(() => {
  'use strict';

  const D = window.ORION_DATA;
  const host = (window.chrome && window.chrome.webview) ? window.chrome.webview : null;
  const STORAGE_KEY = 'orionui.v1';

  // -----------------------------------------------------------------------
  // Persistence
  // -----------------------------------------------------------------------
  function loadPersisted() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (_) { return null; }
  }
  let saveTimer = null;
  function persistSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persistNow, 400);
  }
  function persistNow() {
    clearTimeout(saveTimer);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        tabs: state.tabs,
        activeTab: state.activeTab,
        settings: state.settings,
        saveInstance: state.saveInstance,
        autoexecScripts: state.autoexecScripts,
        workspaceFiles: state.workspaceFiles,
        scriptsFolder: state.scriptsFolder,
        blockedServices: [...state.blocklist.blockedServices],
        blockedFunctions: [...state.blocklist.blockedFunctions],
        lastPlaceId: state.lastPlaceId || 0,
        activity: state.activity || {},
        recentGames: state.recentGames || [],
        rejoinAccountId: state.rejoinAccountId == null ? null : String(state.rejoinAccountId),
      }));
    } catch (_) {}
    // Persist editor tabs to the shared tabs.json used by the module.
    if (host && integ.tabsLoaded) {
      post({
        type: 'tabs:save',
        active_tab: state.activeTab,
        tabs: state.tabs.map((t) => ({ name: t.name, content: t.content || '' })),
      });
    }
  }

  // -----------------------------------------------------------------------
  // State
  // -----------------------------------------------------------------------
  const state = {
    view: 'home',
    lastPlaceId: 0,
    activity: {},
    recentGames: [],
    rejoinAccountId: null,
    homeAccountMenuOpen: false,
    rejoinBusyPlaceId: 0,
    gameInfo: {},
    homeThumb: {},
    homeReleases: null,
    homeReleasesAt: 0,
    homeReleasesLoading: false,
    tabs: [{ name: 'Untitled tab', content: 'print("Orion ready")' }],
    activeTab: 0,
    tabCounter: 1,
    sidebarOpen: { workspace: true, scripts: true, clients: true },
    sidebarFilter: '',
    sidePillState: {},
    workspaceFiles: D.workspaceFiles.map((x) => ({ ...x })),
    scriptsFolder: D.scriptsFolder.map((x) => ({ ...x })),
    logs: D.logs.map((x) => ({ ...x })),
    logFilter: '',
    logLevel: 0,
    logSource: '',
    autoScroll: true,
    gameConsole: [],
    gameConsoleSince: 0,
    gameConsoleFetching: false,
    gameConsoleLocalSeq: 0,
    gameConsoleCollapsed: false,
    gameConsoleBuilt: false,
    execMode: 'All',
    settings: {
      antiAfk: true,
      autoExec: true,
      internalUI: true,
      fpsOverlay: false,
      mcp: false,
      logs: false,
      oth: true,
      raknet: false,
      net: false,
      autoUpdate: false,
      theme: 'Dark',
      asciiEffect: 'Swell',
      blurBg: true,
      blurRadius: 4,
      blurVersion: 2,
    },
    toggleKey: 'Insert',
    listeningKey: false,
    fpsCap: 0,
    disable3d: false,
    updateStatus: 'Up to date',
    robloxInstall: { busy: false, stage: '', message: '', error: '', warning: '', version: '', percent: 0 },
    robloxVersions: { loading: false, loaded: false, at: 0, entries: [], error: '' },
    robloxVersionMenuOpen: false,
    robloxSelectedVersion: '',
    robloxCustomVersionOpen: false,
    robloxCustomVersion: '',
    setup: {
      open: false, step: 'pick', folders: [], selected: '', loading: false,
      emuState: 'idle', modState: 'idle', emuMsg: '', modMsg: '', emuProgress: 0, modProgress: 0,
      error: '', busy: false,
    },
    settingsSection: 0,
    saveInstance: {
      useGameName: true,
      addTimestamp: true,
      uniqueFileNames: true,
      copyToClipboard: false,
      openFolderAfterSave: true,
      outputFormat: 'rbxl',
      resume: true,
      customFileName: '',
      outputSubfolder: '',
      skipSaveInstance: false,
      decompileScripts: false,
      decompileLimit: 128,
      decompilerFlags: '',
      savePlayers: true,
      savePlayerCharacters: false,
      saveNilInstances: true,
      ignoreArchivable: false,
      noscripts: false,
      skipDerivedProps: true,
      skipPartNoise: true,
      skipLegacyNoise: true,
      skipUiNoise: true,
      skipVisualExtras: false,
      ignoreNames: '',
      ignoreClasses: '',
      skipProperties: '',
      chunkMaxMs: 22,
      chunkStepMs: 1,
      chunkStartMs: 5,
      instanceTimeoutMs: 2000,
      showProgressWindow: true,
    },
    autoexecScripts: D.autoexecScripts.map((x) => ({ ...x })),
    blocklist: {
      services: D.blocklistServices.slice(),
      functions: D.blocklistFunctions.slice(),
      blockedServices: new Set(D.defaultBlockedServices),
      blockedFunctions: new Set(D.defaultBlockedFunctions),
      search: '',
    },
    emulatorFlags: D.emulatorFlags.map((x) => ({ ...x })),
    emulatorConfig: null,
    hwidProfile: '',
    browser: {
      query: '',
      filter: 0,
      items: [],
      page: 1,
      totalPages: 1,
      loading: false,
      loadingMore: false,
      error: '',
      loadedOnce: false,
      requestId: 0,
      searchTimer: null,
      scrollReset: true,
    },
    explorer: {
      tree: host ? null : D.explorerTree,
      live: false,
      propsCache: new Map(),
      propsLoading: new Set(),
      propsFailed: new Set(),
      propsBusy: '',
      childrenLoading: new Set(),
      loading: false,
      expanded: new Set(['game', 'game.Workspace', 'game.Workspace.Map', 'game.Players', 'game.ReplicatedStorage']),
      selected: 'game.Workspace',
      selectedPath: 'game.Workspace',
      treeSig: '',
      filter: '',
      propsOpen: true,
      propsFilter: '',
      collapsedCats: new Set(),
      tool: 'none',
      toolPickSerial: 0,
      toolPollBusy: false,
      toolHasTarget: false,
      toolOnScreen: true,
      toolSelectedPath: '',
      toolSwitching: false,
      editing: null,
      propOverrides: {},
      lastUpdated: Date.now(),
      lastClickPath: '',
      lastClickTime: 0,
      refreshSpin: false,
      deleted: new Set(),
    },
    instances: D.instances.map((x) => ({ ...x })),
    selectedInstances: new Set(D.instances.map((x) => x.id)),
    accounts: [],
    selectedAccounts: new Set(),
    accountsLoaded: false,
    accountsBusy: false,
    savingPid: 0,
    addAccountOpen: false,
    addAccountBusy: false,
    addAccountError: '',
    accountCookie: '',
    quickJoin: { placeId: '', jobId: '' },
    batches: JSON.parse(JSON.stringify(D.initialBatches)),
    batchOffset: 0,
    windows: [],
    nextWindowId: 1,
    zCounter: 60,
    monaco: null,
    monacoReady: false,
    asciiBackdrop: null,
    outputBuilt: false,
    scriptsBuilt: false,
    explorerBuilt: false,
    saveProgressTimer: null,
  };

  // Load persisted state
  (function restore() {
    const saved = loadPersisted();
    if (!saved) return;
    try {
      if (Array.isArray(saved.tabs) && saved.tabs.length) {
        state.tabs = saved.tabs.map((t, i) => ({
          name: t && t.name ? String(t.name) : ('Untitled tab' + (i ? ' ' + (i + 1) : '')),
          content: t && typeof t.content === 'string' ? t.content : '',
        }));
        const at = Number(saved.activeTab || 0);
        state.activeTab = Number.isFinite(at) && at >= 0 && at < state.tabs.length ? at : 0;
      }
      if (saved.settings && typeof saved.settings === 'object') {
        Object.assign(state.settings, saved.settings);
        // Older saves could sit at a near-invisible blur (e.g. 2px); bump once.
        if (saved.settings.blurVersion !== 2) {
          if (!(Number(state.settings.blurRadius) >= 4)) state.settings.blurRadius = 4;
          state.settings.blurVersion = 2;
        }
      }
      if (saved.lastPlaceId) state.lastPlaceId = Number(saved.lastPlaceId) || 0;
      if (saved.activity && typeof saved.activity === 'object') state.activity = saved.activity;
      if (Array.isArray(saved.recentGames))
        state.recentGames = saved.recentGames.filter((g) => g && Number(g.placeId) > 0).slice(0, 8);
      if (typeof saved.rejoinAccountId === 'string') state.rejoinAccountId = saved.rejoinAccountId;
      if (saved.saveInstance && typeof saved.saveInstance === 'object')
        Object.assign(state.saveInstance, saved.saveInstance);
      if (Array.isArray(saved.autoexecScripts) && saved.autoexecScripts.length)
        state.autoexecScripts = saved.autoexecScripts.map((x) => ({ ...x }));
      if (Array.isArray(saved.workspaceFiles) && saved.workspaceFiles.length)
        state.workspaceFiles = saved.workspaceFiles.map((x) => ({ ...x }));
      if (Array.isArray(saved.scriptsFolder) && saved.scriptsFolder.length)
        state.scriptsFolder = saved.scriptsFolder.map((x) => ({ ...x }));
      if (Array.isArray(saved.blockedServices))
        state.blocklist.blockedServices = new Set(saved.blockedServices);
      if (Array.isArray(saved.blockedFunctions))
        state.blocklist.blockedFunctions = new Set(saved.blockedFunctions);
    } catch (_) {}
  })();

  // -----------------------------------------------------------------------
  // Small helpers
  // -----------------------------------------------------------------------
  const $ = (id) => document.getElementById(id);
  function setStatusPos(text) { const el = $('statusPos'); if (el) el.textContent = text; }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function post(msg) {
    if (host) host.postMessage(msg);
  }

  function nowTime() {
    const d = new Date();
    return d.toTimeString().slice(0, 8);
  }

  function formatCount(n) {
    if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
    if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
    return String(n);
  }

  function formatInt(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  // Icons come from OrionModule's Solar bold-duotone atlas (solar_icons.png)
  // so the external UI uses the exact same glyph cells as the internal UI.
  const SI_INDEX = {
    play: 0, code: 1, terminal: 2, settings: 3, delete: 4, clipboard: 5, copy: 6, plus: 7,
    stop: 8, close: 9, search: 10, refresh: 11, folder: 12, save: 13, plug: 14, globe: 15,
    tree: 16, pulse: 17, minimize: 18, cursor: 19, move: 20, rotate: 21, scale: 22, mark: 23, home: 24,
  };
  function si(name, extra) {
    const idx = SI_INDEX[name] != null ? SI_INDEX[name] : 0;
    const col = idx % 8;
    const row = Math.floor(idx / 8);
    return '<span class="si si-' + name + (extra ? ' ' + extra : '') + '" style="--icol:' + col + ';--irow:' + row + '"></span>';
  }

  // Same Lua "moon" logo as the internal UI (draw_lua_logo): filled disc with
  // a cut-out circle and a small satellite dot.
  const LUA_LOGO_SVG = '<svg class="lua-logo" viewBox="0 0 24 24" aria-hidden="true"><defs><mask id="orionLuaLogoMask"><rect width="24" height="24" fill="#fff"/><circle cx="14.2" cy="9.8" r="2.1" fill="#000"/></mask></defs><circle cx="11.3" cy="12.7" r="7" fill="currentColor" mask="url(#orionLuaLogoMask)"/><circle cx="18.8" cy="5.3" r="1.9" fill="currentColor"/></svg>';

  const ICONS = {
    close: si('close'),
    refresh: si('refresh'),
    copy: si('copy'),
    save: si('save'),
    settings: si('settings'),
    browse: si('globe'),
    plug: si('plug'),
    play: si('play'),
    delete: si('delete'),
    folder: si('folder'),
    clipboard: si('clipboard'),
    search: si('search'),
    pulse: si('pulse'),
    tree: si('tree'),
    stop: si('stop'),
  };

  // -----------------------------------------------------------------------
  // Host RPC, injector state and live module bridge
  // -----------------------------------------------------------------------
  const integ = {
    tabsLoaded: false,
    bridgeOnline: false,
    connecting: false,
    state: null,
    self: null,
    update: null,
    mcp: null,
    emulator: null,
    emulatorBuild: '',
    emulatorSig: '',
    emulatorAttached: false,
    emulatorInstall: null,
    emulatorUpdate: null,
    emulatorCheckBusy: false,
    emulatorInstallBusy: false,
    emulatorWarned: '',
    procs: [],
    procsSig: '',
    seenPlaces: new Set(),
    announcedBatches: new Set(),
    batchesSeeded: false,
    seenInstances: new Set(),
    clientOrder: [],
    instancesSig: '',
    logsSig: '',
    instancesFetching: false,
    logsFetching: false,
    saveTimer: null,
    timers: {},
    toggleKeyVk: 45,
    autoUpdateChecked: false,
    emuAutoInstallTried: false,
    setupPrompted: false,
    emuChecked: false,
    moduleChecked: false,
    launching: false,
    moduleProgress: { busy: false, percent: 0, message: '' },
    emulatorProgress: { busy: false, percent: 0, message: '' },
  };

  const rpcPending = new Map();
  let rpcSeq = 0;
  function rpc(type, payload, timeoutMs) {
    return new Promise((resolve) => {
      if (!host) { resolve({ ok: false, error: 'Host unavailable' }); return; }
      const id = ++rpcSeq;
      let done = false;
      const finish = (res) => {
        if (done) return;
        done = true;
        rpcPending.delete(id);
        clearTimeout(timer);
        resolve(res && typeof res === 'object' ? res : { ok: true, result: res });
      };
      const timer = setTimeout(() => finish({ ok: false, error: 'Request timed out' }), timeoutMs || 12000);
      rpcPending.set(id, finish);
      post(Object.assign({ type, id }, payload || {}));
    });
  }
  function resolveRpc(data) {
    if (data == null || data.id == null) return false;
    const fn = rpcPending.get(data.id);
    if (!fn) return false;
    fn(data);
    return true;
  }

  const bridgePending = new Map();
  let bridgeSeq = 0;
  function bridgeCall(method, params, timeoutMs) {
    return new Promise((resolve, reject) => {
      if (!host) { reject(new Error('Host unavailable')); return; }
      const id = ++bridgeSeq;
      let done = false;
      const finish = (fn, arg) => {
        if (done) return;
        done = true;
        bridgePending.delete(id);
        clearTimeout(timer);
        fn(arg);
      };
      const timer = setTimeout(() => finish(reject, new Error('Bridge request timed out (' + method + ')')), timeoutMs || 25000);
      bridgePending.set(id, { resolve: (v) => finish(resolve, v), reject: (e) => finish(reject, e) });
      post({ type: 'bridge', id, method, params: params || {} });
    });
  }

  function handleHostEvent(data) {
    if (!data || typeof data !== 'object') return;
    if (data.type === 'window:state') {
      document.body.classList.toggle('is-maximized', !!data.maximized);
      return;
    }
    if (data.type === 'robloxVersions') {
      resolveRpc(data);
      return;
    }
    if (data.type === 'robloxReinstall') {
      if (data.action === 'progress') {
        state.robloxInstall = Object.assign({}, state.robloxInstall || {}, {
          busy: true, stage: data.stage || '', message: data.message || 'Installing Roblox...',
          percent: Number(data.percent) || 0, error: '', warning: '',
        });
        setScopedProgress('roblox', state.robloxInstall.percent, state.robloxInstall.message);
        return;
      }
      const ok = !!data.ok;
      state.robloxInstall = {
        busy: false, stage: '', percent: 100,
        message: ok ? (data.message || 'Roblox reinstalled') : '',
        error: ok ? '' : (data.error || data.message || 'Roblox reinstall failed'),
        warning: data.warning || '', version: data.displayVersion || '',
      };
      resolveRpc(data);
      if (ok) {
        toast('Roblox', data.message || 'Roblox reinstalled', 'success');
        if (data.warning) {
          addLog('WARN', 'Roblox', data.warning);
          toast('Roblox', data.warning, 'error');
        }
        if (data.versionFolder) {
          state.robloxSelectedVersion = String(data.versionFolder);
          state.robloxCustomVersionOpen = false;
          state.robloxCustomVersion = '';
        }
        loadRobloxVersionCatalog(true);
        rpc('emulator:state', {}, 8000).catch(() => {});
        post({ type: 'procs', id: 0 });
      } else {
        toast('Roblox', data.error || data.message || 'Roblox reinstall failed', 'error');
      }
      refreshCurrentViewForRobloxUI();
      return;
    }
    if (data.type === 'clipboard') {
      const cb = state.pendingClipboard;
      state.pendingClipboard = null;
      if (cb) cb(data.text || '');
      return;
    }
    if (data.type === 'thumbResult') { resolveRpc(data); return; }
    if (data.type === 'gameInfo') { resolveRpc(data); return; }
    if (data.type === 'emulatorFolders') { resolveRpc(data); return; }
    if (data.type === 'moduleUpdate') {
      resolveRpc(data);
      handleModuleUpdateEvent(data);
      return;
    }
    if (data.type === 'emulatorUpdate') {
      resolveRpc(data);
      handleEmulatorUpdateEvent(data);
      return;
    }
    if (data.type === 'fileOpened') { openTab(data.name || 'Untitled.lua', data.content || ''); return; }
    if (data.type === 'fileSaved') { toast('Editor', 'Saved ' + (data.name || '')); return; }
    if (data.type === 'procs') {
      integ.procs = Array.isArray(data.processes) ? data.processes : [];
      let recentChanged = false;
      for (const p of integ.procs) {
        const pid = p && p.placeId ? Number(p.placeId) || 0 : 0;
        if (!pid) continue;
        state.lastPlaceId = pid;
        if (!integ.seenPlaces.has(pid)) {
          integ.seenPlaces.add(pid);
          if (noteRecentGame(pid, { touch: true })) recentChanged = true;
        }
      }
      if (recentChanged && state.view === 'home') renderHome();
      resolveRpc(data);
      if (data.emulator) applyEmulatorInstall(data.emulator);
      if (data.bridge && !integ.bridgeOnline && !integ.connecting) tryBridgeConnect();
      else if (!data.bridge && integ.bridgeOnline && !integ.connecting) setBridgeOffline('Orion bridge disconnected');
      const sig = integ.procs.slice().sort((a, b) => Number(a.pid || 0) - Number(b.pid || 0)).map((p) => [p.pid, p.injected ? 1 : 0, p.title || '', p.startTime || 0,
        p.username || '', p.displayName || '', p.avatarUrl || '', p.userId || 0, p.placeId || 0].join(':')).join('|');
      if (sig !== integ.procsSig) {
        integ.procsSig = sig;
        renderSidebar();
        if (state.view === 'instances') {
          const old = $('view-instances').querySelector('.inst-scroll');
          const top = old ? old.scrollTop : 0;
          renderInstances();
          const nu = $('view-instances').querySelector('.inst-scroll');
          if (nu) nu.scrollTop = top;
        }
      }
      updateLaunchUI();
      return;
    }
    if (data.type === 'bridgeResult') {
      const p = bridgePending.get(data.id);
      if (!p) return;
      if (data.ok) p.resolve(data.result || {});
      else p.reject(new Error(data.error || 'Bridge error'));
      return;
    }
    if (data.type === 'fsList') {
      const files = Array.isArray(data.files) ? data.files : [];
      const entries = files.map((f) => ({ name: String(f.name || ''), size: Number(f.size || 0) })).filter((f) => f.name);
      if (data.kind === 'scripts') state.scriptsFolder = entries;
      else if (data.kind === 'workspace') state.workspaceFiles = entries;
      renderSidebar();
      resolveRpc(data);
      return;
    }
    if (data.type === 'fsRead' || data.type === 'fsWrite' || data.type === 'fsDelete' || data.type === 'browserFetch') {
      resolveRpc(data);
      return;
    }
    if (data.type === 'accountCookie') {
      resolveRpc(data);
      return;
    }
    if (data.type === 'gameLaunch') {
      if (Array.isArray(data.accounts) && data.accounts.length) {
        state.accounts = data.accounts;
        state.accountsLoaded = true;
        pruneAccountSelection();
      }
      resolveRpc(data);
      return;
    }
    if (data.type === 'accounts') {
      state.accounts = Array.isArray(data.accounts) ? data.accounts : [];
      state.accountsLoaded = true;
      pruneAccountSelection();
      resolveRpc(data);
      if (state.view === 'home') renderHome();
      if (state.view === 'instances') renderInstances();
      if (state.view === 'accounts') renderAccounts();
      return;
    }
    if (data.type === 'accountOp') {
      if (Array.isArray(data.accounts)) state.accounts = data.accounts;
      state.accountsLoaded = true;
      state.accountsBusy = false;
      state.savingPid = 0;
      pruneAccountSelection();
      if (!resolveRpc(data) && data.op === 'launch') {
        // Launch result when not awaited through rpc (defensive).
        if (data.ok) toast('Accounts', 'Launched saved account(s)', 'success');
        else toast('Accounts', data.error || 'Could not launch accounts', 'error');
      }
      if (state.view === 'home') renderHome();
      if (state.view === 'instances') renderInstances();
      if (state.view === 'accounts') renderAccounts();
      return;
    }
    if (data.type === 'emulatorLaunched') {
      resolveRpc(data);
      if (data.ok) toast('Emulator', 'Launching Roblox...', 'success');
      else toast('Emulator', data.error || 'Could not launch Roblox', 'error');
      integ.launching = false;
      updateLaunchUI();
      post({ type: 'procs', id: 0 });
      return;
    }
    if (data.type === 'emulatorConfig') {
      state.emulatorConfig = data;
      if (Array.isArray(data.flags)) {
        const mapped = data.flags.map((f) => ({
          name: String(f.name || ''), note: String(f.note || ''), effect: f.effect === 'live' ? 'live' : 'next launch',
          mask: f.mask || 0, on: !!f.on,
        })).filter((f) => f.name);
        // Host flags mirror emu.ini; live emulator flags come from the bridge.
        if (!(state.emulatorAttached && integ.bridgeOnline)) state.emulatorFlags = mapped;
      }
      if (typeof data.seed === 'string' && data.seed && (!state.hwidProfile || state.hwidProfile === 'auto' || state.hwidProfile === data.seed)) {
        state.hwidProfile = data.seed;
      }
      applyEmulatorInstall(data);
      resolveRpc(data);
      maybeRerenderSettings();
      if (host) {
        integ.emuChecked = true;
        maybeOpenSetupPrompt();
      }
      if (state.view === 'home') renderHome();
      return;
    }
    if (data.type === 'tabsLoaded') {
      applyServerTabs(data.tabs);
      resolveRpc(data);
      return;
    }
  }

  host && host.addEventListener('message', (e) => {
    let data = e.data;
    if (typeof data === 'string') { try { data = JSON.parse(data); } catch (_) { return; } }
    handleHostEvent(data);
  });

  function applyServerTabs(raw) {
    integ.tabsLoaded = true;
    if (!raw || !Array.isArray(raw.tabs) || !raw.tabs.length) return false;
    const tabs = raw.tabs.filter((t) => t && typeof t === 'object').map((t, i) => ({
      name: t.name ? String(t.name) : ('Untitled tab' + (i ? ' ' + (i + 1) : '')),
      content: typeof t.content === 'string' ? t.content : '',
    }));
    if (!tabs.length) return false;
    state.tabs = tabs;
    const at = Number(raw.active_tab || 0);
    state.activeTab = Number.isFinite(at) && at >= 0 && at < tabs.length ? at : 0;
    renderTabs();
    loadActiveIntoEditor();
    renderSidebar();
    return true;
  }

  function refreshFsList(kind) {
    rpc('fs:list', { kind });
  }

  function probeBridge(attempts) {
    if (!host) return;
    let left = attempts;
    const step = () => {
      if (integ.bridgeOnline) return;
      if (integ.connecting) { setTimeout(step, 500); return; }
      tryBridgeConnect().then((ok) => {
        if (ok || --left <= 0) return;
        setTimeout(step, 900);
      });
    };
    setTimeout(step, 500);
  }

  async function tryBridgeConnect() {
    if (!host || integ.connecting) return false;
    integ.connecting = true;
    let ok = false;
    try {
      const st = await bridgeCall('state', {}, 6000);
      const first = !integ.bridgeOnline;
      integ.bridgeOnline = true;
      applyBridgeState(st);
      // Tell the module it's driven by the external UI (internal main panel
      // stays hidden, notifications and explorer tool overlay keep rendering).
      bridgeCall('external.set', { enabled: true }, 4000).catch(() => {});
      if (first) {
        toast('Orion', 'Connected to Orion' + (st && st.version ? ' v' + st.version : ''), 'success');
        const selfInfo = st && st.self ? st.self : null;
        addGameConsoleNotice('attach', 'Attached to Roblox' +
          (selfInfo && selfInfo.username ? ' as ' + selfInfo.username : '') +
          (selfInfo && selfInfo.placeId ? ' \u2022 Place ' + selfInfo.placeId : '') +
          (selfInfo && selfInfo.pid ? ' \u2022 PID ' + selfInfo.pid : ''));
        addGameConsoleNotice('system', 'Orion v' + (st && st.version ? st.version : '?') + ' bridge connected');
        startBridgePolls();
        syncBridgeData();
        maybeAutoUpdate();
        recordActivity('inject');
        if (selfInfo && selfInfo.placeId) {
          if (noteRecentFromSelf(selfInfo) && state.view === 'home') renderHome();
        }
      }
      ok = true;
    } catch (_) {
      if (integ.bridgeOnline) setBridgeOffline('Orion bridge connection lost');
    } finally {
      integ.connecting = false;
      updateLaunchUI();
    }
    return ok;
  }

  function setBridgeOffline(msg) {
    if (!integ.bridgeOnline) return;
    integ.bridgeOnline = false;
    stopBridgePolls();
    stopToolPolling();
    state.explorer.tool = 'none';
    state.explorer.tree = null;
    state.explorer.live = false;
    state.explorer.selected = '';
    state.explorer.selectedPath = '';
    state.explorer.treeSig = '';
    state.explorer.propsCache.clear();
    state.explorer.propsLoading.clear();
    state.explorer.propsFailed.clear();
    state.explorer.childrenLoading.clear();
    buildExplorerFlat();
    state.instances = [];
    state.batches = [];
    state.selectedInstances = new Set();
    integ.seenInstances = new Set();
    integ.instancesSig = '';
    integ.batchesSeeded = false;
    integ.announcedBatches.clear();
    addGameConsoleNotice('system', 'Disconnected from Roblox module');
    renderGameConsole();
    if (state.view === 'explorer') {
      renderExplorerTools();
      renderExplorer();
    }
    if (state.view === 'instances') renderInstances();
    renderSidebar();
    updateExecuteLabel();
    toast('Orion', msg || 'Orion bridge disconnected', 'error');
    updateLaunchUI();
  }

  function startBridgePolls() {
    stopBridgePolls();
    integ.timers.instances = setInterval(() => { if (integ.bridgeOnline) refreshInstances(); }, 1500);
    integ.timers.logs = setInterval(() => { if (integ.bridgeOnline) refreshLogs(); }, 1500);
    integ.timers.console = setInterval(() => { if (integ.bridgeOnline) refreshGameConsole(); }, 1000);
    integ.timers.state = setInterval(() => { if (integ.bridgeOnline) refreshBridgeState(); }, 5000);
  }
  function stopBridgePolls() {
    for (const k of Object.keys(integ.timers)) { clearInterval(integ.timers[k]); delete integ.timers[k]; }
  }

  function maybeRerenderSettings() {
    if (state.view !== 'settings' || state.listeningKey) return;
    const ae = document.activeElement;
    if (ae && ae.closest && ae.closest('#view-settings') && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA')) return;
    renderSettingsContent();
  }

  function homeInputFocused() {
    const ae = document.activeElement;
    return !!(ae && ae.matches && ae.matches('[data-robversion]'));
  }

  function applyBridgeState(st) {
    if (!st || typeof st !== 'object') return;
    integ.state = st;
    if (st.self && typeof st.self === 'object') {
      integ.self = st.self; state.selfInfo = st.self;
      noteRecentFromSelf(st.self);
    }
    if (st.version) state.version = st.version;
    if (st.settings && typeof st.settings === 'object') {
      const s = st.settings;
      for (const k of ['antiAfk', 'autoExec', 'internalUI', 'fpsOverlay', 'mcp', 'logs', 'oth', 'raknet', 'net', 'autoUpdate']) {
        if (typeof s[k] === 'boolean') state.settings[k] = s[k];
      }
      if (typeof s.toggleKey === 'string' && s.toggleKey) state.toggleKey = s.toggleKey;
      if (typeof s.toggleKeyVk === 'number') integ.toggleKeyVk = s.toggleKeyVk;
    }
    if (st.update && typeof st.update === 'object') {
      integ.update = st.update;
      state.updateStatus = st.update.message || state.updateStatus || 'Up to date';
    }
    integ.emulatorAttached = !!st.emulatorAttached;
    state.emulatorAttached = !!st.emulatorAttached;
    maybeRerenderSettings();
    if (state.view === 'home' && !homeInputFocused()) renderHome();
  }

  async function refreshBridgeState() {
    if (!integ.bridgeOnline) return;
    try {
      const st = await bridgeCall('state', {}, 6000);
      if (integ.bridgeOnline) applyBridgeState(st);
    } catch (_) {}
  }

  async function syncBridgeData() {
    await Promise.allSettled([loadSaveInstance(), loadAutoexec(), loadBlocklist(), loadEmulator(), loadUpdater(), loadMcpInfo()]);
    if (!integ.bridgeOnline) return;
    renderGameConsole();
    if (state.view === 'explorer') refreshExplorerTree();
    await Promise.allSettled([refreshInstances(), refreshLogs(), refreshGameConsole()]);
  }

  async function loadSaveInstance() {
    try {
      const r = await bridgeCall('saveinstance.get', {}, 8000);
      if (r && typeof r === 'object') { Object.assign(state.saveInstance, r); maybeRerenderSettings(); }
    } catch (_) {}
  }
  async function loadAutoexec() {
    try {
      const r = await bridgeCall('autoexec.list', {}, 8000);
      if (r && Array.isArray(r.scripts)) {
        state.autoexecScripts = r.scripts.map((s) => ({
          name: String(s.name || ''), fullPath: String(s.fullPath || ''), placeId: Number(s.placeId || 0), enabled: !!s.enabled,
        }));
        state.autoexecPlaceId = Number(r.placeId || 0);
        maybeRerenderSettings();
      }
    } catch (_) {}
  }
  async function loadBlocklist() {
    try {
      const r = await bridgeCall('blocklist.get', {}, 15000);
      if (!r) return;
      if (Array.isArray(r.services)) {
        state.blocklist.services = r.services.map((x) => String(x.name || '')).filter(Boolean);
        state.blocklist.blockedServices = new Set(r.services.filter((x) => x.blocked).map((x) => String(x.name || '')));
      }
      if (Array.isArray(r.functions)) {
        state.blocklist.functions = r.functions.map((x) => String(x.name || '')).filter(Boolean);
        state.blocklist.blockedFunctions = new Set(r.functions.filter((x) => x.blocked).map((x) => String(x.name || '')));
      }
      state.blocklist.schema = r.schema;
      maybeRerenderSettings();
    } catch (_) {}
  }
  function emulatorDisplayFlags() {
    const attached = host ? !!(integ.bridgeOnline && state.emulatorAttached) : true;
    if (attached && Array.isArray(state.emulatorFlags) && state.emulatorFlags.length) return state.emulatorFlags;
    if (host && state.emulatorConfig && Array.isArray(state.emulatorConfig.flags)) return state.emulatorConfig.flags;
    if (host) return [];
    return state.emulatorFlags || [];
  }

  function setLocalEmulatorFlag(name, value) {
    for (const arr of [state.emulatorFlags, state.emulatorConfig && state.emulatorConfig.flags]) {
      if (!Array.isArray(arr)) continue;
      for (const item of arr) {
        if (item && item.name === name) item.on = value;
      }
    }
  }

  function refreshEmulatorSettings() {
    if (!host) return;
    rpc('emulator:state', {}, 8000);
    if (integ.bridgeOnline) loadEmulator();
  }

  async function loadEmulator() {
    if (!host) return;
    try {
      const r = await bridgeCall('emulator.state', {}, 8000);
      if (!r) return;
      const wasAttached = !!state.emulatorAttached;
      integ.emulator = r;
      integ.emulatorAttached = !!r.attached;
      state.emulatorAttached = !!r.attached;
      let changed = wasAttached !== !!r.attached;
      if (r.attached) {
        const build = r.build || '';
        if (integ.emulatorBuild !== build) { integ.emulatorBuild = build; changed = true; }
        const flags = (Array.isArray(r.flags) ? r.flags : []).map((f) => ({
          name: String(f.name || ''), note: String(f.note || ''), effect: f.effect === 'live' ? 'live' : 'next launch',
          mask: f.mask || 0, on: Number(f.value || 0) > 0,
        })).filter((f) => f.name);
        const sig = JSON.stringify(flags) + '|' + build + '|' + (r.seed || 0) + '|' + (r.moduleStatus || '') + '|' +
          (r.console == null ? '' : r.console) + '|' + (r.status || '');
        if (sig !== integ.emulatorSig) {
          integ.emulatorSig = sig;
          state.emulatorFlags = flags;
          changed = true;
        }
      }
      if (changed) maybeRerenderSettings();
    } catch (_) {}
  }
  async function loadUpdater() {
    try {
      const r = await bridgeCall('updater.state', {}, 8000);
      if (r) { integ.update = r; state.updateStatus = r.message || 'Up to date'; maybeRerenderSettings(); }
    } catch (_) {}
  }
  async function loadMcpInfo() {
    try {
      const r = await bridgeCall('mcp.info', {}, 8000);
      if (r) { integ.mcp = r; maybeRerenderSettings(); }
    } catch (_) {}
  }

  async function refreshInstances() {
    if (!integ.bridgeOnline || integ.instancesFetching) return;
    integ.instancesFetching = true;
    try {
      const r = await bridgeCall('instances.list', {}, 10000);
      applyInstances(r);
    } catch (_) {} finally { integ.instancesFetching = false; }
  }

  function applyInstances(r) {
    if (!r || !Array.isArray(r.instances)) return;
    if (r.self && typeof r.self === 'object') { integ.self = r.self; state.selfInfo = r.self; noteRecentFromSelf(r.self); }
    const instances = r.instances.map((i) => ({
      id: String(i.id || ''), pid: Number(i.pid || 0), port: Number(i.port || 0), createdMs: Number(i.createdMs || 0),
      ordinal: Number(i.ordinal || 0), isSelf: !!i.isSelf, username: i.username || '', placeId: Number(i.placeId || 0), jobId: i.jobId || '',
    })).filter((i) => i.id).sort((a, b) =>
      (Number(a.createdMs || 0) - Number(b.createdMs || 0)) ||
      (Number(a.pid || 0) - Number(b.pid || 0)) ||
      String(a.id).localeCompare(String(b.id)));
    const liveIds = new Set(instances.map((i) => i.id));
    const prevSeen = integ.seenInstances;
    const selected = new Set();
    for (const inst of instances) {
      if (!prevSeen.has(inst.id) || state.selectedInstances.has(inst.id)) selected.add(inst.id);
    }
    integ.seenInstances = liveIds;
    state.selectedInstances = selected;
    state.instances = instances;
    state.batches = Array.isArray(r.batches) ? r.batches.map((b) => ({
      batchId: Number(b.batchId || 0), mode: String(b.mode || 'Current'), targetCount: Number(b.targetCount || 0),
      payloadBytes: Number(b.payloadBytes || 0), startedMs: Number(b.startedMs || 0), finishedMs: Number(b.finishedMs || 0),
      finished: !!b.finished,
      instances: (Array.isArray(b.instances) ? b.instances : []).map((run) => ({
        instanceId: run.instanceId || '', ordinal: Number(run.ordinal || 0), pid: Number(run.pid || 0), isSelf: !!run.isSelf,
        username: run.username || '', status: String(run.status || 'Pending'), message: run.message || '',
        logs: (Array.isArray(run.logs) ? run.logs : []).map((l) => ({ timestamp: String(l.timestamp || ''), message: String(l.message || ''), error: !!l.error })),
        startedMs: Number(run.startedMs || 0), finishedMs: Number(run.finishedMs || 0),
      })),
    })) : [];
    if (!integ.batchesSeeded) {
      for (const b of state.batches) integ.announcedBatches.add(b.batchId);
      integ.batchesSeeded = true;
    } else {
      for (const b of state.batches) {
        if (integ.announcedBatches.has(b.batchId) || !b.finished) continue;
        integ.announcedBatches.add(b.batchId);
        const okCount = b.instances.filter((r) => r.status === 'Success').length;
        const failed = b.instances.filter((r) => r.status === 'Failed');
        if (failed.length) {
          addGameConsoleNotice('error', 'Batch #' + b.batchId + ' \u2022 ' + okCount + '/' + b.instances.length + ' succeeded \u2022 failed: ' +
            failed.map((f) => f.message || ('instance ' + f.ordinal)).join('; ').slice(0, 140));
        } else {
          addGameConsoleNotice('exec', 'Batch #' + b.batchId + ' finished \u2022 ' + b.mode + ' \u2022 ' + okCount + '/' + b.instances.length + ' succeeded');
        }
      }
    }
    const sig = JSON.stringify({
      i: instances.map((i) => [i.id, i.ordinal, i.username, i.placeId, i.isSelf, i.pid, i.port]),
      b: state.batches.map((b) => [b.batchId, b.finished, b.instances.length, b.instances.map((x) => x.status)]),
    });
    if (sig !== integ.instancesSig) {
      integ.instancesSig = sig;
      if (state.view === 'instances') {
        const old = $('view-instances').querySelector('.inst-scroll');
        const top = old ? old.scrollTop : 0;
        renderInstances();
        const nu = $('view-instances').querySelector('.inst-scroll');
        if (nu) nu.scrollTop = top;
      }
      renderSidebar();
      updateExecuteLabel();
    }
  }

  async function refreshLogs() {
    if (!integ.bridgeOnline || integ.logsFetching) return;
    integ.logsFetching = true;
    try {
      const r = await bridgeCall('logs.list', { limit: 600 }, 10000);
      if (r && Array.isArray(r.entries)) applyLogs(r.entries, r.total);
    } catch (_) {} finally { integ.logsFetching = false; }
  }

  function applyLogs(entries, total) {
    const mapped = entries.map((e) => {
      let time = nowTime();
      let level = String(e.level || 'INFO').toUpperCase();
      let source = String(e.source || 'log');
      let text = e.message != null ? String(e.message) : '';
      const c = String(e.content || '');
      const m = /^\[[^\]]*?(\d{2}:\d{2}:\d{2})[^\]]*\]\s*\[TID:[^\]]*\]\s*\[([^\]]+)\]\s*\[([^\]]+)\]\s*([\s\S]*)$/.exec(c);
      if (m) {
        time = m[1]; level = m[2].toUpperCase(); source = m[3]; text = m[4].replace(/\s+$/, '');
      } else if (!text && c) {
        text = c.replace(/\s+$/, '');
      }
      return { time, level, source, text };
    });
    const last = mapped.length ? mapped[mapped.length - 1] : null;
    const sig = mapped.length + '|' + (total == null ? '' : total) + '|' + (last ? last.time + '|' + last.level + '|' + last.source + '|' + last.text : '');
    if (sig === integ.logsSig && state.logs.length === mapped.length) return;
    integ.logsSig = sig;
    state.logs = mapped;
    if (state.view === 'output') renderLogs();
  }

  function emulatorModuleMissing() {
    const e = integ.emulatorInstall;
    return !!(e && e.moduleAvailable === false);
  }

  function emulatorAttachAllowed() {
    const e = integ.emulatorInstall;
    if (!host) return false;
    if (!e) return true;
    return !!e.installed && !e.blocked && e.moduleAvailable !== false;
  }

  function emulatorModuleWarning() {
    return 'Module.dll was not found in Roblox\\Versions\\Orion. Use Install in OrionUI.';
  }

  function emulatorInstallWarning() {
    const e = integ.emulatorInstall;
    if (e && e.moduleAvailable === false) return emulatorModuleWarning();
    if (e && e.message) return e.message;
    return 'Emulator is not installed into the Roblox folder. Use Install/Reinstall in OrionUI.';
  }

  function applyEmulatorInstall(data) {
    if (!data || typeof data !== 'object' || !host) return;
    const prev = integ.emulatorInstall;
    integ.emulatorInstall = data;
    const changed = !prev || !!prev.installed !== !!data.installed || !!prev.blocked !== !!data.blocked ||
      !!prev.moduleAvailable !== !!data.moduleAvailable ||
      (prev.message || '') !== (data.message || '') || (prev.folder || '') !== (data.folder || '');
    if (!changed) return;
    if (data.blocked || data.moduleAvailable === false) {
      const msg = emulatorInstallWarning();
      if (integ.emulatorWarned !== msg) {
        integ.emulatorWarned = msg;
        toast('Emulator', msg, 'error');
        addGameConsoleNotice('error', 'Emulator: ' + msg);
      }
    } else {
      integ.emulatorWarned = '';
    }
    updateLaunchUI();
    renderSidebar();
    if (state.view === 'instances') renderInstances();
    if (state.view === 'settings' && SETTINGS_TABS[state.settingsSection] && SETTINGS_TABS[state.settingsSection].id === 'emulator') maybeRerenderSettings();
    if (state.view === 'home' && !homeInputFocused()) renderHome();
  }

  function updateLaunchUI() {
    const btn = $('launchBtn');
    const label = $('launchLabel');
    const dot = $('launchDot');
    if (!btn || !label || !dot) return;
    const procs = Array.isArray(integ.procs) ? integ.procs.filter((p) => p && p.pid) : [];
    btn.classList.remove('injected', 'busy', 'blocked');
    if (!host) {
      btn.disabled = true;
      label.textContent = 'Launch';
      dot.className = 'status-dot';
      btn.title = 'Launch is only available in OrionUI.exe';
      return;
    }
    const emuInstall = integ.emulatorInstall;
    const moduleMissing = emuInstall && emuInstall.moduleAvailable === false;
    const emuBlocked = emuInstall && (emuInstall.blocked || !emuInstall.installed);
    if (integ.launching) {
      btn.disabled = true;
      btn.classList.add('busy');
      label.textContent = 'Launching...';
      dot.className = 'status-dot ready';
      btn.title = 'Launching Roblox...';
      return;
    }
    if (emuBlocked || moduleMissing) {
      btn.disabled = false;
      btn.classList.add('blocked');
      label.textContent = 'Launch';
      dot.className = 'status-dot';
      btn.title = emulatorInstallWarning();
      dot.title = emulatorInstallWarning();
      return;
    }
    btn.disabled = false;
    if (integ.bridgeOnline) {
      btn.classList.add('injected');
      label.textContent = 'Launch';
      dot.className = 'status-dot injected';
      btn.title = 'Launch another Roblox client (bridge connected)';
      dot.title = 'Orion bridge connected';
      return;
    }
    label.textContent = 'Launch';
    if (procs.length) {
      dot.className = 'status-dot ready';
      btn.title = 'Launch Roblox (client running, waiting for bridge)';
      dot.title = 'Roblox is running (' + procs.length + ' process' + (procs.length > 1 ? 'es' : '') + ')';
      return;
    }
    dot.className = 'status-dot';
    btn.title = 'Launch Roblox through the emulator';
    dot.title = 'Roblox is not running';
  }

  function onLaunchClick() {
    if (!host || integ.launching) return;
    if (!emulatorAttachAllowed()) {
      openSetupModal('pick');
      const warn = emulatorInstallWarning();
      if (warn) toast('Emulator', warn, 'error');
      return;
    }
    integ.launching = true;
    updateLaunchUI();
    rpc('emulator:launch-roblox', {}, 15000).then((res) => {
      integ.launching = false;
      if (res && !res.ok) toast('Emulator', res.error || 'Could not launch Roblox', 'error');
      updateLaunchUI();
    }).catch((e) => {
      integ.launching = false;
      toast('Emulator', (e && e.message) || 'Could not launch Roblox', 'error');
      updateLaunchUI();
    });
    setTimeout(() => { if (integ.launching) { integ.launching = false; updateLaunchUI(); } }, 6000);
  }

  function initIntegration() {
    const btn = $('launchBtn');
    if (btn) btn.addEventListener('click', onLaunchClick);
    initSetupModal();
    if (!host) { updateLaunchUI(); return; }
    // Live data replaces the demo state once the host is available.
    state.workspaceFiles = [];
    state.scriptsFolder = [];
    state.logs = [];
    state.instances = [];
    state.selectedInstances = new Set();
    state.batches = [];
    state.autoexecScripts = [];
    renderSidebar();
    updateLaunchUI();
    rpc('tabs:load');
    rpc('fs:list', { kind: 'workspace' });
    rpc('fs:list', { kind: 'scripts' });
    rpc('accounts:list');
    rpc('emulator:state');
    rpc('procs');
    maybeAutoUpdate();
    setInterval(() => { if (host) post({ type: 'procs', id: 0 }); }, 500);
    tryBridgeConnect();
  }

  function copyText(text, toastTitle, toastDesc) {
    post({ type: 'clipboard:write', text });
    if (toastTitle) toast(toastTitle, toastDesc || 'Copied to clipboard');
  }

  function readClipboard(cb) {
    state.pendingClipboard = cb;
    post({ type: 'clipboard:read' });
  }

  // -----------------------------------------------------------------------
  // Toasts
  // -----------------------------------------------------------------------
  function toast(title, desc, kind) {
    const root = $('toastRoot');
    const el = document.createElement('div');
    el.className = 'toast' + (kind ? ' ' + kind : '');
    el.innerHTML = '<div class="toast-title">' + esc(title) + '</div><div class="toast-desc">' + esc(desc || '') + '</div>';
    root.appendChild(el);
    while (root.children.length > 5) root.removeChild(root.firstChild);
    setTimeout(() => {
      el.style.transition = 'opacity .25s ease, transform .25s ease';
      el.style.opacity = '0';
      el.style.transform = 'translateY(6px)';
      setTimeout(() => el.remove(), 260);
    }, 4200);
  }

  // -----------------------------------------------------------------------
  // Logs
  // -----------------------------------------------------------------------
  function addLog(level, source, text) {
    state.logs.push({ time: nowTime(), level, source, text });
    if (state.logs.length > 2000) state.logs.splice(0, state.logs.length - 2000);
    if (state.view === 'output') renderLogs();
  }

  // -----------------------------------------------------------------------
  // Game Console (in-game prints/warnings/errors + small Orion status lines)
  // -----------------------------------------------------------------------
  const GC_LABELS = { print: 'PRINT', warn: 'WARN', error: 'ERROR', info: 'INFO', attach: 'ATTACH', exec: 'EXEC', system: 'ORION' };

  function trimGameConsole() {
    if (state.gameConsole.length > 800) state.gameConsole.splice(0, state.gameConsole.length - 800);
  }

  function addGameConsoleNotice(kind, text) {
    state.gameConsoleLocalSeq++;
    state.gameConsole.push({
      id: 'local' + state.gameConsoleLocalSeq,
      seq: null,
      time: nowTime(),
      kind: kind || 'system',
      text: String(text || ''),
      local: true,
    });
    trimGameConsole();
    renderGameConsole();
  }

  function renderGameConsole() {
    const scroll = $('gcScroll');
    if (!scroll) return;
    const panel = $('gameConsole');
    if (panel) panel.classList.toggle('collapsed', !!state.gameConsoleCollapsed);
    const toggle = $('gcToggle');
    if (toggle) toggle.textContent = state.gameConsoleCollapsed ? '\u25b8' : '\u25be';
    if (state.gameConsoleCollapsed) return;
    const atBottom = scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 36;
    const prevTop = scroll.scrollTop;
    if (!state.gameConsole.length) {
      scroll.innerHTML = '<div class="gc-empty">Game prints, warnings and errors appear here.</div>';
      return;
    }
    scroll.innerHTML = state.gameConsole.map((e) => {
      const label = GC_LABELS[e.kind] || String(e.kind || 'INFO').toUpperCase();
      return '<div class="gc-line ' + esc(e.kind) + '"><span class="gc-time">' + esc(e.time || '') + '</span>' +
        '<span class="gc-kind">' + esc(label) + '</span><span class="gc-text">' + esc(e.text || '') + '</span></div>';
    }).join('');
    if (atBottom) scroll.scrollTop = scroll.scrollHeight;
    else scroll.scrollTop = prevTop;
  }

  async function refreshGameConsole() {
    if (!integ.bridgeOnline || state.gameConsoleFetching) return;
    state.gameConsoleFetching = true;
    try {
      const res = await bridgeCall('game.console', { since: state.gameConsoleSince, limit: 200 }, 8000);
      if (res && Array.isArray(res.entries)) {
        const now = nowTime();
        for (const e of res.entries) {
          const seq = Number(e.seq || 0);
          if (!seq) continue;
          const type = String(e.type || 'Output');
          const kind = /error/i.test(type) ? 'error' : (/warn/i.test(type) ? 'warn' : (/info|hint/i.test(type) ? 'info' : 'print'));
          state.gameConsole.push({ id: 'g' + seq, seq, time: now, kind, text: String(e.text != null ? e.text : ''), local: false });
        }
        const latest = Number(res.latest_seq || 0);
        if (latest > state.gameConsoleSince) state.gameConsoleSince = latest;
        if (res.entries.length) {
          trimGameConsole();
          renderGameConsole();
        }
      }
    } catch (_) {} finally {
      state.gameConsoleFetching = false;
    }
  }

  async function clearGameConsole() {
    state.gameConsole = [];
    renderGameConsole();
    if (host && integ.bridgeOnline) {
      try {
        const res = await bridgeCall('game.console', { since: 0, limit: 1 }, 5000);
        if (res && res.latest_seq != null) state.gameConsoleSince = Math.max(state.gameConsoleSince, Number(res.latest_seq || 0));
      } catch (_) {}
    } else {
      state.gameConsoleSince = 0;
    }
  }

  function initGameConsole() {
    if (state.gameConsoleBuilt) return;
    state.gameConsoleBuilt = true;
    const clearBtn = $('gcClear');
    const toggleBtn = $('gcToggle');
    if (clearBtn) clearBtn.addEventListener('click', () => { clearGameConsole(); });
    if (toggleBtn) toggleBtn.addEventListener('click', () => { state.gameConsoleCollapsed = !state.gameConsoleCollapsed; renderGameConsole(); });
    renderGameConsole();
  }

  // -----------------------------------------------------------------------
  // Navigation / window chrome
  // -----------------------------------------------------------------------
  const views = ['home', 'editor', 'output', 'scripts', 'explorer', 'accounts', 'settings', 'instances'];

  function navigate(view) {
    if (!views.includes(view)) return;
    state.view = view;
    for (const v of views) {
      const el = $('view-' + v);
      if (el) el.classList.toggle('active', v === view);
    }
    document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
    $('sidebar').classList.toggle('hidden', view !== 'editor');
    closeMenus();
    state.robloxVersionMenuOpen = false;
    state.homeAccountMenuOpen = false;
    updateNavPill();
    if (view === 'home') renderHome();
    if (view === 'editor') {
      setStatusPos = 'Ln ' + state.cursorLine() + ', Col ' + state.cursorCol() + '  •  UTF-8';
      if (state.monaco) setTimeout(() => { state.monaco.layout(); }, 0);
    } else {
      setStatusPos = '';
    }
    if (view === 'output') { buildOutputView(); renderLogs(); }
    if (view === 'scripts') {
      buildScriptsView();
      if (host && !state.browser.loadedOnce && !state.browser.loading) browserSearch();
      else renderBrowser();
    }
    if (view === 'explorer') {
      buildExplorerView();
      renderExplorer();
      if (host && integ.bridgeOnline && (!state.explorer.live || Date.now() - state.explorer.lastUpdated > 1200))
        refreshExplorerTree({ auto: true });
    }
    if (view === 'accounts') {
      renderAccounts();
      if (host) rpc('accounts:list');
    }
    if (view === 'settings') {
      renderSettings();
      const settingsTab = SETTINGS_TABS[state.settingsSection];
      if (settingsTab && settingsTab.id === 'emulator') refreshEmulatorSettings();
    }
    if (view === 'instances') {
      renderInstances();
      if (host) {
        post({ type: 'procs', id: 0 });
        rpc('accounts:list');
      }
    }
  }

  function updateNavPill() {
    const active = document.querySelector('.nav-item.active');
    const pill = $('navPill');
    if (!active || !pill) return;
    pill.style.left = active.offsetLeft + 'px';
    pill.style.width = active.offsetWidth + 'px';
  }
  state.cursorLine = () => state.cursor ? state.cursor.line : 1;
  state.cursorCol = () => state.cursor ? state.cursor.col : 1;
  state.cursor = { line: 1, col: 1 };

  function initTitlebar() {
    const topbar = $('topbar');
    const minBtn = $('winMin'), maxBtn = $('winMax'), closeBtn = $('winClose');
    if (minBtn) minBtn.addEventListener('click', () => post({ type: 'window:minimize' }));
    if (maxBtn) maxBtn.addEventListener('click', () => post({ type: 'window:maximize' }));
    if (closeBtn) closeBtn.addEventListener('click', () => post({ type: 'window:close' }));
    // Resize strips for the frameless window (native sizing loop via host).
    ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].forEach((edge) => {
      const grip = document.createElement('div');
      grip.className = 'resize-edge ' + edge;
      grip.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        post({ type: 'window:resize', edge });
      });
      document.body.appendChild(grip);
    });
    if (!topbar) return;
    const onControl = (e) => !!e.target.closest('.win-btn, .nav-item, button, input, a');
    topbar.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || onControl(e)) return;
      post({ type: 'window:drag' });
    });
    topbar.addEventListener('dblclick', (e) => {
      if (onControl(e)) return;
      post({ type: 'window:maximize' });
    });
  }

  function initShell() {
    initTitlebar();
    bindHomeEvents();
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => navigate(btn.dataset.view));
    });
    window.addEventListener('resize', () => { updateNavPill(); if (state.monaco) state.monaco.layout(); });
    document.addEventListener('mousedown', (e) => {
      if (e.target.closest('.dropdown') || e.target.closest('.ctx-menu') || e.target.closest('.color-popup')) return;
      closeMenus();
    }, true);
  }

  function closeMenus() {
    document.querySelectorAll('.dropdown, .ctx-menu, .color-popup').forEach((n) => n.remove());
    state.openMenu = null;
  }

  // -----------------------------------------------------------------------
  // Editor + tabs + Monaco
  // -----------------------------------------------------------------------
  function currentTab() {
    if (state.activeTab < 0 || state.activeTab >= state.tabs.length) return null;
    return state.tabs[state.activeTab];
  }

  function renderTabs() {
    const strip = $('tabstrip');
    strip.innerHTML = '';
    state.tabs.forEach((tab, i) => {
      const el = document.createElement('div');
      el.className = 'tab' + (i === state.activeTab ? ' active' : '');
      el.title = tab.name;
      el.innerHTML = LUA_LOGO_SVG + '<span class="name">' + esc(tab.name) + '</span>';
      if (state.tabs.length > 1) {
        const close = document.createElement('button');
        close.className = 'close';
        close.title = 'Close tab';
        close.innerHTML = ICONS.close;
        close.addEventListener('click', (e) => { e.stopPropagation(); closeTab(i); });
        el.appendChild(close);
      }
      el.addEventListener('click', () => switchTab(i));
      strip.appendChild(el);
    });
    const add = document.createElement('button');
    add.className = 'tab-add';
    add.title = 'New tab';
    add.textContent = '+';
    add.addEventListener('click', () => addTab());
    strip.appendChild(add);
    requestAnimationFrame(scrollActiveTabIntoView);
  }

  function scrollActiveTabIntoView() {
    const strip = $('tabstrip');
    if (!strip) return;
    const el = strip.querySelector('.tab.active');
    if (!el) return;
    const left = el.offsetLeft;
    const right = left + el.offsetWidth;
    const pad = 16;
    if (left < strip.scrollLeft) strip.scrollLeft = Math.max(0, left - pad);
    else if (right > strip.scrollLeft + strip.clientWidth) strip.scrollLeft = right - strip.clientWidth + pad;
  }

  function addTab(name, content) {
    state.tabCounter++;
    let finalName = name;
    if (!finalName) {
      const existing = new Set(state.tabs.map((t) => t.name));
      finalName = state.tabs.length === 0 ? 'Untitled tab' : 'Untitled tab ' + state.tabCounter;
      while (existing.has(finalName)) {
        state.tabCounter++;
        finalName = 'Untitled tab ' + state.tabCounter;
      }
    }
    state.tabs.push({ name: finalName, content: typeof content === 'string' ? content : '' });
    state.activeTab = state.tabs.length - 1;
    renderTabs();
    loadActiveIntoEditor();
    renderSidebar();
    persistSoon();
  }

  function openTab(name, content) {
    const idx = state.tabs.findIndex((t) => t.name === name);
    if (idx >= 0) {
      state.tabs[idx].content = content;
      state.activeTab = idx;
    } else {
      state.tabs.push({ name: name || 'Untitled.lua', content: content || '' });
      state.activeTab = state.tabs.length - 1;
    }
    renderTabs();
    loadActiveIntoEditor();
    renderSidebar();
    persistSoon();
    navigate('editor');
  }

  function closeTab(index) {
    if (state.tabs.length <= 1) return;
    state.tabs.splice(index, 1);
    if (state.activeTab >= state.tabs.length) state.activeTab = state.tabs.length - 1;
    else if (index < state.activeTab) state.activeTab--;
    renderTabs();
    loadActiveIntoEditor();
    renderSidebar();
    persistSoon();
  }

  function switchTab(index) {
    if (index < 0 || index >= state.tabs.length || index === state.activeTab) return;
    state.activeTab = index;
    renderTabs();
    loadActiveIntoEditor();
    renderSidebar();
    persistSoon();
  }

  function loadActiveIntoEditor() {
    const tab = currentTab();
    const content = tab ? (tab.content || '') : '';
    if (state.monaco && state.monacoReady) {
      state.monaco.setValue(content);
    } else {
      $('editorFallback').value = content;
    }
    $('editorFallback').classList.toggle('hidden', state.monacoReady);
    $('monaco').classList.toggle('ready', state.monacoReady);
  }

  $('editorFallback').addEventListener('input', () => {
    const tab = currentTab();
    if (!tab) return;
    tab.content = $('editorFallback').value;
    persistSoon();
  });

  function updateExecuteLabel() {
    const all = state.execMode === 'All';
    const sel = state.execMode === 'Selected';
    const label = all ? 'Execute All' : (sel ? 'Execute (' + state.selectedInstances.size + ')' : 'Execute');
    $('btnExecuteLabel').textContent = label;
    const chip = $('btnExecMode');
    chip.textContent = all ? 'All' : (sel ? 'Selected' : 'Current');
    chip.classList.toggle('primary', !all);
    chip.title = 'Execution target: ' + (all ? 'all connected instances' : (sel ? 'selected instances' : 'current instance')) + ' (click to cycle All / Selected / Current)';
  }

  function dispatchModeKey(mode) {
    return mode === 'All' ? 'all' : (mode === 'Selected' ? 'selected' : 'current');
  }

  async function dispatchBridge(code, opts) {
    const o = opts || {};
    if (!integ.bridgeOnline) {
      toast('Editor', 'Launch Roblox to connect', 'error');
      return false;
    }
    const mode = o.mode || state.execMode;
    const modeKey = dispatchModeKey(mode);
    if (modeKey === 'selected') {
      const ids = Array.isArray(o.ids) ? o.ids : [...state.selectedInstances];
      if (!ids.length) {
        toast('Instances', 'No instances selected - select targets in Instances tab');
        return false;
      }
      o.ids = ids;
    }
    const params = { code, mode: modeKey };
    if (modeKey === 'selected') params.ids = o.ids;
    try {
      await bridgeCall('dispatch.exec', params, 30000);
      recordActivity('exec');
      const targetLabel = modeKey === 'all' ? 'all targets' : (modeKey === 'selected' ? params.ids.length + ' selected target(s)' : 'current instance');
      addGameConsoleNotice('exec', 'Script executed \u2022 ' + targetLabel + ' \u2022 ' + code.length + ' bytes');
      if (o.toast !== false) toast('Editor', 'Script dispatched');
      refreshInstances();
      return true;
    } catch (e) {
      const msg = String((e && e.message) || 'Execution failed');
      if (/No instances selected/i.test(msg)) { toast('Instances', 'No instances selected - select targets in Instances tab'); addGameConsoleNotice('error', 'Execution failed \u2022 no instances selected'); }
      else if (/No execution target/i.test(msg)) { toast('Editor', 'No execution target available'); addGameConsoleNotice('error', 'Execution failed \u2022 no execution target'); }
      else if (/bridge is not available/i.test(msg)) { toast('Editor', 'Launch Roblox to connect', 'error'); }
      else { toast('Editor', msg, 'error'); addGameConsoleNotice('error', 'Execution failed \u2022 ' + msg); }
      return false;
    }
  }

  function executeCode(src) {
    if (!src || !src.length) {
      toast('Editor', 'Nothing to execute');
      return;
    }
    if (state.execMode === 'Selected' && state.selectedInstances.size === 0) {
      toast('Instances', 'No instances selected - select targets in Instances tab');
      return;
    }
    dispatchBridge(src, { toast: true }).then((ok) => {
      if (ok) {
        state.batchOffset = 0;
        if (state.view === 'instances') renderInstances();
        updateExecuteLabel();
      }
    });
  }

  function executeCurrent() {
    const tab = currentTab();
    if (!tab || !tab.content || tab.content.trim() === '') {
      toast('Editor', 'Nothing to execute');
      return;
    }
    executeCode(tab.content);
  }

  function initEditorToolbar() {
    const tabstrip = $('tabstrip');
    if (tabstrip) {
      tabstrip.addEventListener('wheel', (e) => {
        if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
        tabstrip.scrollLeft += e.deltaY;
        e.preventDefault();
      }, { passive: false });
    }
    $('btnExecute').addEventListener('click', executeCurrent);
    $('btnExecMode').addEventListener('click', () => {
      state.execMode = state.execMode === 'All' ? 'Selected' : (state.execMode === 'Selected' ? 'Current' : 'All');
      updateExecuteLabel();
    });
    $('btnClear').addEventListener('click', () => {
      const tab = currentTab();
      if (!tab) return;
      tab.content = '';
      loadActiveIntoEditor();
      persistSoon();
    });
    $('btnOpen').addEventListener('click', () => post({ type: 'file:open' }));
    $('btnSave').addEventListener('click', () => {
      const tab = currentTab();
      if (!tab) return;
      post({ type: 'file:save', name: tab.name.endsWith('.lua') ? tab.name : tab.name + '.lua', content: tab.content || '' });
    });
    $('btnCopy').addEventListener('click', () => {
      const tab = currentTab();
      if (!tab) return;
      copyText(tab.content || '', null);
      toast('Editor', 'Copied script to clipboard');
    });
    $('btnPasteRun').addEventListener('click', () => {
      readClipboard((text) => {
        if (text) executeCode(text);
        else toast('Editor', 'Clipboard is empty');
      });
    });
  }

  function initMonacoEditor() {
    if (!window.OrionMonaco) {
      $('editorFallback').classList.remove('hidden');
      return;
    }
    window.OrionMonaco.mount($('monaco'), {
      value: currentTab() ? currentTab().content : '',
      onChange: (value) => {
        const tab = currentTab();
        if (!tab) return;
        tab.content = value;
        persistSoon();
      },
      onCursor: (line, col) => {
        state.cursor = { line, col };
        if (state.view === 'editor')
          setStatusPos = 'Ln ' + line + ', Col ' + col + '  •  UTF-8';
      },
    }).then((ctrl) => {
      state.monaco = ctrl;
      state.monacoReady = true;
      ctrl.editor.addCommand(ctrl.monaco.KeyMod.CtrlCmd | ctrl.monaco.KeyCode.Enter, executeCurrent);
      loadActiveIntoEditor();
      setTimeout(() => ctrl.layout(), 30);
    }).catch((err) => {
      console.error('Monaco init failed', err);
      $('editorFallback').classList.remove('hidden');
    });
  }

  // -----------------------------------------------------------------------
  // Sidebar (Workspace / Scripts explorer)
  // -----------------------------------------------------------------------
  function renderSidebar() {
    const list = $('sidebarList');
    if (!list) return;
    const q = state.sidebarFilter.trim().toLowerCase();
    const match = (e) => !q || e.name.toLowerCase().includes(q);
    const work = state.workspaceFiles.filter(match);
    const scripts = state.scriptsFolder.filter(match);
    const activeName = currentTab() ? currentTab().name : '';
    let html = '';

    const sectionBox = (key, label, count, bodyHtml) => {
      const open = state.sidebarOpen[key] !== false;
      return '<div class="side-section' + (open ? '' : ' collapsed') + '" data-section="' + key + '">' +
        '<div class="side-header" data-section="' + key + '"><span class="chev"><i class="tri"></i></span><span>' + label + '</span><span class="count">' + count + '</span></div>' +
        '<div class="side-collapse"><div class="side-collapse-inner">' + bodyHtml + '</div></div></div>';
    };
    const entriesHtml = (key, entries, emptyText) => {
      if (!entries.length) return '<div class="side-empty">' + esc(emptyText) + '</div>';
      return '<div class="side-list" data-side-list="' + key + '"><span class="side-pill"></span>' +
        entries.map((entry) =>
          '<div class="side-row' + (entry.name === activeName ? ' active' : '') + '" data-side-entry="' + esc(entry.name) + '" data-side-kind="' + key + '" title="' + esc(entry.name) + '">' +
          LUA_LOGO_SVG + '<span class="name">' + esc(entry.name) + '</span></div>'
        ).join('') + '</div>';
    };

    // Open Roblox clients (host process list) - available before injection too.
    const clients = clientRows();
    let clientRowsHtml = '';
    for (const row of clients) {
      const inst = row.inst;
      const proc = row.proc;
      const username = (proc && proc.username) || (inst && inst.username) || '';
      const label = username || (proc && proc.displayName) || (proc && proc.title) || 'Roblox';
      const avatarUrl = (proc && proc.avatarUrl) || '';
      const initial = String(label || 'R').trim().charAt(0).toUpperCase() || 'R';
      const title = label + '  \u2022  PID ' + row.pid + '  \u2022  ' + (row.connected ? 'Connected - open Instances' : (row.injected ? 'Connecting - open Instances' : 'Open Instances'));
      clientRowsHtml += '<div class="side-row client-row" data-client-pid="' + row.pid + '" title="' + esc(title) + '">' +
        '<span class="client-avatar sm">' + (avatarUrl ? '<img src="' + esc(avatarUrl) + '" alt="" loading="lazy" onerror="this.remove()">' : '') +
        '<span class="client-avatar-fallback">' + esc(initial) + '</span></span>' +
        '<span class="name">' + esc(label) + ' <span class="client-pid">#' + row.pid + '</span></span>' +
        (row.connected ? '<span class="client-tag ok">LIVE</span>' : (row.injected ? '<span class="client-tag">SYNC</span>' : '')) +
        '</div>';
    }
    html += sectionBox('clients', 'Clients', clients.length, clients.length ? clientRowsHtml : '<div class="side-empty">No clients found</div>');
    html += '<div class="side-gap"></div>';
    html += sectionBox('workspace', 'Workspace', work.length, entriesHtml('workspace', work, q ? 'No matches' : 'No saved scripts'));
    html += '<div class="side-gap"></div>';
    html += sectionBox('scripts', 'Scripts', scripts.length, entriesHtml('scripts', scripts, q ? 'No matches' : 'No scripts found'));
    list.innerHTML = html;
    positionSidePills();
  }

  function positionSidePills() {
    for (const list of document.querySelectorAll('#sidebarList .side-list')) {
      const key = list.dataset.sideList;
      const pill = list.querySelector('.side-pill');
      const active = list.querySelector('.side-row.active');
      if (!pill) continue;
      const prev = state.sidePillState && state.sidePillState[key];
      if (prev && prev.visible) {
        pill.style.transition = 'none';
        pill.style.opacity = String(prev.opacity);
        pill.style.top = prev.top + 'px';
        pill.style.height = prev.height + 'px';
        void pill.offsetWidth;
        pill.style.transition = '';
      }
      if (active) {
        const top = active.offsetTop;
        const height = active.offsetHeight;
        pill.style.opacity = '1';
        pill.style.top = top + 'px';
        pill.style.height = height + 'px';
        if (!state.sidePillState) state.sidePillState = {};
        state.sidePillState[key] = { top, height, opacity: 1, visible: true };
      } else {
        pill.style.opacity = '0';
        if (!state.sidePillState) state.sidePillState = {};
        state.sidePillState[key] = Object.assign({}, state.sidePillState[key] || { top: 0, height: 31 }, { opacity: 0, visible: false });
      }
    }
  }

  function initSidebar() {
    $('sidebarSearch').addEventListener('input', (e) => {
      state.sidebarFilter = e.target.value;
      renderSidebar();
    });
    $('sidebarList').addEventListener('click', (e) => {
      const header = e.target.closest('.side-header');
      if (header) {
        const key = header.dataset.section;
        state.sidebarOpen[key] = !state.sidebarOpen[key];
        if (key === 'clients' && host) post({ type: 'procs', id: 0 });
        const sectionEl = header.closest('.side-section');
        if (sectionEl) {
          sectionEl.classList.toggle('collapsed', !state.sidebarOpen[key]);
          return;
        }
        renderSidebar();
        return;
      }
      const clientRow = e.target.closest('.client-row');
      if (clientRow) {
        navigate('instances');
        return;
      }
      const row = e.target.closest('.side-row');
      if (!row) return;
      const name = row.dataset.sideEntry;
      const kind = row.dataset.sideKind;
      const list = kind === 'workspace' ? state.workspaceFiles : state.scriptsFolder;
      const entry = list.find((x) => x.name === name);
      if (!entry) return;
      const existing = state.tabs.findIndex((t) => t.name === entry.name);
      if (existing >= 0) {
        switchTab(existing);
        navigate('editor');
        return;
      }
      if (typeof entry.content === 'string') {
        openTab(entry.name, entry.content);
        return;
      }
      rpc('fs:read', { kind, name }).then((res) => {
        if (res && res.ok) {
          openTab(entry.name, res.content || '');
        } else {
          toast(kind === 'workspace' ? 'Workspace' : 'Scripts', (res && res.error) || ('Could not open ' + name), 'error');
        }
      });
    });
  }

  // -----------------------------------------------------------------------
  // Output view
  // -----------------------------------------------------------------------
  function buildOutputView() {
    if (state.outputBuilt) return;
    state.outputBuilt = true;
    const root = $('view-output');
    root.innerHTML =
      '<div class="output-head">' +
        '<div class="output-row1">' +
          '<input id="logFilter" class="input" type="text" placeholder="Filter output..." spellcheck="false">' +
          '<div class="spacer"></div>' +
          '<button id="logClear" class="chip-btn">Clear</button>' +
          '<button id="logCopy" class="chip-btn">Copy</button>' +
          '<button id="logExport" class="chip-btn">Export</button>' +
        '</div>' +
        '<div class="output-row2">' +
          '<button id="logLevel" class="combo combo-level"><span id="logLevelText">All levels</span><span class="caret">▾</span></button>' +
          '<button id="logSource" class="combo combo-source"><span id="logSourceText">All sources</span><span class="caret">▾</span></button>' +
          '<div class="auto-wrap"><span>Auto scroll</span><button id="logAuto" class="toggle on"></button></div>' +
        '</div>' +
      '</div>' +
      '<div class="output-scroll" id="logScroll"></div>';

    $('logFilter').addEventListener('input', (e) => { state.logFilter = e.target.value; renderLogs(); });
    $('logAuto').addEventListener('click', () => {
      state.autoScroll = !state.autoScroll;
      $('logAuto').classList.toggle('on', state.autoScroll);
    });
    const levelLabels = ['All levels', 'Debug+', 'Info+', 'Warn+', 'Error+', 'Fatal'];
    $('logLevel').addEventListener('click', () => {
      openDropdown($('logLevel'), levelLabels, state.logLevel, (idx) => {
        state.logLevel = idx;
        $('logLevelText').textContent = levelLabels[idx];
        renderLogs();
      });
    });
    $('logSource').addEventListener('click', () => {
      const sources = ['All sources', ...Array.from(new Set(state.logs.map((l) => l.source))).sort()];
      const selected = state.logSource ? sources.indexOf(state.logSource) : 0;
      openDropdown($('logSource'), sources, selected, (idx) => {
        state.logSource = idx === 0 ? '' : sources[idx];
        $('logSourceText').textContent = state.logSource || 'All sources';
        renderLogs();
      });
    });
    $('logClear').addEventListener('click', () => {
      state.logs = [];
      integ.logsSig = '';
      if (integ.bridgeOnline) bridgeCall('logs.clear', {}, 8000).catch(() => {});
      renderLogs();
    });
    $('logCopy').addEventListener('click', () => {
      copyText(filteredLogText(), 'Output', 'Copied output to clipboard');
    });
    $('logExport').addEventListener('click', () => {
      const d = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      const name = 'orion_log_' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '_' + pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds()) + '.log';
      post({ type: 'file:save', name, content: filteredLogText() });
    });
  }

  const LOG_LEVEL_INDEX = { TRACE: 0, DEBUG: 1, INFO: 2, WARN: 3, ERROR: 4, FATAL: 5 };
  const LOG_THRESHOLDS = [0, 1, 2, 3, 4, 5];

  function visibleLogs() {
    const q = state.logFilter.trim().toLowerCase();
    const minLevel = LOG_THRESHOLDS[state.logLevel] || 0;
    return state.logs.filter((l) => {
      const lv = LOG_LEVEL_INDEX[l.level] != null ? LOG_LEVEL_INDEX[l.level] : 2;
      if (state.logLevel > 0 && lv < minLevel) return false;
      if (state.logSource && l.source !== state.logSource) return false;
      const text = '[' + l.time + '] [' + l.level + '] [' + l.source + '] ' + l.text;
      if (q && !text.toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function filteredLogText() {
    return visibleLogs().map((l) => '[' + l.time + '] [' + l.level + '] [' + l.source + '] ' + l.text).join('\n');
  }

  function renderLogs() {
    if (!state.outputBuilt) return;
    const scroll = $('logScroll');
    if (!scroll) return;
    const lines = visibleLogs();
    const atBottom = scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 40;
    const prevTop = scroll.scrollTop;
    if (!lines.length) {
      scroll.innerHTML = '<div class="log-line trace">No output.</div>';
      return;
    }
    scroll.innerHTML = lines.map((l) =>
      '<div class="log-line ' + l.level.toLowerCase() + '">[' + esc(l.time) + '] [' + esc(l.level) + '] [' + esc(l.source) + '] ' + esc(l.text) + '</div>'
    ).join('');
    if (state.autoScroll && atBottom) scroll.scrollTop = scroll.scrollHeight;
    else scroll.scrollTop = prevTop;
  }

  // -----------------------------------------------------------------------
  // Dropdown helper
  // -----------------------------------------------------------------------
  function openDropdown(anchor, items, activeIndex, onSelect) {
    closeMenus();
    const menu = document.createElement('div');
    menu.className = 'dropdown';
    items.forEach((label, idx) => {
      const item = document.createElement('div');
      item.className = 'dropdown-item' + (idx === activeIndex ? ' active' : '');
      item.textContent = label;
      item.addEventListener('click', (e) => { e.stopPropagation(); closeMenus(); onSelect(idx); });
      menu.appendChild(item);
    });
    $('floatingLayer').appendChild(menu);
    const rect = anchor.getBoundingClientRect();
    const mw = menu.offsetWidth;
    let left = rect.left;
    if (left + mw > window.innerWidth - 8) left = Math.max(8, window.innerWidth - mw - 8);
    let top = rect.bottom + 4;
    if (top + menu.offsetHeight > window.innerHeight - 8) top = Math.max(8, rect.top - menu.offsetHeight - 4);
    menu.style.left = left + 'px';
    menu.style.top = top + 'px';
    state.openMenu = menu;
  }

  // -----------------------------------------------------------------------
  // Script Browser
  // -----------------------------------------------------------------------
  function buildScriptsView() {
    if (state.scriptsBuilt) return;
    state.scriptsBuilt = true;
    const root = $('view-scripts');
    root.innerHTML =
      '<div class="browser-head">' +
        '<input id="browserSearch" class="input" type="text" placeholder="Search ScriptBlox..." spellcheck="false">' +
        '<button id="browserRefresh" class="icon-tile-btn" title="Refresh">' + ICONS.refresh + '</button>' +
      '</div>' +
      '<div class="browser-filters" id="browserFilters">' +
        '<button class="filter-chip active" data-bfilter="0">All</button>' +
        '<button class="filter-chip" data-bfilter="1">Keyless</button>' +
        '<button class="filter-chip" data-bfilter="2">Verified</button>' +
        '<button class="filter-chip" data-bfilter="3">Key System</button>' +
      '</div>' +
      '<div class="browser-progress" id="browserProgress"></div>' +
      '<div class="browser-scroll" id="browserScroll"></div>';

    $('browserSearch').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        clearTimeout(state.browser.searchTimer);
        state.browser.query = e.target.value;
        browserSearch();
      }
    });
    $('browserSearch').addEventListener('input', (e) => {
      state.browser.query = e.target.value;
      clearTimeout(state.browser.searchTimer);
      state.browser.searchTimer = setTimeout(() => { browserSearch(); }, 450);
    });
    $('browserRefresh').addEventListener('click', () => {
      clearTimeout(state.browser.searchTimer);
      state.browser.query = $('browserSearch').value;
      browserSearch();
    });
    $('browserFilters').addEventListener('click', (e) => {
      const chip = e.target.closest('.filter-chip');
      if (!chip) return;
      state.browser.filter = Number(chip.dataset.bfilter);
      $('browserFilters').querySelectorAll('.filter-chip').forEach((c) => c.classList.toggle('active', c === chip));
      renderBrowser();
    });
    $('browserScroll').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-baction]');
      if (!btn) return;
      const action = btn.dataset.baction;
      if (action === 'loadmore') { browserLoadMore(); return; }
      if (action === 'clearfilter') {
        state.browser.filter = 0;
        $('browserFilters').querySelectorAll('.filter-chip').forEach((c, i) => c.classList.toggle('active', i === 0));
        renderBrowser();
        return;
      }
      if (action === 'retry') { browserSearch(); return; }
      const idx = Number(btn.dataset.bindex);
      const item = state.browser.items[idx];
      if (!item) return;
      if (action === 'save') {
        let fname = item.title.replace(/[\\/:*?"<>|]/g, '_');
        if (!fname.toLowerCase().endsWith('.lua')) fname += '.lua';
        const content = item.source || '';
        if (host) {
          rpc('fs:write', { kind: 'workspace', name: fname, content }).then((res) => {
            if (res && res.ok) {
              toast('Script browser', 'Saved ' + fname + ' to workspace');
              refreshFsList('workspace');
            } else {
              toast('Script browser', (res && res.error) || ('Could not save ' + fname), 'error');
            }
          });
        } else {
          const existing = state.workspaceFiles.find((f) => f.name === fname);
          if (existing) existing.content = content;
          else state.workspaceFiles.push({ name: fname, content });
          renderSidebar();
          persistSoon();
          toast('Script browser', 'Saved ' + fname + ' to workspace');
        }
      } else if (action === 'open') {
        let fname = item.title.replace(/[\\/:*?"<>|]/g, '_');
        if (!fname.toLowerCase().endsWith('.lua')) fname += '.lua';
        openTab(fname, item.source);
      } else if (action === 'run') {
        executeCode(item.source);
      }
    });
    $('browserScroll').addEventListener('scroll', () => {
      const el = $('browserScroll');
      if (!el) return;
      const b = state.browser;
      if (!b.items.length || b.loading || b.loadingMore || b.error) return;
      if (b.page >= b.totalPages) return;
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 220) browserLoadMore();
    }, { passive: true });
  }

  function normalizeBrowserItem(it) {
    if (!it || typeof it !== 'object') return null;
    return {
      title: String(it.title || 'Untitled'),
      game: String(it.game || ''),
      author: String(it.author || ''),
      slug: String(it.slug || ''),
      source: String(it.source || ''),
      image: String(it.image || it.image_url || ''),
      views: Number(it.views || 0),
      likes: Number(it.likes || 0),
      verified: !!it.verified,
      key: !!it.key,
      keyless: it.keyless !== undefined ? !!it.keyless : !it.key,
      patched: !!it.patched,
    };
  }

  function browserSearch() {
    const b = state.browser;
    clearTimeout(b.searchTimer);
    if (!host) {
      // Browser preview only; OrionUI.exe always talks to the live bridge.
      const reqId = ++b.requestId;
      b.loading = true; b.error = ''; b.items = []; b.loadedOnce = true; b.scrollReset = true;
      renderBrowser();
      setTimeout(() => {
        if (reqId !== b.requestId) return;
        b.items = D.scriptblox.map((x) => ({ ...x }));
        b.page = 1; b.totalPages = 1; b.loading = false;
        renderBrowser();
      }, 420);
      return;
    }
    // ScriptBlox is fetched by the native host (WinHTTP), so it works even
    // when the module is not injected into Roblox.
    const reqId = ++b.requestId;
    b.loading = true; b.error = ''; b.items = []; b.page = 1; b.totalPages = 1; b.loadedOnce = true; b.scrollReset = true;
    renderBrowser();
    rpc('browser:fetch', { query: (b.query || '').trim(), page: 1 }, 55000).then((res) => {
      if (reqId !== b.requestId) return;
      b.loading = false;
      if (!res || !res.ok) {
        b.error = (res && res.error) || 'ScriptBlox request failed';
        renderBrowser();
        return;
      }
      const result = res.result || {};
      const list = Array.isArray(result.items) ? result.items : [];
      b.items = list.map(normalizeBrowserItem).filter(Boolean);
      b.page = Number(result.page || 1);
      b.totalPages = Math.max(1, Number(result.totalPages || 1));
      renderBrowser();
    });
  }

  function browserCardHtml(item, idx, pos) {
    let badges = '';
    if (item.verified) badges += '<span class="bs-badge verified">VERIFIED</span>';
    if (item.keyless) badges += '<span class="bs-badge keyless">KEYLESS</span>';
    if (item.key) badges += '<span class="bs-badge key">KEY</span>';
    if (item.patched) badges += '<span class="bs-badge patched">PATCHED</span>';
    const meta = [item.game, item.author ? '@' + item.author : ''].filter(Boolean).join('  \u2022  ');
    const initial = (item.title || '?').trim().charAt(0).toUpperCase() || '?';
    const img = item.image
      ? '<img class="bs-thumb-img" src="' + esc(item.image) + '" loading="lazy" alt="" onload="this.classList.add(\'loaded\')" onerror="this.remove()">'
      : '';
    return '<div class="bs-card" style="--i:' + pos + '">' +
      '<div class="bs-thumb"><span class="mark">' + esc(initial) + '</span>' + img + '<div class="bs-badges">' + badges + '</div></div>' +
      '<div class="bs-title" title="' + esc(item.title) + '">' + esc(item.title) + '</div>' +
      '<div class="bs-meta">' + esc(meta) + '</div>' +
      '<div class="bs-footer"><span class="bs-views">' + formatCount(item.views) + ' views</span>' +
        '<button class="browser-btn" data-baction="save" data-bindex="' + idx + '">Save</button>' +
        '<button class="browser-btn" data-baction="open" data-bindex="' + idx + '">Open</button>' +
        '<button class="browser-btn primary" data-baction="run" data-bindex="' + idx + '">Run</button>' +
      '</div>' +
    '</div>';
  }

  function browserFooterHtml(b) {
    if (b.page < b.totalPages) {
      return '<div class="browser-loadmore-row"><button class="browser-btn" data-baction="loadmore"' + (b.loadingMore ? ' disabled' : '') + '>' +
        (b.loadingMore ? '<span class="spinner" style="width:12px;height:12px"></span> Loading more...' : 'Load more') + '</button></div>';
    }
    return '<div class="browser-end">You\'ve reached the end  \u2022  ' + b.items.length + ' scripts loaded</div>';
  }

  function updateBrowserFooter() {
    const scroll = $('browserScroll');
    if (!scroll) return;
    const b = state.browser;
    const oldFooter = scroll.querySelector('.browser-loadmore-row, .browser-end');
    if (oldFooter) oldFooter.outerHTML = browserFooterHtml(b);
    const q = (b.query || '').trim().toLowerCase();
    const items = b.items.filter((it) => !q || it.title.toLowerCase().includes(q) || (it.game || '').toLowerCase().includes(q) || (it.author || '').toLowerCase().includes(q));
    const visible = items.filter((it) => browserPasses(it, b.filter));
    const status = scroll.querySelector('.browser-status');
    if (status) {
      status.innerHTML = '<span class="dot green"></span><span>' + visible.length + ' scripts  \u2022  ScriptBlox' +
        (b.totalPages > 1 ? '  \u2022  page ' + b.page + '/' + b.totalPages : '') + (b.loadingMore ? '  \u2022  loading more...' : '') + '</span>';
    }
  }

  function browserLoadMore() {
    const b = state.browser;
    if (b.loading || b.loadingMore) return;
    if (!host) return;
    if (b.page >= b.totalPages) return;
    const reqId = b.requestId;
    b.loadingMore = true;
    // Only update the progress/footer; existing cards stay untouched.
    const prog = $('browserProgress');
    if (prog) prog.classList.add('active');
    const refreshBtn = $('browserRefresh');
    if (refreshBtn) {
      const ic = refreshBtn.querySelector('.si');
      if (ic) ic.classList.add('spin');
    }
    updateBrowserFooter();
    rpc('browser:fetch', { query: (b.query || '').trim(), page: b.page + 1 }, 55000).then((res) => {
      if (reqId !== b.requestId) return;
      b.loadingMore = false;
      const progEl = $('browserProgress');
      if (progEl) progEl.classList.remove('active');
      const refBtn = $('browserRefresh');
      if (refBtn) {
        const ic = refBtn.querySelector('.si');
        if (ic) ic.classList.remove('spin');
      }
      if (!res || !res.ok) {
        toast('Scripts', (res && res.error) || 'Could not load more scripts', 'error');
        updateBrowserFooter();
        return;
      }
      const result = res.result || {};
      const list = Array.isArray(result.items) ? result.items : [];
      const seen = new Set(b.items.map((x) => x.slug || x.title));
      const fresh = [];
      for (const raw of list) {
        const item = normalizeBrowserItem(raw);
        if (!item) continue;
        const key = item.slug || item.title;
        if (seen.has(key)) continue;
        seen.add(key);
        fresh.push({ item, idx: b.items.length });
        b.items.push(item);
      }
      b.page = Number(result.page || (b.page + 1));
      b.totalPages = Math.max(1, Number(result.totalPages || b.totalPages));
      const scroll = $('browserScroll');
      const grid = scroll && scroll.querySelector('.browser-grid');
      if (!scroll || !grid) { renderBrowser(); return; }
      const visibleFresh = fresh.filter(({ item }) => browserPasses(item, b.filter));
      if (visibleFresh.length) {
        const cardsHtml = visibleFresh.map(({ item, idx }, pos) => browserCardHtml(item, idx, pos)).join('');
        grid.insertAdjacentHTML('beforeend', cardsHtml);
      }
      updateBrowserFooter();
    });
  }

  function browserPasses(item, filter) {
    if (filter === 1) return item.keyless;
    if (filter === 2) return item.verified;
    if (filter === 3) return item.key;
    return true;
  }

  function renderBrowser() {
    if (!state.scriptsBuilt) return;
    const scroll = $('browserScroll');
    if (!scroll) return;
    const b = state.browser;
    const busy = b.loading || b.loadingMore;
    const prevTop = b.scrollReset ? 0 : scroll.scrollTop;
    const prog = $('browserProgress');
    if (prog) prog.classList.toggle('active', busy);
    const refreshBtn = $('browserRefresh');
    if (refreshBtn) {
      const ic = refreshBtn.querySelector('.si');
      if (ic) ic.classList.toggle('spin', busy);
    }
    const q = (b.query || '').trim().toLowerCase();
    const items = b.items.filter((it) => !q || it.title.toLowerCase().includes(q) || (it.game || '').toLowerCase().includes(q) || (it.author || '').toLowerCase().includes(q));
    const visible = items.map((item, idx) => ({ item, idx })).filter((x) => browserPasses(x.item, b.filter));

    if (b.loading) {
      let sk = '';
      for (let i = 0; i < 8; i++) {
        sk += '<div class="bs-skel"><div class="skel-block skel-thumb"></div><div class="skel-block skel-line"></div>' +
          '<div class="skel-block skel-line short"></div><div class="skel-footer"><div class="skel-block skel-btn"></div>' +
          '<div class="skel-block skel-btn"></div><div class="skel-block skel-btn"></div></div></div>';
      }
      scroll.innerHTML = '<div class="browser-loading-state"><span class="spinner"></span><span>Searching ScriptBlox' +
        (b.query ? ' for "' + esc(b.query) + '"' : '') + '...</span></div><div class="browser-skeleton">' + sk + '</div>';
      scroll.scrollTop = 0;
      b.scrollReset = false;
      return;
    }
    if (b.error) {
      scroll.innerHTML = '<div class="browser-error-box">' + si('globe') + '<div class="browser-error">' + esc(b.error) + '</div>' +
        '<button class="browser-btn" data-baction="retry">Try again</button></div>';
      scroll.scrollTop = 0;
      b.scrollReset = false;
      return;
    }
    if (b.items.length === 0) {
      scroll.innerHTML = '<div class="browser-empty-box">' + si('search') + '<div>No scripts found' + (b.query ? ' for "' + esc(b.query) + '"' : '') + '.</div>' +
        '<button class="browser-btn" data-baction="retry">Refresh</button></div>';
      scroll.scrollTop = 0;
      b.scrollReset = false;
      return;
    }
    if (visible.length === 0) {
      scroll.innerHTML = '<div class="browser-empty-box">' + si('search') + '<div>No scripts match this filter.</div>' +
        '<div style="display:flex;gap:6px"><button class="browser-btn" data-baction="clearfilter">Clear filter</button>' +
        (b.page < b.totalPages ? '<button class="browser-btn" data-baction="loadmore">' + (b.loadingMore ? 'Loading...' : 'Load more') + '</button>' : '') +
        '</div></div>';
      scroll.scrollTop = 0;
      b.scrollReset = false;
      return;
    }
    let html = '<div class="browser-status"><span class="dot green"></span><span>' + visible.length + ' scripts  \u2022  ScriptBlox' +
      (b.totalPages > 1 ? '  \u2022  page ' + b.page + '/' + b.totalPages : '') + (b.loadingMore ? '  \u2022  loading more...' : '') + '</span></div>';
    html += '<div class="browser-grid">';
    let cardPos = 0;
    for (const { item, idx } of visible) {
      html += browserCardHtml(item, idx, cardPos);
      cardPos++;
    }
    html += '</div>';
    html += browserFooterHtml(b);
    scroll.innerHTML = html;
    scroll.scrollTop = prevTop;
    b.scrollReset = false;
  }

  // -----------------------------------------------------------------------
  // Settings
  // -----------------------------------------------------------------------
  const SETTINGS_TABS = [
    { id: 'interface', title: 'Interface', subtitle: 'Overlay, keybind and diagnostic options', icon: 'settings' },
    { id: 'appearance', title: 'Appearance', subtitle: 'Theme colours and ASCII backdrop', icon: 'mark' },
    { id: 'performance', title: 'Performance', subtitle: 'FPS cap, AFK rendering and server tools', icon: 'pulse' },
    { id: 'saveinstance', title: 'SaveInstance', subtitle: 'Save place defaults, filters and performance', icon: 'save' },
    { id: 'autoexec', title: 'Auto-Exec', subtitle: 'Global and per-place auto-exec scripts', icon: 'play' },
    { id: 'libraries', title: 'Libraries', subtitle: 'Runtime library toggles', icon: 'code' },
    { id: 'emulator', title: 'Emulator', subtitle: 'Emulator flags, console and HWID profile', icon: 'plug' },
    { id: 'updates', title: 'Updates', subtitle: 'Module updates and unloading', icon: 'refresh' },
    { id: 'blocklist', title: 'Blocklist', subtitle: 'Choose which APIs and services are blocked for scripts', icon: 'stop' },
    { id: 'about', title: 'About', subtitle: 'Version, target build and credits', icon: 'globe' },
  ];

  const SETTINGS_ICONS = {
    settings: si('settings'),
    mark: si('mark'),
    pulse: si('pulse'),
    save: si('save'),
    play: si('play'),
    code: si('code'),
    plug: si('plug'),
    refresh: si('refresh'),
    stop: si('stop'),
    globe: si('globe'),
  };

  function toggleRow(setting, title, desc, extraClass) {
    const on = !!state.settings[setting];
    return '<div class="row"><div class="row-info"><div class="row-title">' + esc(title) + '</div><div class="row-desc">' + esc(desc) + '</div></div>' +
      '<div class="row-actions"><button class="toggle' + (on ? ' on' : '') + (extraClass ? ' ' + extraClass : '') + '" data-setting="' + setting + '"></button></div></div>';
  }

  function siToggleRow(key, title, desc) {
    const on = key === 'outputFormat' ? state.saveInstance.outputFormat === 'rbxmx' : !!state.saveInstance[key];
    return '<div class="row"><div class="row-info"><div class="row-title">' + esc(title) + '</div><div class="row-desc">' + esc(desc) + '</div></div>' +
      '<div class="row-actions"><button class="toggle' + (on ? ' on' : '') + '" data-sitoggle="' + key + '"></button></div></div>';
  }

  function siInputRow(key, title, desc, placeholder) {
    const v = state.saveInstance[key];
    return '<div class="row"><div class="row-info"><div class="row-title">' + esc(title) + '</div><div class="row-desc">' + esc(desc) + '</div></div>' +
      '<div class="row-actions"><input class="input" style="width:190px;height:30px" data-siinput="' + key + '" value="' + esc(v == null ? '' : v) + '" placeholder="' + esc(placeholder || '') + '" spellcheck="false"></div></div>';
  }

  function siTextareaRow(key, title, desc) {
    const v = state.saveInstance[key];
    return '<div class="row"><div class="row-info" style="flex:0 0 42%"><div class="row-title">' + esc(title) + '</div><div class="row-desc">' + esc(desc) + '</div></div>' +
      '<div class="row-actions" style="flex:1 1 auto"><textarea class="input" rows="2" style="width:100%;height:52px" data-siinput="' + key + '" spellcheck="false">' + esc(v == null ? '' : v) + '</textarea></div></div>';
  }

  function siSliderRow(key, title, desc, min, max, unit) {
    const v = Number(state.saveInstance[key]);
    return '<div class="row"><div class="row-info"><div class="row-title">' + esc(title) + '</div><div class="row-desc">' + esc(desc) + '</div></div>' +
      '<div class="row-actions"><input type="range" class="slider" data-sirange="' + key + '" min="' + min + '" max="' + max + '" value="' + v + '">' +
      '<span class="slider-value" data-sival="' + key + '">' + v + (unit ? ' ' + unit : '') + '</span></div></div>';
  }

  function infoRow(title, desc, actionHtml) {
    return '<div class="row"><div class="row-info"><div class="row-title">' + esc(title) + '</div><div class="row-desc">' + esc(desc) + '</div></div>' +
      '<div class="row-actions">' + (actionHtml || '') + '</div></div>';
  }

  function renderSettings() {
    const root = $('view-settings');
    const tabsHtml = '<div class="settings-nav"><div class="settings-nav-label">SETTINGS</div>' +
      SETTINGS_TABS.map((t, i) => '<button class="settings-tab' + (i === state.settingsSection ? ' active' : '') + '" data-stab="' + i + '">' + (SETTINGS_ICONS[t.icon] || '') + '<span>' + esc(t.title) + '</span></button>').join('') +
      '</div>';
    root.innerHTML = '<div class="settings-layout">' + tabsHtml + '<div class="settings-content-wrap"><div class="settings-content" id="settingsContent"></div></div></div>';
    renderSettingsContent();
  }

  function renderSettingsContent() {
    const content = $('settingsContent');
    if (!content) return;
    const sec = state.settingsSection;
    const tab = SETTINGS_TABS[sec] || SETTINGS_TABS[0];
    let html = '<h1 class="settings-title">' + esc(tab.title) + '</h1><p class="settings-subtitle">' + esc(tab.subtitle) + '</p>';

    if (tab.id === 'interface') {
      const mcpUp = state.settings.mcp;
      const mcpInfo = integ.mcp || {};
      const mcpUrl = (mcpInfo.running && mcpInfo.url) ? mcpInfo.url : 'http://127.0.0.1:38210/mcp';
      const mcpDesc = mcpUp ? 'Listening on ' + mcpUrl : 'Local MCP endpoint so AI tools can use this client';
      const keyLabel = state.listeningKey ? 'Press key...' : state.toggleKey;
      html += '<div class="section-label">INTERFACE</div><div class="settings-card">' +
        toggleRow('antiAfk', 'Anti-AFK', 'Prevent idle disconnect while in game') +
        toggleRow('autoExec', 'Auto-exec scripts', 'Run global & per-game autoexec scripts when joining') +
        toggleRow('internalUI', 'Internal UI', 'Show the overlay (' + state.toggleKey + ' / End)') +
        toggleRow('fpsOverlay', 'FPS counter', 'Show a small FPS readout in the top-right corner') +
        infoRow('Toggle keybind', state.listeningKey ? 'Press any key to bind (Esc to cancel)' : 'Primary key to show/hide Orion overlay',
          '<button class="browser-btn' + (state.listeningKey ? ' primary' : '') + '" data-action="toggle-key">' + esc(keyLabel) + '</button>') +
        toggleRow('mcp', 'MCP server', mcpDesc) +
        infoRow('MCP connection', mcpUp ? "Copy the 'claude mcp add' command (contains your access token)" : 'Turn on the MCP server first',
          '<button class="browser-btn" data-action="mcp-copy"' + (mcpUp ? '' : ' disabled') + '>Copy command</button>') +
        toggleRow('logs', 'Diagnostic logs', 'Write diagnostic logs to disk') +
        '</div>';
    } else if (tab.id === 'appearance') {
      const themes = window.OrionThemes ? window.OrionThemes.list() : [];
      const currentName = window.OrionThemes ? window.OrionThemes.currentName() : 'Dark';
      const effect = state.settings.asciiEffect || 'Swell';
      html += '<div class="section-label">THEME COLOURS</div><div class="theme-grid">' +
        themes.map((t) =>
          '<button class="theme-card' + (t.name === currentName ? ' active' : '') + '" data-theme="' + esc(t.name) + '" title="' + esc(t.name) + '">' +
            '<span class="theme-swatch" style="background:#' + t.bg + '">' +
              '<span class="theme-swatch-bar" style="background:#' + t.raised + '"></span>' +
              '<span class="theme-swatch-line" style="background:#' + t.text + '"></span>' +
              '<span class="theme-swatch-line dim" style="background:#' + t.muted + '"></span>' +
              '<span class="theme-swatch-accent" style="background:#' + t.accent + '"></span>' +
            '</span>' +
            '<span class="theme-meta"><span class="theme-name">' + esc(t.name) + '</span>' +
            '<span class="theme-kind">' + (t.light ? 'Light' : 'Dark') + '</span></span>' +
          '</button>').join('') +
        '</div>' +
        '<div class="section-label">ASCII BACKDROP</div><div class="settings-card">' +
        infoRow('ASCII field', 'Halftone dot grid drawn behind the panels, tinted by the active theme',
          '<button class="browser-btn" data-action="ascii-effect">' + esc(effect) + ' ▾</button>') +
        toggleRow('blurBg', 'Blur background', 'Soften the ASCII backdrop, like SUQUI') +
        (state.settings.blurBg === false ? '' :
          '<div class="row"><div class="row-info"><div class="row-title">Blur radius</div><div class="row-desc">Strength of the background blur (SUQUI uses 8)</div></div>' +
          '<div class="row-actions"><input type="range" class="slider" data-blurrange min="0" max="12" value="' + Number(state.settings.blurRadius == null ? 4 : state.settings.blurRadius) + '">' +
          '<span class="slider-value" data-blurval>' + Number(state.settings.blurRadius == null ? 4 : state.settings.blurRadius) + ' px</span></div></div>') +
        '</div>';
    } else if (tab.id === 'performance') {
      const fpsDesc = state.fpsCap === 0 ? 'Current target: Uncapped' : 'Current target: ' + state.fpsCap + ' FPS';
      const presets = [0, 30, 60, 120, 240];
      const labels = ['Max', '30', '60', '120', '240'];
      const presetHtml = presets.map((p, i) => '<button class="chip-btn' + (state.fpsCap === p ? ' primary' : '') + '" data-action="fps-preset" data-preset="' + p + '">' + labels[i] + '</button>').join('');
      const selfInfo = integ.self || state.selfInfo || {};
      const selfPlace = selfInfo.placeId ? String(selfInfo.placeId) : '';
      const selfJob = selfInfo.jobId ? String(selfInfo.jobId) : '';
      const srvDesc = (selfPlace && selfJob)
        ? ('Place ' + selfPlace + '  •  Job ' + selfJob.slice(0, 12) + '... — Rejoin, hop to another server, or copy JobId')
        : 'Rejoin, hop to another server, or copy JobId';
      html += '<div class="section-label">PERFORMANCE & SERVER TOOLS</div><div class="settings-card">' +
        toggleRow('disable3d', 'Disable 3D rendering (AFK mode)', 'Drops GPU/CPU usage when farming or running multi-instance') +
        '<div class="row"><div class="row-info"><div class="row-title">FPS cap</div><div class="row-desc">' + fpsDesc + '</div></div>' +
        '<div class="row-actions"><div class="preset-row" style="padding:0">' + presetHtml +
        '<input class="input mini-input" type="number" min="0" max="9999" id="fpsCustomInput" placeholder="Custom" value="' + (state.fpsCap || '') + '">' +
        '<button class="browser-btn" data-action="fps-apply">Apply</button></div></div></div>' +
        '</div><div class="section-label">&nbsp;</div><div class="settings-card">' +
        infoRow('Server tools', srvDesc,
          '<button class="browser-btn" data-action="copy-job">Copy JobId</button>' +
          '<button class="browser-btn" data-action="server-hop">Server Hop</button>' +
          '<button class="browser-btn primary" data-action="rejoin">Rejoin</button>') +
        '</div>';
    } else if (tab.id === 'saveinstance') {
      const si = state.saveInstance;
      const isPreset = (s, st, mx) => si.chunkStartMs === s && si.chunkStepMs === st && si.chunkMaxMs === mx;
      const presets = [['Balanced', 5, 1, 22], ['Fast', 10, 2, 56], ['Turbo', 16, 4, 96], ['Max', 24, 6, 160]];
      html += '<div class="section-label">SAVEINSTANCE</div><div class="settings-card">' +
        '<div class="card-head-row"><div><div class="card-title">Quick profiles</div><div class="card-desc">Frame-budget presets; changes apply on the next saveinstance() call.</div></div>' +
        '<button class="browser-btn" data-action="si-reset">Reset defaults</button></div>' +
        '<div class="preset-row">' + presets.map((p) => '<button class="chip-btn' + (isPreset(p[1], p[2], p[3]) ? ' primary' : '') + '" data-action="si-preset" data-start="' + p[1] + '" data-step="' + p[2] + '" data-max="' + p[3] + '">' + p[0] + '</button>').join('') + '</div>' +
        '</div>' +
        '<div class="section-label">OUTPUT & NAMING</div><div class="settings-card">' +
        siToggleRow('useGameName', 'Use game name', 'Resolve experience name from Roblox APIs for default file names') +
        siToggleRow('addTimestamp', 'Add timestamp', 'Append _YYYY-MM-DD_HH-MM-SS to generated file names') +
        siToggleRow('uniqueFileNames', 'Unique file names', 'Append _2, _3 instead of overwriting existing saves') +
        siToggleRow('copyToClipboard', 'Copy to clipboard', 'Copy serialized place XML to clipboard instead of writing a file') +
        siToggleRow('openFolderAfterSave', 'Open folder after save', 'Open the output folder in Explorer when saving finishes') +
        siToggleRow('outputFormat', 'Model format (.rbxmx)', 'Off: place (.rbxl). On: model (.rbxmx). Output extension follows this.') +
        siToggleRow('resume', 'Resume checkpoint', 'Persist progress next to the target and resume after cancel or crash') +
        siInputRow('customFileName', 'Custom file name', 'Optional name override (without .rbxl/.rbxmx)', 'game name') +
        siInputRow('outputSubfolder', 'Output subfolder', 'Relative folder inside workspace (empty = workspace root)', 'workspace root') +
        '</div>' +
        '<div class="section-label">CONTENT</div><div class="settings-card">' +
        siToggleRow('skipSaveInstance', 'Skip save (fake file)', "Don't serialize the game; only write a tiny placeholder file (for tests)") +
        siToggleRow('decompileScripts', 'Decompile scripts', 'Decompile script bytecode during save (slower)') +
        siSliderRow('decompileLimit', 'Decompile limit', 'Maximum scripts decompiled per save', 0, 256, 'scripts') +
        siInputRow('decompilerFlags', 'Decompiler flags', 'Optional Tovek flag list used when decompiling', 'optional flags') +
        siToggleRow('savePlayers', 'Save Players service', 'Include the Players service and its children') +
        siToggleRow('savePlayerCharacters', 'Save player characters', 'Include character models currently parented to Workspace') +
        siToggleRow('saveNilInstances', 'Save nil instances', 'Include instances from getnilinstances()') +
        siToggleRow('ignoreArchivable', 'Skip non-Archivable', 'Omit instances with Archivable = false') +
        siToggleRow('noscripts', 'Omit scripts', 'Skip all script instances entirely') +
        '</div>' +
        '<div class="section-label">NOISE FILTERS</div><div class="settings-card">' +
        siToggleRow('skipDerivedProps', 'Skip derived & internal', 'Absolute*, __* and _xml* computed property descriptors') +
        siToggleRow('skipPartNoise', 'Skip part noise', 'Mass/inertia, friction, surface inputs and duplicate BasePart fields') +
        siToggleRow('skipLegacyNoise', 'Skip legacy surface & joint', 'Legacy surfaces, joints, collision-group and old flags') +
        siToggleRow('skipUiNoise', 'Skip UI state noise', 'Derived layout/text state Studio recomputes') +
        siToggleRow('skipVisualExtras', 'Skip cosmetic extras', 'Transparency, ZIndex, LayoutOrder, border size and similar') +
        siTextareaRow('ignoreNames', 'Ignore instance names', 'Exact instance.Name matches, comma or newline separated') +
        siTextareaRow('ignoreClasses', 'Ignore classes', 'Exact ClassName matches (whole subtrees skipped)') +
        siTextareaRow('skipProperties', 'Extra skipped properties', 'Exact property names to omit, comma or newline separated') +
        '</div>' +
        '<div class="section-label">PERFORMANCE</div><div class="settings-card">' +
        siSliderRow('chunkMaxMs', 'Frame budget max', 'Maximum Lua time per frame while saving (ms)', 8, 200, 'ms') +
        siSliderRow('chunkStepMs', 'Budget ramp', 'Milliseconds added each chunk until the cap', 0, 20, 'ms') +
        siSliderRow('chunkStartMs', 'Initial budget', 'First chunk time budget (ms)', 4, 80, 'ms') +
        siSliderRow('instanceTimeoutMs', 'Slow-instance timeout', 'Skip an instance taking longer than this (ms)', 100, 10000, 'ms') +
        siToggleRow('showProgressWindow', 'Progress window', 'Show the floating ORION SAVE INSTANCE window with cancel button') +
        '</div>' +
        '<div class="card-desc" style="padding:2px 2px 10px">Settings persist in saveinstance.json next to tabs.json and apply to the next save.</div>';
    } else if (tab.id === 'autoexec') {
      html += '<div class="section-label">AUTO-EXEC MANAGER</div><div class="settings-card">' +
        '<div class="ae-head"><div><div class="card-title" style="color:var(--text-secondary);font-weight:500">Global &amp; per-PlaceId scripts</div></div>' +
        '<div class="row-actions"><button class="browser-btn" data-action="ae-save-game">+ Save (This Game)</button>' +
        '<button class="browser-btn primary" data-action="ae-save-global">+ Save (Global)</button></div></div>' +
        (state.autoexecScripts.length ? state.autoexecScripts.map((sc, i) =>
          '<div class="ae-row"><span class="ae-tag' + (sc.placeId ? ' game' : '') + '">' + (sc.placeId ? String(sc.placeId) : 'GLOBAL') + '</span>' +
          '<span class="ae-name' + (sc.enabled ? '' : ' off') + '">' + esc(sc.name) + '</span>' +
          '<button class="browser-btn' + (sc.enabled ? ' primary' : '') + '" data-action="ae-toggle" data-index="' + i + '">' + (sc.enabled ? 'Enabled' : 'Off') + '</button>' +
          '<button class="browser-btn" data-action="ae-open" data-index="' + i + '">Open</button></div>'
        ).join('') : '<div class="row"><div class="row-desc">No scripts in autoexec folder yet.</div></div>') +
        '</div>';
    } else if (tab.id === 'libraries') {
      html += '<div class="section-label">LIBRARIES</div><div class="settings-card">' +
        toggleRow('oth', 'OTH library', 'Applies next inject / teleport; hookfunction stays enabled') +
        toggleRow('raknet', 'RakNet library', 'Applies next inject / teleport; packet hooks stay off when disabled') +
        toggleRow('net', 'Net library', 'Volt-style packet API; applies next inject / teleport; off by default') +
        '</div>';
    } else if (tab.id === 'emulator') {
      const cfg = state.emulatorConfig;
      const install = host ? (integ.emulatorInstall || cfg || null) : null;
      const installed = host ? (install ? !!install.installed : null) : true;
      const blocked = host ? !!(install && install.blocked) : false;
      const moduleMissing = host ? !!(install && install.moduleAvailable === false) : false;
      const foundTarget = host ? (install ? !!install.foundTarget : null) : true;
      const emuAttached = host ? !!(integ.bridgeOnline && state.emulatorAttached) : true;
      const emuBuild = integ.emulatorBuild || 'attached';
      const flags = emulatorDisplayFlags();
      const canEdit = !host || !!foundTarget || installed === true;
      let badge = '<span class="emu-badge">Attached</span>';
      let desc = 'build: ' + emuBuild;
      if (emuAttached && integ.emulator && integ.emulator.seed) {
        desc += '  \u2022  seed 0x' + (Number(integ.emulator.seed) >>> 0).toString(16).toUpperCase();
      }
      if (!emuAttached) {
        if (moduleMissing) {
          badge = '<span class="emu-badge off">Module missing</span>';
          desc = emulatorModuleWarning();
        } else if (blocked) {
          badge = '<span class="emu-badge off">Blocked</span>';
          desc = (install && install.message) || 'Emulator is not installed';
        } else if (installed === false) {
          badge = '<span class="emu-badge off">Not installed</span>';
          desc = (install && install.message) || 'Emulator DLL is not installed in Roblox\\Versions';
        } else if (installed === true) {
          badge = '<span class="emu-badge idle">Installed</span>';
          desc = 'Bridge offline - launch Roblox through the installed emulator to attach';
        } else {
          badge = '<span class="emu-badge idle">Checking...</span>';
          desc = 'Looking for the emulator in Roblox\\Versions...';
        }
      }
      html += '<div class="section-label">EMULATOR</div>' +
        ((blocked || moduleMissing) ? '<div class="inst-warning emu-warning">' + si('stop') + '<div><div class="inst-warning-title">' +
          (moduleMissing ? 'Module.dll not installed in Roblox folder' : 'Emulator could not be installed') + '</div>' +
          '<div class="inst-warning-text">' + esc(moduleMissing ? emulatorModuleWarning() : ((install && install.message) || 'Close Roblox completely and restart OrionUI.')) + '</div></div></div>' : '') +
        '<div class="settings-card padded"><div class="card-head-row" style="padding:0 0 8px"><div><div class="card-title">Emulator</div>' +
        '<div class="card-desc">' + esc(desc) + '</div></div>' + badge + '</div>' +
        (flags.length
          ? flags.map((f, i) => '<div class="emu-flag' + (canEdit ? '' : ' disabled') + '"><div class="row-info"><div class="row-title">' + esc(f.name) + '</div>' +
              '<div class="row-desc">' + esc(f.note) + '  \u2022  ' + esc(f.effect) + '</div></div>' +
              '<div class="row-actions">' + (f.effect === 'next launch' ? '<span class="row-desc">next launch</span>' : '') +
              '<button class="toggle' + (f.on ? ' on' : '') + '" data-emutoggle="' + i + '"' + (canEdit ? '' : ' disabled') + '></button></div></div>').join('')
          : '<div class="row"><div class="row-desc">No emulator flags available.</div></div>') +
        '</div>';
      if (foundTarget !== false) {
        const consoleOpen = integ.emulator && typeof integ.emulator.console === 'number' ? integ.emulator.console : -2;
        html += '<div class="settings-card padded"><div class="card-head-row" style="padding:0"><div><div class="card-title" style="color:var(--text-secondary);font-weight:500">Console</div>' +
          '<div class="card-desc">' + (emuAttached ? (consoleOpen === 1 ? 'Debug console is open' : 'Open the live emulator debug console') : 'Available when the emulator is attached through the bridge') + '</div></div>' +
          '<div class="row-actions"><button class="chip-btn" data-action="emu-console-close"' + (emuAttached ? '' : ' disabled') + '>Close console</button>' +
          '<button class="chip-btn" data-action="emu-console-open"' + (emuAttached ? '' : ' disabled') + '>Open console</button></div></div></div>' +
          '<div class="settings-card padded"><div class="row-title" style="margin-bottom:10px">HWID profile</div>' +
          '<div style="display:flex;gap:8px"><input class="input" id="hwidProfileInput" style="flex:1" placeholder="auto, 0xHEX or profile name" value="' + esc(state.hwidProfile || 'auto') + '" spellcheck="false">' +
          '<button class="chip-btn primary" data-action="emu-apply">Apply</button></div>' +
          '<div class="row-desc" style="margin-top:8px">' + (emuAttached ? 'Applied live to the running emulator and saved for future launches' : 'Saved to emu.ini and used on the next emulator launch') + '</div></div>';
      }
      if (emuAttached && integ.emulator && integ.emulator.status) {
        html += '<div class="settings-card padded"><div class="card-head-row" style="padding:0 0 8px"><div><div class="card-title" style="color:var(--text-secondary);font-weight:500">Status</div>' +
          '<div class="card-desc">Live snapshot from the emulator control bridge</div></div>' +
          (integ.emulator.moduleStatus ? '<span class="emu-badge' + (String(integ.emulator.moduleStatus) === 'loaded' ? '' : ' off') + '">module ' + esc(String(integ.emulator.moduleStatus)) + '</span>' : '') + '</div>' +
          '<pre class="emu-status">' + esc(String(integ.emulator.status)) + '</pre></div>';
      }
    } else if (tab.id === 'updates') {
      loadRobloxVersionCatalog(false);
      const mu = integ.moduleUpdate || {};
      const checking = !!integ.moduleCheckBusy || state.updateStatus === 'Checking...';
      const installing = !!integ.moduleInstallBusy || state.updateStatus === 'Installing update...';
      const curV = mu.currentVersion ? 'v' + mu.currentVersion : (state.version ? 'v' + state.version : 'unknown');
      const latestV = mu.latestVersion ? 'v' + mu.latestVersion : '';
      const avail = !!mu.available;
      const statusText = state.updateStatus || mu.message || 'Up to date';
      const modBusy = installing || !!integ.moduleInstallBusy || !!(integ.moduleProgress && integ.moduleProgress.busy);
      html += '<div class="section-label">UPDATES</div>' +
        '<div class="settings-card padded">' +
          '<div class="card-head-row" style="padding:0 0 10px"><div><div class="card-title">Module updater</div>' +
          '<div class="card-desc">Checks GitHub releases and installs the latest Module.dll directly - no injection needed.</div></div>' +
          '<span class="emu-badge' + (avail ? ' off' : ' idle') + '">' + (installing ? 'Installing' : (checking ? 'Checking' : (avail ? 'Update available' : 'Up to date'))) + '</span></div>' +
          '<div class="about-row"><span class="k">Installed</span><span class="v">' + esc(curV) + '</span></div>' +
          '<div class="about-row"><span class="k">Latest release</span><span class="v">' + esc(latestV || '-') + '</span></div>' +
          '<div class="about-row"><span class="k">Status</span><span class="v">' + esc(statusText) + '</span></div>' +
          (modBusy ? '<div class="card-progress-row" data-progress-scope="module"><div class="card-progress-text" data-progress-text>' + esc((integ.moduleProgress && integ.moduleProgress.message) || 'Installing module...') + '</div>' + progressBarHtml((integ.moduleProgress && integ.moduleProgress.percent) || 0) + '</div>' : '') +
          '<div class="row-actions" style="margin-top:12px;gap:8px">' +
            '<button class="chip-btn" data-action="update-check"' + (checking || installing ? ' disabled' : '') + '>' + si('refresh', 'si-12') + ' Check now</button>' +
            (avail ? '<button class="chip-btn primary" data-action="update-install"' + (installing ? ' disabled' : '') + '>' + si('plug', 'si-12') + ' Install ' + esc(latestV) + '</button>' : '') +
          '</div>' +
        '</div>' +
        (() => {
          const eu = integ.emulatorUpdate || {};
          const emuChecking = !!integ.emulatorCheckBusy;
          const emuInstalling = !!integ.emulatorInstallBusy;
          const emuCur = eu.currentVersion ? String(eu.currentVersion) : '';
          const emuLatest = eu.latestVersion ? String(eu.latestVersion) : '';
          const emuAvail = !!eu.available;
          const emuMissing = !!eu.missing;
          const emuBusy = emuChecking || emuInstalling;
          const emuStatus = eu.message || eu.error || 'Not checked yet';
          const emuBadge = emuInstalling ? 'Installing' : (emuChecking ? 'Checking' : (emuMissing ? 'Not installed' : (emuAvail ? 'Update available' : (eu.ok ? 'Up to date' : 'Unknown'))));
          const emuProg = integ.emulatorProgress || {};
          const emuProgressBusy = emuInstalling || !!integ.emulatorInstallBusy || !!emuProg.busy;
          return '<div class="settings-card padded">' +
            '<div class="card-head-row" style="padding:0 0 10px"><div><div class="card-title">Emulator updater</div>' +
            '<div class="card-desc">Downloads the Orion emulator DLL from GitHub releases and deploys it into the selected Roblox version folder.</div></div>' +
            '<span class="emu-badge' + (emuAvail ? ' off' : ' idle') + '">' + esc(emuBadge) + '</span></div>' +
            '<div class="about-row"><span class="k">Installed</span><span class="v">' + esc(emuCur || 'unknown') + '</span></div>' +
            '<div class="about-row"><span class="k">Latest release</span><span class="v">' + esc(emuLatest || '-') + '</span></div>' +
            '<div class="about-row"><span class="k">Status</span><span class="v">' + esc(emuStatus) + '</span></div>' +
            (emuProgressBusy ? '<div class="card-progress-row" data-progress-scope="emulator"><div class="card-progress-text" data-progress-text>' + esc(emuProg.message || 'Installing emulator...') + '</div>' + progressBarHtml(emuProg.percent || 0) + '</div>' : '') +
            '<div class="row-actions" style="margin-top:12px;gap:8px">' +
              '<button class="chip-btn" data-action="emu-update-check"' + (emuBusy ? ' disabled' : '') + '>' + si('refresh', 'si-12') + ' Check now</button>' +
              (emuAvail ? '<button class="chip-btn primary" data-action="emu-update-install"' + (emuInstalling ? ' disabled' : '') + '>' + si('plug', 'si-12') + ' ' + (emuMissing ? 'Install' : 'Update') + (emuLatest ? ' ' + esc(emuLatest) : '') + '</button>' : '') +
            '</div>' +
          '</div>';
        })() +
        (() => {
          const ri = robloxInstallInfo();
          return '<div class="settings-card padded">' +
            '<div class="card-head-row" style="padding:0 0 10px"><div><div class="card-title">Roblox version installer</div>' +
            '<div class="card-desc">Downloads the selected Roblox Player build from the official CDN (latest from WEAO) straight into %LOCALAPPDATA%\\Roblox\\Versions. Existing workspace, scripts and emu.ini are kept.</div></div>' +
            '<span class="emu-badge' + (ri.installed && !ri.busy ? ' idle' : ' off') + '">' + (ri.busy ? 'Installing' : (ri.installed ? 'Installed' : 'Not installed')) + '</span></div>' +
            '<div class="about-row"><span class="k">Installed</span><span class="v">' + esc(ri.label) + '</span></div>' +
            '<div class="about-row rob-settings-row"><span class="k">Version</span><span class="v rob-settings-picker">' + robloxInstallBlockHtml() + '</span></div>' +
            (ri.busy ? '<div class="card-progress-row" data-progress-scope="roblox"><div class="card-progress-text" data-progress-text>' + esc(ri.status || 'Installing Roblox...') + '</div>' + progressBarHtml(ri.percent || 0) + '</div>' : '') +
            (!ri.busy && ri.status ? '<div class="rob-settings-status' + (ri.error ? ' error' : '') + '">' + esc(ri.status) + '</div>' : '') +
          '</div>';
        })() +
        '<div class="settings-card">' +
          toggleRow('autoUpdate', 'Auto-update', 'In-game module auto-apply; the host updater already checks and installs missing builds on startup') +
          infoRow('Unload module', 'Detach and exit process', '<button class="chip-btn" data-action="unload">Unload</button>') +
        '</div>';
    } else if (tab.id === 'blocklist') {
      const bl = state.blocklist;
      const totalBlocked = bl.blockedServices.size + bl.blockedFunctions.size;
      html += '<div class="section-label">BLOCKLIST</div><div class="settings-card flush">' +
        '<div style="padding:14px 16px 0"><div class="card-title">API blocklist</div>' +
        '<div class="card-desc">Toggle what executor scripts are blocked from using. Changes apply immediately and persist in blocklist.json.</div></div>' +
        '<div class="blk-search-row" style="padding:14px 16px"><input class="input" id="blocklistSearch" placeholder="Search functions and services..." value="' + esc(bl.search) + '" spellcheck="false">' +
        '<span class="row-desc" style="white-space:nowrap">' + totalBlocked + ' blocked</span></div>' +
        '<div id="blkGroups"></div>' +
        '</div>' +
        '<div class="settings-card padded"><div class="card-title">Blocklist config</div>' +
        '<div class="card-desc">' + bl.services.length + ' services  •  ' + bl.functions.length + ' functions  •  schema ' + (bl.schema || 4) + '  •  blocklist.json</div></div>';
      // groups are rendered right after DOM insertion so search input keeps focus
      setTimeout(renderBlocklistGroups, 0);
    } else if (tab.id === 'about') {
      const ver = state.version || '1.6.1';
      html += '<div class="section-label">ABOUT</div><div class="settings-card padded">' +
        '<div class="about-hero"><div class="about-mark" style="background:transparent;padding:0"><img class="about-mark-img" src="vendor/icons/orion_logo.png" alt="Orion"></div><div><div class="about-title">Orion v' + esc(ver) + '</div>' +
        '<div class="about-sub">Built for the Roblox client</div></div></div>' +
        '<div class="about-row"><span class="k">Version</span><span class="v">v' + esc(ver) + '</span></div>' +
        '<div class="about-row"><span class="k">Target Roblox build</span><span class="v">version-c1f9d027352b4852</span></div>' +
        '<div class="about-row"><span class="k">Editor</span><span class="v">Monaco (local bundle)</span></div>' +
        '<div class="about-row"><span class="k">Icon set</span><span class="v">Solar bold-duotone</span></div>' +
        '<div class="about-foot">Built for the Roblox client by the Orion project.</div></div>';
    }
    content.innerHTML = html;
  }

  function renderBlocklistGroups() {
    const root = $('blkGroups');
    if (!root) return;
    const bl = state.blocklist;
    const q = (bl.search || '').trim().toLowerCase();
    const group = (title, items, blockedSet, isService) => {
      const list = items.filter((n) => !q || n.toLowerCase().includes(q));
      const active = items.filter((n) => blockedSet.has(n)).length;
      const heading = title + '  (' + (q ? list.length + ' shown, ' : '') + active + '/' + items.length + ' blocked)';
      if (!list.length) return '<div class="blk-group-head"><div class="blk-group-title">' + heading + '</div></div><div class="blk-rows"><div class="props-empty">No matches</div></div>';
      return '<div class="blk-group-head"><div class="blk-group-title">' + esc(heading) + '</div></div><div class="blk-rows">' +
        list.map((name) => '<div class="blk-row"><span>' + esc(name) + '</span><button class="toggle' + (blockedSet.has(name) ? ' on' : '') + '" data-blk="' + (isService ? 'svc' : 'fn') + '" data-name="' + esc(name) + '"></button></div>').join('') +
        '</div>';
    };
    root.innerHTML = group('SERVICES', bl.services, bl.blockedServices, true) + group('FUNCTIONS', bl.functions, bl.blockedFunctions, false);
  }

  function initSettingsDelegation() {
    const root = $('view-settings');
    root.addEventListener('click', (e) => {
      const stab = e.target.closest('[data-stab]');
      if (stab) {
        state.settingsSection = Number(stab.dataset.stab);
        renderSettings();
        const tabDef = SETTINGS_TABS[state.settingsSection];
        if (tabDef && tabDef.id === 'emulator') refreshEmulatorSettings();
        return;
      }
      const themeBtn = e.target.closest('[data-theme]');
      if (themeBtn) {
        applyThemeByName(themeBtn.dataset.theme);
        persistSoon();
        renderSettingsContent();
        return;
      }
      const setting = e.target.closest('[data-setting]');
      if (setting) {
        const key = setting.dataset.setting;
        state.settings[key] = !state.settings[key];
        if (key === 'blurBg') applyBgBlur();
        handleSettingChanged(key);
        renderSettingsContent();
        persistSoon();
        return;
      }
      const sitog = e.target.closest('[data-sitoggle]');
      if (sitog) {
        const key = sitog.dataset.sitoggle;
        if (key === 'outputFormat') state.saveInstance.outputFormat = state.saveInstance.outputFormat === 'rbxmx' ? 'rbxl' : 'rbxmx';
        else state.saveInstance[key] = !state.saveInstance[key];
        renderSettingsContent();
        persistSoon();
        syncSaveInstanceSoon();
        return;
      }
      const emutog = e.target.closest('[data-emutoggle]');
      if (emutog) {
        if (emutog.disabled) return;
        const flags = emulatorDisplayFlags();
        const f = flags[Number(emutog.dataset.emutoggle)];
        if (!f) return;
        const next = !f.on;
        setLocalEmulatorFlag(f.name, next);
        if (host) {
          rpc('emulator:setflag', { name: f.name, value: next }, 8000).then((res) => {
            if (res && res.ok === false) toast('Emulator', res.error || ('Flag ' + f.name + ' was not saved'), 'error');
          });
          if (integ.bridgeOnline && state.emulatorAttached) {
            bridgeCall('emulator.setflag', { name: f.name, value: next ? 1 : 0 }, 10000).then((res) => {
              if (res && typeof res.result === 'number' && res.result < 0) {
                setLocalEmulatorFlag(f.name, !next);
                toast('Emulator', 'Flag ' + f.name + ' rejected by emulator', 'error');
                renderSettingsContent();
                return;
              }
              if (integ.bridgeOnline) loadEmulator();
            }).catch(() => {});
          }
        }
        renderSettingsContent();
        return;
      }
      const blk = e.target.closest('[data-blk]');
      if (blk) {
        const isService = blk.dataset.blk === 'svc';
        const set = isService ? state.blocklist.blockedServices : state.blocklist.blockedFunctions;
        const name = blk.dataset.name;
        const next = !set.has(name);
        if (integ.bridgeOnline) {
          bridgeCall('blocklist.set', { kind: isService ? 'service' : 'function', name, blocked: next }, 10000).then(() => {
            if (next) set.add(name); else set.delete(name);
            blk.classList.toggle('on', next);
            persistSoon();
            const counter = blk.closest('.settings-card') && blk.closest('.settings-card').querySelector('.blk-search-row .row-desc');
            if (counter) counter.textContent = (state.blocklist.blockedServices.size + state.blocklist.blockedFunctions.size) + ' blocked';
          }).catch((err) => {
            toast('Blocklist', (err && err.message) || 'Could not update blocklist', 'error');
          });
        } else {
          if (next) set.add(name); else set.delete(name);
          blk.classList.toggle('on', next);
          persistSoon();
        }
        return;
      }
      const action = e.target.closest('[data-action]');
      if (action) { handleSettingsAction(action.dataset.action, action); return; }
    });

    root.addEventListener('input', (e) => {
      const si = e.target.closest('[data-siinput]');
      if (si) {
        state.saveInstance[si.dataset.siinput] = si.value;
        persistSoon();
        syncSaveInstanceSoon();
        return;
      }
      const blurRange = e.target.closest('[data-blurrange]');
      if (blurRange) {
        const val = Number(blurRange.value);
        state.settings.blurRadius = val;
        applyBgBlur();
        const label = root.querySelector('[data-blurval]');
        if (label) label.textContent = val + ' px';
        persistSoon();
        return;
      }
      const range = e.target.closest('[data-sirange]');
      if (range) {
        const key = range.dataset.sirange;
        const val = Number(range.value);
        state.saveInstance[key] = val;
        const label = root.querySelector('[data-sival="' + key + '"]');
        if (label) label.textContent = val + (key === 'decompileLimit' ? ' scripts' : ' ms');
        persistSoon();
        syncSaveInstanceSoon();
        return;
      }
      if (e.target.id === 'blocklistSearch') {
        state.blocklist.search = e.target.value;
        renderBlocklistGroups();
      } else if (e.target.id === 'hwidProfileInput') {
        state.hwidProfile = e.target.value;
      }
    });
  }

  function syncSaveInstanceSoon() {
    if (!integ.bridgeOnline) return;
    clearTimeout(integ.saveTimer);
    integ.saveTimer = setTimeout(() => {
      if (!integ.bridgeOnline) return;
      bridgeCall('saveinstance.set', { config: state.saveInstance }, 10000).then((res) => {
        if (res && typeof res === 'object' && !Array.isArray(res)) Object.assign(state.saveInstance, res);
      }).catch(() => {});
    }, 350);
  }

  const BRIDGE_SETTING_KEYS = ['antiAfk', 'autoExec', 'internalUI', 'fpsOverlay', 'mcp', 'logs', 'oth', 'raknet', 'net', 'autoUpdate'];

  function handleSettingChanged(key) {
    const value = !!state.settings[key];
    if (key === 'disable3d') {
      const lua = value
        ? "pcall(function() game:GetService('RunService'):Set3dRenderingEnabled(false) end)"
        : "pcall(function() game:GetService('RunService'):Set3dRenderingEnabled(true) end)";
      if (integ.bridgeOnline) dispatchBridge(lua, { toast: true });
      else if (!host) addLog('INFO', 'Editor', value ? '3D rendering disabled' : '3D rendering enabled');
      return;
    }
    if (BRIDGE_SETTING_KEYS.includes(key)) {
      if (integ.bridgeOnline) {
        bridgeCall('settings.set', { key, value }, 10000).then((res) => {
          if (res && typeof res === 'object' && typeof res[key] === 'boolean') {
            state.settings[key] = res[key];
            maybeRerenderSettings();
          }
          if (key === 'mcp') loadMcpInfo();
        }).catch((e) => {
          state.settings[key] = !value;
          toast('Settings', (e && e.message) || ('Could not update ' + key), 'error');
          maybeRerenderSettings();
        });
      } else if (host) {
        state.settings[key] = !value;
        toast('Settings', 'Launch Roblox to connect', 'error');
        maybeRerenderSettings();
      } else {
        if (key === 'antiAfk') addLog('INFO', 'Interface', 'Anti-AFK ' + (value ? 'enabled' : 'disabled'));
        else if (key === 'fpsOverlay') addLog('INFO', 'Interface', 'FPS counter ' + (value ? 'enabled' : 'disabled'));
        else if (key === 'logs') addLog('INFO', 'Interface', 'Diagnostic logs ' + (value ? 'enabled' : 'disabled'));
        else if (key === 'internalUI') addLog('INFO', 'Interface', 'Internal UI ' + (value ? 'enabled' : 'disabled'));
        else if (key === 'mcp') addLog('INFO', 'MCP', value ? 'MCP server started' : 'MCP server stopped');
      }
    }
  }

  function handleSettingsAction(action, el) {
    if (action === 'ascii-effect') {
      const effects = (window.OrionAscii && window.OrionAscii.EFFECTS) || ['Swell'];
      const cur = Math.max(0, effects.indexOf(state.settings.asciiEffect || 'Swell'));
      openDropdown(el, effects, cur, (idx) => {
        const name = effects[idx];
        state.settings.asciiEffect = name;
        if (state.asciiBackdrop) state.asciiBackdrop.setMode(name);
        persistSoon();
        renderSettingsContent();
      });
      return;
    }
    if (action === 'toggle-key') {
      state.listeningKey = true;
      renderSettingsContent();
      return;
    }
    if (action === 'mcp-copy') {
      if (integ.bridgeOnline) {
        bridgeCall('mcp.info', {}, 8000).then((info) => {
          integ.mcp = info;
          if (info && info.command) copyText(info.command, 'MCP', 'Copied the MCP setup command to the clipboard');
          else toast('MCP', 'MCP server is not running yet', 'error');
        }).catch((e) => toast('MCP', (e && e.message) || 'Could not read MCP info', 'error'));
      } else if (!host) {
        const cmd = 'claude mcp add --transport http orion http://127.0.0.1:38210/mcp --header "Authorization: Bearer orion-demo-token"';
        copyText(cmd, 'MCP', 'Copied the MCP setup command to the clipboard');
      } else {
        toast('MCP', 'Launch Roblox to connect', 'error');
      }
      return;
    }
    if (action === 'fps-preset' || action === 'fps-apply') {
      let v;
      if (action === 'fps-preset') v = Number(el.dataset.preset);
      else {
        const input = $('fpsCustomInput');
        v = Math.max(0, Math.min(9999, parseInt(input && input.value, 10) || 0));
      }
      state.fpsCap = v;
      if (integ.bridgeOnline) dispatchBridge('if setfpscap then setfpscap(' + v + ') end', { toast: true });
      else if (!host) toast('Editor', 'Script dispatched');
      renderSettingsContent();
      return;
    }
    if (action === 'copy-job') {
      const selfInfo = integ.self || state.selfInfo || {};
      if (selfInfo.jobId) copyText(String(selfInfo.jobId), 'Server', 'Copied JobId to clipboard');
      else toast('Server', 'JobId is not available yet', 'error');
      return;
    }
    if (action === 'server-hop') {
      const lua = "task.spawn(function() local HS=game:GetService('HttpService') local TS=game:GetService('TeleportService') local ok,body=pcall(function() return game:HttpGet('https://games.roblox.com/v1/games/'..game.PlaceId..'/servers/Public?sortOrder=Asc&limit=100') end) if not ok or not body then return end local data=HS:JSONDecode(body) if data and data.data then for _,s in ipairs(data.data) do if s.id~=game.JobId and s.playing<s.maxPlayers then TS:TeleportToPlaceInstance(game.PlaceId,s.id) return end end end end)";
      if (!host) {
        addLog('INFO', 'Server', 'Searching for another server...');
        toast('Server', 'Searching for another server...');
        return;
      }
      dispatchBridge(lua, { toast: false }).then((ok) => { if (ok) toast('Server', 'Searching for another server...'); });
      return;
    }
    if (action === 'rejoin') {
      const lua = "game:GetService('TeleportService'):TeleportToPlaceInstance(game.PlaceId, game.JobId)";
      if (!host) {
        addLog('INFO', 'Server', 'Rejoining current server...');
        toast('Server', 'Rejoining current server...');
        return;
      }
      dispatchBridge(lua, { toast: false }).then((ok) => { if (ok) toast('Server', 'Rejoining current server...'); });
      return;
    }
    if (action === 'si-reset') {
      Object.assign(state.saveInstance, {
        useGameName: true, addTimestamp: true, uniqueFileNames: true, copyToClipboard: false, openFolderAfterSave: true,
        outputFormat: 'rbxl', resume: true, customFileName: '', outputSubfolder: '', skipSaveInstance: false,
        decompileScripts: false, decompileLimit: 128, decompilerFlags: '', savePlayers: true, savePlayerCharacters: false,
        saveNilInstances: true, ignoreArchivable: false, noscripts: false, skipDerivedProps: true, skipPartNoise: true,
        skipLegacyNoise: true, skipUiNoise: true, skipVisualExtras: false, ignoreNames: '', ignoreClasses: '', skipProperties: '',
        chunkMaxMs: 22, chunkStepMs: 1, chunkStartMs: 5, instanceTimeoutMs: 2000, showProgressWindow: true,
      });
      toast('SaveInstance', 'Settings reset to defaults');
      renderSettingsContent();
      persistSoon();
      syncSaveInstanceSoon();
      return;
    }
    if (action === 'si-preset') {
      state.saveInstance.chunkStartMs = Number(el.dataset.start);
      state.saveInstance.chunkStepMs = Number(el.dataset.step);
      state.saveInstance.chunkMaxMs = Number(el.dataset.max);
      renderSettingsContent();
      persistSoon();
      syncSaveInstanceSoon();
      return;
    }
    if (action === 'ae-save-game' || action === 'ae-save-global') {
      const isGame = action === 'ae-save-game';
      if (!host) {
        const name = isGame ? '123974602339071.lua' : 'global.lua';
        const placeId = isGame ? 123974602339071 : 0;
        if (!state.autoexecScripts.find((s) => s.name === name && s.placeId === placeId))
          state.autoexecScripts.push({ name, placeId, enabled: true, content: isGame ? '-- Game autoexec\n' : '-- Global autoexec\n' });
        toast('AutoExec', isGame ? 'Saved to autoexec/123974602339071' : 'Saved to global autoexec');
        renderSettingsContent();
        persistSoon();
        return;
      }
      const tab = currentTab();
      if (!tab) { toast('AutoExec', 'Open a script tab in the editor first', 'error'); return; }
      const selfInfo = integ.self || state.selfInfo || {};
      const placeId = isGame ? Number(selfInfo.placeId || 0) : 0;
      if (isGame && !placeId) { toast('AutoExec', 'PlaceId is not available yet', 'error'); return; }
      if (!integ.bridgeOnline) { toast('AutoExec', 'Launch Roblox to connect', 'error'); return; }
      bridgeCall('autoexec.save', { name: tab.name, content: tab.content || '', placeId }, 10000).then((res) => {
        if (res && res.ok) {
          toast('AutoExec', isGame ? ('Saved to autoexec/' + placeId) : 'Saved to global autoexec');
          loadAutoexec();
        } else {
          toast('AutoExec', 'Could not save autoexec script', 'error');
        }
      }).catch((e) => toast('AutoExec', (e && e.message) || 'Could not save autoexec script', 'error'));
      return;
    }
    if (action === 'ae-toggle') {
      const sc = state.autoexecScripts[Number(el.dataset.index)];
      if (!sc) return;
      const next = !sc.enabled;
      if (integ.bridgeOnline && sc.fullPath) {
        bridgeCall('autoexec.toggle', { fullPath: sc.fullPath, enabled: next }, 10000).then((res) => {
          if (res && res.ok) { sc.enabled = next; renderSettingsContent(); persistSoon(); }
          else toast('AutoExec', 'Could not update autoexec script', 'error');
        }).catch((e) => toast('AutoExec', (e && e.message) || 'Could not update autoexec script', 'error'));
      } else {
        sc.enabled = next;
        renderSettingsContent();
        persistSoon();
      }
      return;
    }
    if (action === 'ae-open') {
      const sc = state.autoexecScripts[Number(el.dataset.index)];
      if (!sc) return;
      if (integ.bridgeOnline && sc.fullPath) {
        bridgeCall('autoexec.read', { fullPath: sc.fullPath }, 10000).then((res) => {
          openTab(sc.name, (res && res.content) || '');
        }).catch((e) => toast('AutoExec', (e && e.message) || 'Could not read autoexec script', 'error'));
      } else {
        openTab(sc.name, sc.content || '');
      }
      return;
    }
    if (action === 'emu-console-open' || action === 'emu-console-close') {
      const open = action === 'emu-console-open' ? 1 : 0;
      if (!host) { toast('Emulator', 'Console ' + (open ? 'opened' : 'closed') + ' (mock)'); return; }
      if (!integ.bridgeOnline || !state.emulatorAttached) {
        toast('Emulator', 'Launch Roblox through the emulator to control the live console', 'error');
        return;
      }
      bridgeCall('emulator.console', { open }, 10000).then((res) => {
        const stateVal = res && typeof res.result === 'number' ? res.result : open;
        toast('Emulator', stateVal === 1 ? 'Console opened' : 'Console closed');
        if (integ.bridgeOnline) loadEmulator();
      }).catch((e) => toast('Emulator', (e && e.message) || 'Emulator console unavailable', 'error'));
      return;
    }
    if (action === 'emu-apply') {
      const inp = $('hwidProfileInput');
      state.hwidProfile = inp ? inp.value.trim() : '';
      if (!state.hwidProfile) { toast('Emulator', 'Enter a HWID profile first', 'error'); return; }
      if (!host) { toast('Emulator', 'HWID profile applied'); return; }
      const live = integ.bridgeOnline && state.emulatorAttached;
      const persist = rpc('emulator:setseed', { seed: state.hwidProfile }, 10000);
      if (!live) {
        persist.then((res) => {
          if (res && res.ok) toast('Emulator', 'HWID profile saved for next launch', 'success');
          else toast('Emulator', (res && res.error) || 'Could not save HWID profile', 'error');
        });
        return;
      }
      Promise.allSettled([bridgeCall('emulator.seed', { profile: state.hwidProfile }, 10000), persist]).then(([liveRes, saveRes]) => {
        const liveOk = liveRes.status === 'fulfilled' && (!liveRes.value || typeof liveRes.value.result !== 'number' || liveRes.value.result >= 0);
        const savedOk = saveRes.status === 'fulfilled' && saveRes.value && saveRes.value.ok !== false;
        if (liveOk || savedOk) toast('Emulator', 'HWID profile applied', 'success');
        else toast('Emulator', 'Could not apply HWID profile', 'error');
        if (integ.bridgeOnline) loadEmulator();
      });
      return;
    }
    if (action === 'update-check') {
      if (host) { moduleCheckHost(false); return; }
      if (!integ.bridgeOnline) {
        state.updateStatus = 'Checking...';
        renderSettingsContent();
        setTimeout(() => { state.updateStatus = 'Up to date'; if (state.view === 'settings') renderSettingsContent(); }, 700);
        return;
      }
      state.updateStatus = 'Checking...';
      renderSettingsContent();
      bridgeCall('updater.check', {}, 15000).then((res) => {
        if (res) { integ.update = res; state.updateStatus = res.message || 'Up to date'; maybeRerenderSettings(); }
      }).catch((e) => { state.updateStatus = (e && e.message) || 'Update check failed'; maybeRerenderSettings(); });
      return;
    }
    if (action === 'update-install') {
      if (host) { moduleInstallHost(false); return; }
      if (integ.bridgeOnline) {
        state.updateStatus = 'Installing update...';
        renderSettingsContent();
        bridgeCall('updater.trigger', { apply: true }, 30000).then((res) => {
          if (res) { integ.update = res; state.updateStatus = res.message || 'Updating...'; }
          maybeRerenderSettings();
          pollUpdater(0);
        }).catch((e) => { state.updateStatus = (e && e.message) || 'Update failed'; maybeRerenderSettings(); });
      }
      return;
    }
    if (action === 'emu-update-check') {
      if (host) { emulatorCheckHost(); return; }
      toast('Emulator', 'Demo mode: emulator updater needs the desktop host');
      return;
    }
    if (action === 'emu-update-install') {
      if (host) { emulatorInstallHost(); return; }
      toast('Emulator', 'Demo mode: emulator updater needs the desktop host');
      return;
    }
    if (action === 'unload') {
      if (!integ.bridgeOnline) {
        if (!host) toast('Module', 'Unload requested');
        else toast('Module', 'Launch Roblox to connect', 'error');
        return;
      }
      toast('Module', 'Unloading module...');
      bridgeCall('unload', {}, 8000).catch(() => {});
      return;
    }
  }

  // Global keybind capture
  window.addEventListener('keydown', (e) => {
    if (!state.listeningKey) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape') {
      state.listeningKey = false;
      renderSettingsContent();
      return;
    }
    const name = e.key.length === 1 ? e.key.toUpperCase() : e.key;
    state.toggleKey = name;
    state.listeningKey = false;
    const vk = e.keyCode || e.which || 0;
    if (vk) integ.toggleKeyVk = vk;
    if (integ.bridgeOnline && vk) {
      bridgeCall('settings.set', { key: 'toggleKeyVk', value: vk }, 10000).then((res) => {
        if (res && typeof res.toggleKey === 'string' && res.toggleKey) state.toggleKey = res.toggleKey;
        maybeRerenderSettings();
      }).catch((err) => toast('Interface', (err && err.message) || 'Could not set toggle key', 'error'));
    } else if (!host) {
      addLog('INFO', 'Interface', 'Toggle keybind set to ' + name);
    }
    renderSettingsContent();
  }, true);

  // -----------------------------------------------------------------------
  // Explorer
  // -----------------------------------------------------------------------
  const CLASS_COLORS = {
    DataModel: '#7FD4C9', Workspace: '#7FD4C9', Players: '#4ADE80', Lighting: '#F2B482', ReplicatedStorage: '#7FD4C9',
    StarterGui: '#F2B482', StarterPlayer: '#C792EA', SoundService: '#C792EA', TextChatService: '#7FD4C9',
    Folder: '#7FD4C9', Part: '#A99BB1', SpawnLocation: '#A99BB1', Model: '#A99BB1', Camera: '#F2B482',
    Player: '#4ADE80', Backpack: '#7FD4C9', PlayerGui: '#F2B482', Humanoid: '#F87171', Script: '#C58BFB',
    LocalScript: '#C58BFB', ModuleScript: '#C792EA', RemoteEvent: '#C792EA', ScreenGui: '#F2B482', Frame: '#F2B482',
    Atmosphere: '#7FD4C9', BloomEffect: '#F2B482', StarterCharacterScripts: '#7FD4C9', StarterPlayerScripts: '#7FD4C9',
  };
  const CLASS_LETTERS = {
    DataModel: 'G', Workspace: 'W', Players: 'P', Lighting: 'L', ReplicatedStorage: 'R', StarterGui: 'S',
    StarterPlayer: 'S', SoundService: '♪', TextChatService: 'T', Folder: 'F', Part: '■', SpawnLocation: 'S',
    Model: 'M', Camera: 'C', Player: 'P', Backpack: 'B', PlayerGui: 'G', Humanoid: 'H', Script: 'S',
    LocalScript: 'L', ModuleScript: 'M', RemoteEvent: 'E', ScreenGui: 'G', Frame: 'F', Atmosphere: 'A',
    BloomEffect: 'B', StarterCharacterScripts: 'S', StarterPlayerScripts: 'S',
  };
  const SCRIPT_CLASSES = new Set(['Script', 'LocalScript', 'ModuleScript']);
  const SCRIPT_CONTAINERS = new Set(['PlayerScripts', 'StarterPlayerScripts', 'CoreScripts', 'StarterCharacterScripts']);

  // Roblox Studio class-icon atlas (same cells as OrionModule roblox_icons).
  const ROBLOX_ICON_NAMES = Array.isArray(window.ORION_ROBLOX_ICON_NAMES) ? window.ORION_ROBLOX_ICON_NAMES : [];
  const ROBLOX_ICON_MAP = new Map(ROBLOX_ICON_NAMES.map((n, i) => [n, i]));
  function robloxIconIndex(cls) {
    if (!ROBLOX_ICON_NAMES.length) return -1;
    const key = cls === 'DataModel' ? 'Workspace' : String(cls || '');
    const lookup = (name) => (ROBLOX_ICON_MAP.has(name) ? ROBLOX_ICON_MAP.get(name) : -1);
    let idx = lookup(key);
    if (idx < 0 && key.indexOf('Script') !== -1) idx = lookup('Script');
    if (idx < 0 && key.indexOf('Part') !== -1) idx = lookup('Part');
    if (idx < 0 && key.indexOf('Gui') !== -1) idx = lookup('Frame');
    if (idx < 0) idx = lookup('Unknown');
    return idx;
  }
  function treeIconHtml(cls, large) {
    const idx = robloxIconIndex(cls);
    if (idx >= 0)
      return '<span class="exp-icon robx' + (large ? ' icon-lg' : '') + '" style="--icol:' + (idx % 16) + ';--irow:' + Math.floor(idx / 16) + '"></span>';
    const color = CLASS_COLORS[cls] || '#a0a4b0';
    const letter = CLASS_LETTERS[cls] || String(cls || '?').slice(0, 1);
    return '<span class="exp-icon' + (large ? ' icon-lg' : '') + '" style="color:' + color + ';background:' + color + '1f">' + esc(letter) + '</span>';
  }

  let explorerFlat = [];
  let explorerByPath = new Map();
  let explorerByKey = new Map();
  let explorerTreeNodeByKey = new Map();

  function buildExplorerFlat() {
    explorerFlat = [];
    explorerByPath = new Map();
    explorerByKey = new Map();
    explorerTreeNodeByKey = new Map();
    const root = state.explorer.tree;
    if (!root || typeof root !== 'object') return;
    function walk(node, parentPath, parentArr, parentIdxArr, depth, parentIdx, childIndex) {
      if (!node || typeof node !== 'object') return;
      const nodeName = node.name != null ? String(node.name) : '';
      const path = parentPath ? parentPath + '.' + nodeName : nodeName;
      const pathArr = depth === 0 ? ['game'] : parentArr.concat(nodeName);
      // Unique per-row identity (sibling indices) so duplicate names such as
      // several parts called "Part" do not all highlight together.
      const indexArr = depth === 0 ? [0] : parentIdxArr.concat(childIndex);
      const key = 'k' + indexArr.join('.');
      if (state.explorer.deleted.has(key)) return;
      const idx = explorerFlat.length;
      const entry = {
        key, indexArr, path, name: nodeName, class: String(node.class || ''), depth, parentIdx, children: [], parentPath, childIndex,
        pathArr, childCount: Number(node.child_count || (Array.isArray(node.children) ? node.children.length : 0)),
      };
      explorerFlat.push(entry);
      if (!explorerByPath.has(path)) explorerByPath.set(path, entry);
      explorerByKey.set(key, entry);
      explorerTreeNodeByKey.set(key, node);
      if (parentIdx >= 0) explorerFlat[parentIdx].children.push(idx);
      if (Array.isArray(node.children)) node.children.forEach((c, i) => walk(c, path, pathArr, indexArr, depth + 1, idx, i));
    }
    walk(root, '', [], [], 0, -1, 0);
  }

  function ensureExplorerSelection() {
    const exp = state.explorer;
    // Prefer the full path so a shifted sibling index never selects a different
    // instance after an automatic tree refresh.
    if (exp.selectedPath) {
      const byPath = explorerByPath.get(exp.selectedPath);
      if (byPath) {
        exp.selected = byPath.key;
        return;
      }
      const parts = exp.selectedPath.split('.');
      for (let i = parts.length - 1; i >= 1; --i) {
        const anc = explorerByPath.get(parts.slice(0, i).join('.'));
        if (anc) {
          exp.selected = anc.key;
          exp.selectedPath = anc.path;
          return;
        }
      }
    }
    const cur = explorerByKey.get(exp.selected);
    if (cur) {
      exp.selectedPath = cur.path;
      return;
    }
    const first = explorerFlat[0] || null;
    exp.selected = first ? first.key : '';
    exp.selectedPath = first ? first.path : '';
  }

  function normalizeRootNode(node) {
    if (!node || typeof node !== 'object') return { name: 'game', class: 'DataModel', children: [] };
    // DataModel.Name is "Game" in-game; the internal UI and paths use "game".
    return Object.assign({}, node, { name: 'game', class: 'DataModel' });
  }

  function explorerTreeSignature(root) {
    if (!root || typeof root !== 'object') return '';
    const parts = [];
    const walk = (n) => {
      if (!n || typeof n !== 'object') return;
      const kids = Array.isArray(n.children) ? n.children : null;
      parts.push(n.name != null ? n.name : '', n.class != null ? n.class : '', n.child_count == null ? '' : n.child_count, kids ? kids.length : -1);
      if (kids) for (const c of kids) walk(c);
    };
    walk(root);
    return parts.join('\u0001');
  }

  // Keeps already-loaded deep subtrees for expanded nodes when the shallow
  // root tree is refreshed, so expanded branches and scroll position survive.
  function mergeExplorerLoadedSubtrees(fresh, old, parentPath, expanded) {
    if (!fresh || typeof fresh !== 'object' || !old || typeof old !== 'object') return;
    const nodeName = fresh.name != null ? String(fresh.name) : '';
    const path = parentPath ? parentPath + '.' + nodeName : nodeName;
    const isExpanded = expanded.has(path) || path === 'game';
    if (!isExpanded) return;
    if (Array.isArray(old.children) && old.children.length && (!Array.isArray(fresh.children) || !fresh.children.length)) {
      const oldCount = old.child_count != null ? Number(old.child_count) : old.children.length;
      const freshCount = fresh.child_count != null ? Number(fresh.child_count) : 0;
      if (freshCount === 0 || freshCount === oldCount) {
        fresh.children = old.children;
        if (fresh.child_count == null)
          fresh.child_count = old.child_count != null ? old.child_count : old.children.length;
        fresh.truncated = !!old.truncated;
      }
      return;
    }
    if (Array.isArray(fresh.children) && Array.isArray(old.children)) {
      const oldBySig = new Map();
      for (const c of old.children) {
        const sig = String((c && c.name) != null ? c.name : '') + '\u0000' + String((c && c.class) != null ? c.class : '');
        if (!oldBySig.has(sig)) oldBySig.set(sig, []);
        oldBySig.get(sig).push(c);
      }
      for (const child of fresh.children) {
        const sig = String((child && child.name) != null ? child.name : '') + '\u0000' + String((child && child.class) != null ? child.class : '');
        const list = oldBySig.get(sig);
        if (list && list.length) mergeExplorerLoadedSubtrees(child, list.shift(), path, expanded);
      }
    }
  }

  async function loadMissingExplorerChildren() {
    // Only for expanded nodes whose children were not present in the refresh
    // (below the requested depth or their child_count changed).
    for (let round = 0; round < 2; round++) {
      if (state.view !== 'explorer' || !integ.bridgeOnline) return;
      const need = explorerFlat.filter((e) => {
        if (!state.explorer.expanded.has(e.path) || !(e.childCount > 0)) return false;
        const tn = explorerTreeNodeByKey.get(e.key);
        return tn && !Array.isArray(tn.children);
      }).slice(0, 10);
      if (!need.length) return;
      await Promise.allSettled(need.map((e) => ensureChildren(e)));
    }
  }

  async function refreshExplorerTree(opts) {
    opts = opts || {};
    if (!host || !integ.bridgeOnline) return false;
    if (state.explorer.loading) return false;
    state.explorer.loading = true;
    const exp = state.explorer;
    try {
      const res = await bridgeCall('explorer.tree', { depth: 4, max_children: 80 }, opts.auto ? 15000 : 30000);
      if (!res || !res.tree) throw new Error('Explorer returned no tree');
      let sourceTree = res.tree;
      // Older module builds spend the whole node budget inside Workspace and
      // omit every other DataModel service from a depth>1 root tree. Detect
      // that partial root and fall back to a shallow depth-1 root request.
      const rootKids = Array.isArray(sourceTree.children) ? sourceTree.children : [];
      const partialRoot = rootKids.length > 0 && rootKids.length < 6 && !rootKids.some((c) => c && c.name === 'Players');
      if (partialRoot) {
        try {
          const shallow = await bridgeCall('explorer.tree', { depth: 1, max_children: 80 }, 10000);
          const shallowKids = shallow && shallow.tree && Array.isArray(shallow.tree.children) ? shallow.tree.children : [];
          if (shallowKids.length > rootKids.length) sourceTree = shallow.tree;
        } catch (_) {}
      }
      const freshTree = normalizeRootNode(sourceTree);
      const prevTree = exp.tree;
      const prevSelectedNode = explorerByKey.get(exp.selected);
      let ancestorPaths = [];
      if (prevSelectedNode) {
        exp.selectedPath = prevSelectedNode.path;
        let cur = prevSelectedNode;
        while (cur) {
          ancestorPaths.push(cur.path);
          cur = cur.parentIdx >= 0 ? explorerFlat[cur.parentIdx] : null;
        }
      } else if (exp.selectedPath) {
        ancestorPaths = [exp.selectedPath];
      }
      const prevPropsNode = prevSelectedNode ? { key: prevSelectedNode.key, name: prevSelectedNode.name, class: prevSelectedNode.class } : null;
      if (prevTree) mergeExplorerLoadedSubtrees(freshTree, prevTree, '', exp.expanded);
      const sig = explorerTreeSignature(freshTree);
      exp.live = true;
      exp.lastUpdated = Date.now();
      if (!opts.force && sig === exp.treeSig && exp.tree) {
        renderExplorerHeader();
        return true;
      }
      const treeEl = $('expTree');
      const prevScrollTop = treeEl ? treeEl.scrollTop : 0;
      const prevScrollLeft = treeEl ? treeEl.scrollLeft : 0;
      const prevPropsList = $('propsList');
      const prevPropsScroll = prevPropsList ? prevPropsList.scrollTop : 0;
      exp.tree = freshTree;
      exp.treeSig = sig;
      if (!opts.auto) {
        exp.deleted.clear();
        exp.propsLoading.clear();
        exp.propsFailed.clear();
        exp.childrenLoading.clear();
      }
      buildExplorerFlat();
      if (ancestorPaths.length) {
        const stillThere = ancestorPaths.find((p) => explorerByPath.has(p));
        exp.selectedPath = stillThere || exp.selectedPath;
      }
      ensureExplorerSelection();
      if (state.view === 'explorer') {
        renderExplorerHeader();
        renderExplorerTree();
        const selNow = selectedExplorerNode();
        const activeEl = document.activeElement;
        const typingProps = !!(activeEl && activeEl.closest && activeEl.closest('#expProps') && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA'));
        const propsChanged = !opts.auto || !prevPropsNode || !selNow ||
          prevPropsNode.key !== selNow.key || prevPropsNode.name !== selNow.name || prevPropsNode.class !== selNow.class;
        if (!exp.editing && !(opts.auto && typingProps) && propsChanged) renderPropsPane();
        const te = $('expTree');
        if (te) {
          te.scrollTop = prevScrollTop;
          te.scrollLeft = prevScrollLeft;
        }
        const pl = $('propsList');
        if (pl) pl.scrollTop = prevPropsScroll;
        loadMissingExplorerChildren();
      }
      return true;
    } catch (e) {
      if (opts && opts.toast) toast('Explorer', (e && e.message) || 'Could not load explorer', 'error');
      return false;
    } finally {
      state.explorer.loading = false;
    }
  }

  async function ensureChildren(node) {
    if (!node || !state.explorer.live || !integ.bridgeOnline) return;
    const treeNode = explorerTreeNodeByKey.get(node.key);
    if (!treeNode) return;
    if (Array.isArray(treeNode.children) && !treeNode.truncated) return;
    if (!(node.childCount > 0)) return;
    if (state.explorer.childrenLoading.has(node.key)) return;
    state.explorer.childrenLoading.add(node.key);
    try {
      const res = await bridgeCall('explorer.tree', { path: node.pathArr, depth: 1, max_children: 80 }, 30000);
      if (res && res.tree) {
        const fresh = res.tree;
        treeNode.children = Array.isArray(fresh.children) ? fresh.children : [];
        if (fresh.child_count != null) treeNode.child_count = fresh.child_count;
        treeNode.truncated = !!fresh.truncated;
        const prevKeys = new Set([...document.querySelectorAll('#expTree .exp-row')].map((r) => r.dataset.key));
        const selBefore = explorerByKey.get(state.explorer.selected);
        if (selBefore) state.explorer.selectedPath = selBefore.path;
        const treeEl = $('expTree');
        const prevTop = treeEl ? treeEl.scrollTop : 0;
        const prevLeft = treeEl ? treeEl.scrollLeft : 0;
        buildExplorerFlat();
        if (state.explorer.tree) state.explorer.treeSig = explorerTreeSignature(state.explorer.tree);
        ensureExplorerSelection();
        if (state.view === 'explorer') {
          renderExplorerHeader();
          renderExplorerTree();
          const te = $('expTree');
          if (te) { te.scrollTop = prevTop; te.scrollLeft = prevLeft; }
          if (!state.explorer.filter.trim()) animateTreeExpand(prevKeys);
        }
      }
    } catch (e) {
      toast('Explorer', (e && e.message) || 'Could not load children', 'error');
    } finally {
      state.explorer.childrenLoading.delete(node.key);
    }
  }

  function selectedExplorerNode() {
    return explorerByKey.get(state.explorer.selected) || explorerFlat[0] || null;
  }

  function buildExplorerView() {
    if (state.explorerBuilt) return;
    state.explorerBuilt = true;
    const root = $('view-explorer');
    root.innerHTML =
      '<div class="explorer-head">' +
        '<span class="title">Explorer</span>' +
        '<span class="count-pill" id="expCount"></span>' +
        '<span class="explorer-live" id="expLive"></span>' +
        '<div class="spacer"></div>' +
        '<input id="expSearch" class="input" placeholder="Search instances or classes..." spellcheck="false">' +
        '<button id="expSaveBtn" class="browser-btn" title="Save the current instance (uses SaveInstance settings)">SaveInstance</button>' +
        '<button id="expRefreshBtn" class="icon-tile-btn" title="Refresh explorer">' + ICONS.refresh + '</button>' +
      '</div>' +
      '<div class="explorer-tools" id="expTools"></div>' +
      '<div class="explorer-body">' +
        '<div class="explorer-tree" id="expTree"></div>' +
        '<div class="explorer-props" id="expProps"></div>' +
      '</div>';

    $('expSearch').addEventListener('input', (e) => { state.explorer.filter = e.target.value; renderExplorerTree(); });
    $('expSaveBtn').addEventListener('click', () => {
      if (!host) {
        toast('SaveInstance', 'Started saving the instance...');
        addLog('INFO', 'SaveInstance', 'Started saveinstance()');
        openSaveInstanceWindow();
        return;
      }
      if (!integ.bridgeOnline) { toast('SaveInstance', 'Launch Roblox to connect', 'error'); return; }
      bridgeCall('saveinstance.run', {}, 15000).then(() => {
        toast('SaveInstance', 'Started saving the instance...');
        openSaveInstanceWindow();
      }).catch((e) => toast('SaveInstance', (e && e.message) || 'Could not start saveinstance', 'error'));
    });
    $('expRefreshBtn').addEventListener('click', () => {
      if (integ.bridgeOnline) {
        refreshExplorerTree({ toast: true, force: true }).then((ok) => {
          if (ok) {
            toast('Explorer', 'Explorer refreshed');
            const node = selectedExplorerNode();
            if (node) ensureProps(node, true);
          }
        });
        return;
      }
      if (host) { toast('Explorer', 'Launch Roblox to connect', 'error'); return; }
      state.explorer.lastUpdated = Date.now();
      renderExplorerHeader();
      renderExplorerTree();
      toast('Explorer', 'Explorer refreshed');
    });
    $('expTools').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tool]');
      if (!btn) return;
      const tool = btn.dataset.tool;
      setExplorerTool(state.explorer.tool === tool ? 'none' : tool);
    });
    $('expTree').addEventListener('click', (e) => {
      const arrow = e.target.closest('.exp-arrow');
      const row = e.target.closest('.exp-row');
      if (!row) return;
      const key = row.dataset.key;
      const node = explorerByKey.get(key);
      if (!node) return;
      const path = node.path;
      if (arrow) {
        e.stopPropagation();
        if (node._animating) return;
        const filtering = !!state.explorer.filter.trim();
        if (state.explorer.expanded.has(path)) {
          if (filtering) {
            state.explorer.expanded.delete(path);
            renderExplorerTree();
          } else {
            node._animating = true;
            animateTreeCollapse(node, () => {
              node._animating = false;
              state.explorer.expanded.delete(path);
              renderExplorerTree();
            });
          }
        } else {
          const prevKeys = new Set([...document.querySelectorAll('#expTree .exp-row')].map((r) => r.dataset.key));
          state.explorer.expanded.add(path);
          renderExplorerTree();
          if (!filtering) animateTreeExpand(prevKeys);
          ensureChildren(node);
        }
        return;
      }
      state.explorer.selected = key;
      state.explorer.selectedPath = node.path;
      renderExplorerTree();
      renderPropsPane();
      if (state.explorer.tool && state.explorer.tool !== 'none') syncExplorerTool();
      const now = performance.now();
      const isDouble = state.explorer.lastClickPath === key && (now - state.explorer.lastClickTime) < 350;
      state.explorer.lastClickPath = isDouble ? '' : key;
      state.explorer.lastClickTime = isDouble ? 0 : now;
      if (isDouble && (SCRIPT_CLASSES.has(node.class) || SCRIPT_CONTAINERS.has(node.class))) {
        if (SCRIPT_CONTAINERS.has(node.class)) state.explorer.expanded.add(node.path);
        openScriptWindow(node);
      }
      renderExplorerHeader();
    });
    $('expTree').addEventListener('contextmenu', (e) => {
      const row = e.target.closest('.exp-row');
      if (!row) return;
      e.preventDefault();
      const key = row.dataset.key;
      const node = explorerByKey.get(key);
      state.explorer.selected = key;
      if (node) state.explorer.selectedPath = node.path;
      renderExplorerTree();
      renderPropsPane();
      showExplorerContextMenu(e.clientX, e.clientY, key);
    });
  }

  function buildExplorerVisibleRows() {
    const q = state.explorer.filter.trim().toLowerCase();
    if (!explorerFlat.length) return [];
    const visible = new Set();
    if (q) {
      const matches = (n) => n.name.toLowerCase().includes(q) || n.class.toLowerCase().includes(q);
      const matched = new Set();
      for (const n of explorerFlat) if (matches(n)) matched.add(n.path);
      for (const n of explorerFlat) {
        if (!matched.has(n.path)) continue;
        let cur = n;
        while (cur) { visible.add(cur.path); cur = cur.parentIdx >= 0 ? explorerFlat[cur.parentIdx] : null; }
        const addDesc = (entry) => { for (const ci of entry.children) { const c = explorerFlat[ci]; visible.add(c.path); addDesc(c); } };
        addDesc(n);
      }
    } else {
      const walk = (idx) => {
        const n = explorerFlat[idx];
        visible.add(n.path);
        if (!state.explorer.expanded.has(n.path)) return;
        for (const ci of n.children) walk(ci);
      };
      walk(0);
    }
    return explorerFlat.filter((n) => visible.has(n.path));
  }

  function renderExplorerHeader() {
    const countEl = $('expCount');
    if (!countEl) return;
    const live = $('expLive');
    if (host && !integ.bridgeOnline && !state.explorer.live) {
      countEl.textContent = '';
      if (live) live.innerHTML = '<span class="dot muted"></span><span>Not connected</span>';
      return;
    }
    countEl.textContent = formatInt(explorerFlat.length) + ' nodes';
    const age = Math.max(0, Math.floor((Date.now() - state.explorer.lastUpdated) / 1000));
    if (live) live.innerHTML = '<span class="dot green"></span><span>Live  •  updated ' + age + 's ago</span>';
  }

  const EXPLORER_TOOLS = [
    ['select', 'Select', 'cursor'],
    ['move', 'Move', 'move'],
    ['rotate', 'Rotate', 'rotate'],
    ['scale', 'Scale', 'scale'],
  ];

  function explorerToolHint() {
    const tool = state.explorer.tool || 'none';
    if (tool === 'none') return { text: 'Select a tool', icon: null };
    if (!integ.bridgeOnline) return { text: 'Launch Roblox to use tools', icon: 'plug' };
    if (tool === 'select') return { text: 'Click an object in the Roblox window to select it', icon: 'cursor' };
    if (state.explorer.toolHasTarget === false) return { text: 'Target is off-screen or has no transform - look at it in Roblox', icon: null };
    const names = {
      move: 'Drag an axis or the center in the Roblox window to move',
      rotate: 'Drag an X/Y/Z ring in the Roblox window to rotate',
      scale: 'Drag an axis in the Roblox window to scale',
    };
    return { text: names[tool] || 'Drag in the Roblox window', icon: tool };
  }

  function renderExplorerTools() {
    const root = $('expTools');
    if (!root) return;
    const active = state.explorer.tool || 'none';
    const hint = explorerToolHint();
    root.innerHTML = EXPLORER_TOOLS.map(([id, label, icon]) =>
      '<button class="tool-btn' + (active === id ? ' active' : '') + '" data-tool="' + id + '" title="' + esc(label) + '">' +
        si(icon) + '<span>' + label + '</span></button>'
    ).join('') +
      '<span class="tool-hint' + (active !== 'none' ? ' active' : '') + '">' + (hint.icon ? si(hint.icon) : '') + esc(hint.text) + '</span>';
  }

  function applyToolState(st) {
    if (!st || typeof st !== 'object') return;
    const exp = state.explorer;
    let changed = false;
    if (typeof st.hasTarget === 'boolean' && exp.toolHasTarget !== st.hasTarget) { exp.toolHasTarget = st.hasTarget; changed = true; }
    if (typeof st.onScreen === 'boolean' && exp.toolOnScreen !== st.onScreen) { exp.toolOnScreen = st.onScreen; changed = true; }
    const serial = Number(st.pickSerial || 0);
    if (serial && serial !== exp.toolPickSerial) {
      exp.toolPickSerial = serial;
      const full = String(st.pickedFullName || '');
      if (full) selectExplorerByFullName(full);
    }
    if (changed && state.view === 'explorer') renderExplorerTools();
  }

  async function syncExplorerTool() {
    if (!host || !integ.bridgeOnline) return;
    const exp = state.explorer;
    const tool = exp.tool && exp.tool !== 'none' ? exp.tool : 'none';
    const params = { tool };
    if (tool !== 'none') {
      const node = selectedExplorerNode();
      if (node) {
        params.path = node.pathArr || ['game'];
        params.indices = node.indexArr || [];
      }
    }
    try {
      const st = await bridgeCall('tools.set', params, 8000);
      applyToolState(st);
    } catch (_) {}
  }

  function startToolPolling() {
    if (!host || integ.timers.tools) return;
    integ.timers.tools = setInterval(toolPollTick, 350);
    toolPollTick();
  }

  function stopToolPolling() {
    if (integ.timers.tools) {
      clearInterval(integ.timers.tools);
      delete integ.timers.tools;
    }
  }

  async function toolPollTick() {
    const exp = state.explorer;
    if (!integ.bridgeOnline || !exp.tool || exp.tool === 'none') { stopToolPolling(); return; }
    if (exp.toolPollBusy) return;
    exp.toolPollBusy = true;
    try {
      const st = await bridgeCall('tools.poll', {}, 5000);
      if (exp.tool && exp.tool !== 'none') {
        applyToolState(st);
        if (exp.tool !== 'select' && exp.toolHasTarget && state.view === 'explorer') {
          const now = Date.now();
          if (now - (exp.lastToolPropsRefresh || 0) >= 750) {
            exp.lastToolPropsRefresh = now;
            const node = explorerByKey.get(exp.selected);
            if (node) refreshPropsSilently(node);
          }
        }
      }
    } catch (_) {} finally {
      exp.toolPollBusy = false;
    }
  }

  function setExplorerTool(tool) {
    const exp = state.explorer;
    let next = tool || 'none';
    if (next !== 'none' && host && !integ.bridgeOnline) {
      toast('Explorer', 'Launch Roblox to connect', 'error');
      next = 'none';
    }
    exp.tool = next;
    exp.toolHasTarget = true;
    exp.toolOnScreen = true;
    exp.lastToolPropsRefresh = 0;
    renderExplorerTools();
    if (host && integ.bridgeOnline) syncExplorerTool();
    if (next === 'none') stopToolPolling();
    else startToolPolling();
  }

  function selectExplorerByFullName(full) {
    let path = String(full || '');
    if (!path) return;
    if (!/^game(\.|$)/.test(path)) path = 'game.' + path.replace(/^\./, '');
    let entry = explorerByPath.get(path);
    if (!entry && /^game\./.test(path)) entry = explorerByPath.get('game.' + path.slice(5));
    if (!entry) return;
    state.explorer.selected = entry.key;
    state.explorer.selectedPath = entry.path;
    state.explorer.toolSelectedPath = entry.key;
    let cur = entry.parentIdx >= 0 ? explorerFlat[entry.parentIdx] : null;
    while (cur) {
      state.explorer.expanded.add(cur.path);
      cur = cur.parentIdx >= 0 ? explorerFlat[cur.parentIdx] : null;
    }
    state.explorer.expanded.add('game');
    state.explorer.filter = '';
    const searchEl = $('expSearch');
    if (searchEl) searchEl.value = '';
    if (state.view === 'explorer') {
      renderExplorerHeader();
      renderExplorerTree();
      renderPropsPane();
    }
  }

  function refreshPropsSilently(node) {
    if (!node || !state.explorer.live || !integ.bridgeOnline) return;
    const exp = state.explorer;
    if (exp.propsBusy === node.key) return;
    exp.propsBusy = node.key;
    bridgeCall('explorer.props', { path: node.pathArr || ['game'], indices: node.indexArr || [] }, 8000).then((res) => {
      if (exp.propsBusy === node.key) exp.propsBusy = '';
      state.explorer.propsCache.set(node.key, normalizeLiveProps(res));
      if (state.explorer.selected === node.key) renderPropsList();
      refreshFloatingPropertyWindows();
    }).catch(() => { if (exp.propsBusy === node.key) exp.propsBusy = ''; });
  }

  function renderExplorerTree() {
    const tree = $('expTree');
    if (!tree) return;
    const rows = buildExplorerVisibleRows();
    const q = state.explorer.filter.trim().toLowerCase();
    if (!rows.length) {
      const offline = host && !integ.bridgeOnline && !state.explorer.live;
      const msg = q ? 'No matching instances' : (offline ? 'Launch Roblox to inspect the game.' : 'No instances found');
      tree.innerHTML = '<div class="exp-empty-msg">' + esc(msg) + '</div>';
      return;
    }
    tree.innerHTML = rows.map((n) => {
      const hasChildren = n.children.length > 0 || n.childCount > 0;
      const expanded = q ? true : state.explorer.expanded.has(n.path);
      const selected = state.explorer.selected === n.key;
      return '<div class="exp-row' + (selected ? ' selected' : '') + '" data-key="' + esc(n.key) + '" data-path="' + esc(n.path) + '" style="padding-left:' + (n.depth * 15) + 'px">' +
        '<span class="exp-arrow' + (expanded ? ' open' : '') + '" style="visibility:' + (hasChildren ? 'visible' : 'hidden') + '"><i class="tri"></i></span>' +
        treeIconHtml(n.class) +
        '<span class="exp-name">' + esc(n.name) + '</span></div>';
    }).join('');
  }

  function isExplorerDescendant(entry, ancestorIdx) {
    let p = entry.parentIdx;
    while (p >= 0) {
      if (p === ancestorIdx) return true;
      p = explorerFlat[p].parentIdx;
    }
    return false;
  }

  function animateTreeCollapse(node, done) {
    const tree = $('expTree');
    const nodeIdx = explorerFlat.indexOf(node);
    if (!tree || nodeIdx < 0) { done(); return; }
    const leaves = [];
    for (const row of [...tree.querySelectorAll('.exp-row')]) {
      const entry = explorerByKey.get(row.dataset.key);
      if (!entry || entry === node || !isExplorerDescendant(entry, nodeIdx)) continue;
      leaves.push({ row, depth: entry.depth - node.depth });
    }
    if (!leaves.length) { done(); return; }
    let remaining = leaves.length;
    let finished = false;
    const finishAll = () => {
      if (finished) return;
      finished = true;
      done();
    };
    for (const { row, depth } of leaves) {
      const fromH = row.getBoundingClientRect().height || 28;
      const anim = row.animate(
        [{ height: fromH + 'px', opacity: 1 }, { height: '0px', opacity: 0 }],
        { duration: 210, delay: Math.min(30, Math.max(0, depth - 1) * 12), easing: 'cubic-bezier(.2,.75,.25,1)', fill: 'forwards' }
      );
      anim.onfinish = () => { if (--remaining <= 0) finishAll(); };
      anim.oncancel = () => { if (--remaining <= 0) finishAll(); };
    }
    setTimeout(finishAll, 360);
  }

  function animateTreeExpand(prevKeys) {
    const tree = $('expTree');
    if (!tree) return;
    if (state.explorer.filter.trim()) return;
    // Compositor-only animation (opacity + transform): animating row height
    // forces a layout reflow for every row every frame, which made expanding
    // parts with many children feel stuttery.
    let animated = 0;
    for (const row of [...tree.querySelectorAll('.exp-row')]) {
      if (prevKeys.has(row.dataset.key)) continue;
      const entry = explorerByKey.get(row.dataset.key);
      const depth = entry ? entry.depth : 0;
      const delay = Math.min(36, Math.max(0, depth - 1) * 8) + Math.min(24, Math.floor(animated / 12) * 4);
      row.animate(
        [{ opacity: 0, transform: 'translateX(-5px)' }, { opacity: 1, transform: 'translateX(0)' }],
        { duration: 170, delay, easing: 'cubic-bezier(.2,.75,.25,1)', fill: 'backwards' }
      );
      animated++;
      if (animated >= 180) break;
    }
  }

  function nodeBaseProps(node) {
    const overrides = state.explorer.propOverrides;
    const key = (name) => node.path + '|' + name;
    const getVal = (name, fallback) => (overrides[key(name)] !== undefined ? overrides[key(name)] : fallback);
    const props = [];
    const add = (name, fallback, kind) => {
      const v = getVal(name, fallback);
      props.push({ name, kind, value: v, text: String(v), display: String(v) });
    };
    // Data category
    add('Name', node.name, 1);
    props.push({ name: 'ClassName', kind: 0, value: node.class, text: node.class, display: node.class });
    props.push({ name: 'Parent', kind: 0, value: node.parentPath || '', text: node.parentPath || '', display: node.parentPath || 'nil' });
    add('Archivable', true, 3);
    props.push({ name: 'UniqueId', kind: 0, value: '0x' + (Math.abs(hashCode(node.path)) >>> 0).toString(16).padStart(8, '0'), text: '', display: '0x' + (Math.abs(hashCode(node.path)) >>> 0).toString(16).padStart(8, '0') });

    const cls = node.class;
    if (cls === 'Part' || cls === 'SpawnLocation') {
      add('Position', '0, 5, 0', 2);
      add('Size', cls === 'SpawnLocation' ? '12, 1, 12' : '4, 1, 2', 2);
      add('CFrame', '0, 5, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1', 2);
      add('Orientation', '0, 0, 0', 2);
      add('Anchored', true, 3);
      add('CanCollide', true, 3);
      add('CanTouch', true, 3);
      add('CanQuery', true, 3);
      add('Transparency', 0, 2);
      add('Color', '#A3A3A3', 1, true);
      add('Material', 'Plastic', 1);
      add('Reflectance', 0, 2);
      add('Massless', false, 3);
      add('Locked', false, 3);
      add('CastShadow', true, 3);
    } else if (cls === 'Model' || cls === 'Workspace' || cls === 'Folder' || cls === 'ReplicatedStorage' || cls === 'Players' || cls === 'StarterGui' || cls === 'StarterPlayer' || cls === 'Lighting' || cls === 'DataModel' || cls === 'SoundService' || cls === 'TextChatService' || cls === 'Backpack' || cls === 'PlayerGui' || cls === 'StarterCharacterScripts' || cls === 'StarterPlayerScripts' || cls === 'ScreenGui') {
      if (cls === 'Workspace' || cls === 'DataModel') {
        add('Gravity', 196.2, 2);
      }
      if (cls === 'Lighting') {
        add('Brightness', 2, 2);
        add('ClockTime', 14, 2);
        add('Ambient', '#808080', 1, true);
        add('OutdoorAmbient', '#808080', 1, true);
        add('FogEnd', 100000, 2);
        add('GlobalShadows', true, 3);
      }
      if (cls === 'ScreenGui') {
        add('Enabled', true, 3);
        add('ResetOnSpawn', true, 3);
        add('DisplayOrder', 0, 2);
      }
      if (cls !== 'DataModel') {
        add('Visible', true, 3);
      }
    } else if (cls === 'Camera') {
      add('FieldOfView', 70, 2);
      add('CameraType', 'Custom', 1);
      add('CFrame', '0, 5, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1', 2);
      add('Focus', '0, 0, 0', 2);
    } else if (cls === 'Player') {
      add('DisplayName', node.name, 1);
      add('UserId', node.name === 'LocalPlayer' ? 12185120736 : 90210443, 2);
      add('AccountAge', node.name === 'LocalPlayer' ? 482 : 120, 2);
      add('Team', '', 1);
      add('Neutral', true, 3);
    } else if (cls === 'Humanoid') {
      add('Health', 100, 2);
      add('MaxHealth', 100, 2);
      add('WalkSpeed', 16, 2);
      add('JumpPower', 50, 2);
      add('JumpHeight', 7.2, 2);
      add('AutoRotate', true, 3);
      add('PlatformStand', false, 3);
    } else if (SCRIPT_CLASSES.has(cls)) {
      add('Enabled', true, 3);
      add('Disabled', false, 3);
      add('RunContext', 'Legacy', 1);
    } else if (cls === 'RemoteEvent') {
      // only the shared Data properties apply
    } else if (cls === 'Frame') {
      add('Position', '0, 0, 0, 0', 2);
      add('Size', '0, 200, 0, 80', 2);
      add('Visible', true, 3);
      add('BackgroundColor3', '#191A1F', 1, true);
      add('BackgroundTransparency', 0, 2);
      add('BorderSizePixel', 0, 2);
      add('ZIndex', 1, 2);
    } else if (cls === 'Atmosphere' || cls === 'BloomEffect') {
      add('Enabled', true, 3);
      add('Intensity', 0.3, 2);
    }
    return props;
  }

  function normalizeLiveProps(res) {
    const list = (res && Array.isArray(res.props)) ? res.props : [];
    const props = [];
    for (const item of list) {
      if (!item || !item.name) continue;
      const name = String(item.name);
      const kindName = String(item.kind || '');
      let kind = 0;
      let value = item.value;
      let display = item.text != null ? String(item.text) : String(item.value == null ? '' : item.value);
      if (kindName === 'boolean') { kind = 3; value = !!item.value; display = value ? 'true' : 'false'; }
      else if (kindName === 'number') { kind = 2; value = Number(item.value); }
      else if (kindName === 'string') { kind = 1; value = item.value == null ? '' : String(item.value); }
      else if (kindName === 'Color3') { kind = 1; value = display; }
      else { kind = 0; if (item.value != null) value = item.value; }
      props.push({ name, kind, type: kindName, value, text: display, display });
    }
    return props;
  }

  function nodeProps(node) {
    if (!state.explorer.live) return nodeBaseProps(node);
    const cached = state.explorer.propsCache.get(node.key);
    return cached || null;
  }

  function ensureProps(node, force) {
    if (!node || !state.explorer.live || !integ.bridgeOnline) return;
    const key = node.key;
    if (!force && (state.explorer.propsCache.has(key) || state.explorer.propsLoading.has(key) || state.explorer.propsFailed.has(key))) return;
    state.explorer.propsLoading.add(key);
    state.explorer.propsFailed.delete(key);
    const pathArr = node.pathArr || ['game'];
    bridgeCall('explorer.props', { path: pathArr, indices: node.indexArr || [] }, 30000).then((res) => {
      state.explorer.propsLoading.delete(key);
      state.explorer.propsCache.set(key, normalizeLiveProps(res));
      if (state.explorer.selected === key) renderPropsList();
      refreshFloatingPropertyWindows();
    }).catch(() => {
      state.explorer.propsLoading.delete(key);
      state.explorer.propsFailed.add(key);
      if (state.explorer.selected === key) renderPropsList();
      refreshFloatingPropertyWindows();
    });
  }

  function propExprFor(node, name, value) {
    const props = (state.explorer.propsCache.get(node.key) || []);
    const p = props.find((x) => x.name === name);
    if (p && p.kind === 3) return value ? 'true' : 'false';
    if (p && p.type === 'Color3') {
      const hex = String(value).trim();
      if (isHexColor(hex)) return 'Color3.fromRGB(' + hexToRgb(hex).join(', ') + ')';
      return hex;
    }
    if (p && p.type === 'number') {
      const raw = String(value).trim();
      const num = Number(raw);
      if (raw !== '' && Number.isFinite(num)) return String(num);
      return raw;
    }
    if (p && p.type === 'string') return JSON.stringify(String(value));
    return String(value);
  }

  function hashCode(s) {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    return h;
  }

  function categoryOfProp(name) {
    const has = (n) => name.includes(n);
    if (name === 'Name' || name === 'ClassName' || name === 'Parent' || name === 'Archivable' || name === 'UniqueId') return 'Data';
    if (has('CFrame') || name === 'Position' || name === 'Size' || name === 'Orientation' || name === 'Rotation' || name === 'Scale' || has('Pivot') || has('Velocity') || has('Assembly') || has('Vector')) return 'Transform';
    if (has('Transparency') || has('Color') || name === 'Material' || has('Texture') || has('Mesh') || name === 'Font' || has('Text') || has('Image') || has('Background') || name === 'Visible' || name === 'ZIndex' || name === 'Anchor' || name === 'CanCollide' || name === 'BrickColor' || name === 'Enabled' || name === 'Reflectance') return 'Appearance';
    return 'Behavior';
  }

  function isHexColor(s) {
    return /^#[0-9a-fA-F]{6}$/.test(s || '');
  }

  function renderPropsPane() {
    const pane = $('expProps');
    if (!pane) return;
    if (!state.explorer.propsOpen) {
      pane.style.display = 'none';
      return;
    }
    pane.style.display = 'flex';
    const node = selectedExplorerNode();
    if (!node) { pane.innerHTML = ''; return; }
    pane.innerHTML =
      '<div class="props-head">' +
        '<div class="props-name" title="' + esc(node.name) + '">' + esc(node.name) + '</div>' +
        '<div class="props-class">' + esc(node.class) + '</div>' +
        '<button class="props-close" title="Close">' + ICONS.close + '</button>' +
      '</div>' +
      '<div class="props-filter-wrap"><input class="input" id="propsPaneFilter" placeholder="Filter Properties" value="' + esc(state.explorer.propsFilter) + '" spellcheck="false"></div>' +
      '<div class="props-scroll" id="propsList"></div>';
    pane.querySelector('.props-close').addEventListener('click', () => {
      state.explorer.propsOpen = false;
      renderPropsPane();
    });
    const filter = pane.querySelector('#propsPaneFilter');
    filter.addEventListener('input', () => { state.explorer.propsFilter = filter.value; renderPropsList(); });
    renderPropsList();
  }

  function renderPropsList() {
    const list = $('propsList');
    if (!list) return;
    const node = selectedExplorerNode();
    if (!node) { list.innerHTML = ''; return; }
    const q = state.explorer.propsFilter.trim().toLowerCase();
    const props = nodeProps(node);
    if (!props) {
      ensureProps(node);
      list.innerHTML = '<div class="props-empty">' + (state.explorer.propsFailed.has(node.key) ? 'Could not load properties' : 'Loading properties...') + '</div>';
      return;
    }
    const cats = ['Appearance', 'Data', 'Transform', 'Behavior'];
    let html = '';
    let shown = 0;
    for (const cat of cats) {
      const rows = props.filter((p) => categoryOfProp(p.name) === cat && (!q || p.name.toLowerCase().includes(q) || String(p.value).toLowerCase().includes(q)));
      if (!rows.length) continue;
      shown += rows.length;
      const collapsed = state.explorer.collapsedCats.has(cat);
      html += '<div class="prop-cat' + (collapsed ? '' : ' open') + '" data-pcat="' + cat + '"><i class="tri"></i>' + cat + '</div>';
      if (collapsed) continue;
      for (const p of rows) {
        const editKey = node.key + '|' + p.name;
        const editing = state.explorer.editing === editKey;
        const editable = p.kind !== 0 && p.name !== 'ClassName' && p.name !== 'UniqueId';
        html += '<div class="prop-row' + (editable ? ' editable' : '') + '">' +
          '<span class="pname" title="' + esc(p.name) + '">' + esc(p.name) + '</span>';
        if (p.kind === 3) {
          html += '<button class="toggle' + (p.value ? ' on' : '') + '" data-proptoggle="' + esc(p.name) + '"></button>';
        } else if (editing) {
          html += '<input class="prop-edit" id="propEditInput" data-propedit="' + esc(p.name) + '" value="' + esc(String(p.value)) + '" spellcheck="false">';
        } else if (editable) {
          const swatch = isHexColor(String(p.display)) ? '<span class="prop-swatch" style="background:' + esc(p.display) + '" data-propcolor="' + esc(p.name) + '" data-colorval="' + esc(p.display) + '"></span>' : '';
          html += '<span class="pval" data-propeditstart="' + esc(p.name) + '">' + swatch + '<span>' + esc(p.display) + '</span></span>';
        } else {
          html += '<span class="pval static" title="' + esc(p.display) + '">' + esc(p.display) + '</span>';
        }
        html += '</div>';
      }
    }
    if (shown === 0) html = '<div class="props-empty">' + (props.length === 0 ? 'No readable properties' : 'No matching properties') + '</div>';
    list.innerHTML = html;

    // focus active editor
    const input = list.querySelector('#propEditInput');
    if (input) {
      input.focus();
      input.select();
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { commitPropEdit(node, input.dataset.propedit, input.value); }
        else if (e.key === 'Escape') { state.explorer.editing = null; renderPropsList(); }
      });
      input.addEventListener('blur', () => {
        if (state.explorer.editing) {
          const name = input.dataset.propedit;
          const val = input.value;
          setTimeout(() => {
            if (state.explorer.editing && !document.querySelector('#propEditInput')) return;
            state.explorer.editing = null;
            commitPropEdit(node, name, val, true);
          }, 0);
        }
      });
    }
  }

  function commitPropEdit(node, name, value, fromBlur) {
    state.explorer.editing = null;
    if (name === 'ClassName' || name === 'UniqueId') { renderPropsList(); return; }
    if (state.explorer.live) {
      if (!integ.bridgeOnline) {
        toast('Explorer', 'Launch Roblox to connect', 'error');
        renderPropsList();
        return;
      }
      const expr = propExprFor(node, name, value);
      bridgeCall('explorer.setprop', { path: node.pathArr || ['game'], indices: node.indexArr || [], name, expr }, 20000).then(() => {
        toast('Explorer', 'Updated ' + name);
        if (name === 'Name') {
          refreshExplorerTree({ toast: false });
        } else {
          state.explorer.propsCache.delete(node.key);
          state.explorer.propsLoading.delete(node.key);
          state.explorer.propsFailed.delete(node.key);
          const cur = explorerByKey.get(node.key);
          if (cur) ensureProps(cur, true);
          if (state.explorer.selected === node.key) renderPropsPane();
          else renderPropsList();
          refreshFloatingPropertyWindows();
        }
      }).catch((e) => {
        toast('Explorer', (e && e.message) || ('Could not update ' + name), 'error');
        renderPropsList();
        refreshFloatingPropertyWindows();
      });
      return;
    }
    state.explorer.propOverrides[node.key + '|' + name] = value;
    toast('Explorer', 'Updated ' + name);
    renderPropsList();
  }

  function initExplorerDelegation() {
    const root = $('view-explorer');
    root.addEventListener('click', (e) => {
      const cat = e.target.closest('[data-pcat]');
      if (cat) {
        const name = cat.dataset.pcat;
        if (state.explorer.collapsedCats.has(name)) state.explorer.collapsedCats.delete(name);
        else state.explorer.collapsedCats.add(name);
        renderPropsList();
        return;
      }
      const swatch = e.target.closest('[data-propcolor]');
      if (swatch) {
        e.stopPropagation();
        openColorPopup(swatch, swatch.dataset.propcolor, swatch.dataset.colorval);
        return;
      }
      const toggle = e.target.closest('[data-proptoggle]');
      if (toggle) {
        const node = selectedExplorerNode();
        if (!node) return;
        const name = toggle.dataset.proptoggle;
        const key = node.key + '|' + name;
        const props = nodeProps(node) || [];
        const p = props.find((x) => x.name === name);
        const next = !(p ? p.value : false);
        if (state.explorer.live) {
          if (!integ.bridgeOnline) { toast('Explorer', 'Launch Roblox to connect', 'error'); return; }
          bridgeCall('explorer.setprop', { path: node.pathArr || ['game'], indices: node.indexArr || [], name, expr: next ? 'true' : 'false' }, 20000).then(() => {
            if (p) { p.value = next; p.display = next ? 'true' : 'false'; p.text = p.display; }
            toast('Explorer', 'Updated ' + name);
            renderPropsList();
            refreshFloatingPropertyWindows();
          }).catch((err) => toast('Explorer', (err && err.message) || ('Could not update ' + name), 'error'));
          return;
        }
        state.explorer.propOverrides[key] = next;
        toast('Explorer', 'Updated ' + name);
        renderPropsList();
        return;
      }
      const val = e.target.closest('[data-propeditstart]');
      if (val) {
        const node = selectedExplorerNode();
        if (!node) return;
        state.explorer.editing = node.key + '|' + val.dataset.propeditstart;
        renderPropsList();
        return;
      }
    });
  }

  function openColorPopup(anchor, propName, value) {
    closeMenus();
    const popup = document.createElement('div');
    popup.className = 'color-popup';
    popup.innerHTML = '<h4>' + esc(propName) + '</h4>' +
      '<input type="color" value="' + esc(value) + '">' +
      '<div class="hex-row"><input type="text" value="' + esc(value) + '" spellcheck="false"></div>' +
      '<div class="btn-row"><button data-ccancel>Cancel</button><button class="primary" data-capply>Apply</button></div>';
    $('floatingLayer').appendChild(popup);
    const rect = anchor.getBoundingClientRect();
    popup.style.left = Math.min(window.innerWidth - 252, Math.max(8, rect.left)) + 'px';
    popup.style.top = Math.min(window.innerHeight - 190, rect.bottom + 6) + 'px';
    const colorInput = popup.querySelector('input[type=color]');
    const hexInput = popup.querySelector('.hex-row input');
    colorInput.addEventListener('input', () => { hexInput.value = colorInput.value.toUpperCase(); });
    hexInput.addEventListener('input', () => { if (/^#[0-9a-fA-F]{6}$/.test(hexInput.value)) colorInput.value = hexInput.value; });
    popup.querySelector('[data-ccancel]').addEventListener('click', () => closeMenus());
    popup.querySelector('[data-capply]').addEventListener('click', () => {
      const node = selectedExplorerNode();
      if (!node) { closeMenus(); return; }
      const hex = colorInput.value.toUpperCase();
      const rgb = hexToRgb(colorInput.value);
      closeMenus();
      if (state.explorer.live) {
        if (!integ.bridgeOnline) { toast('Explorer', 'Launch Roblox to connect', 'error'); return; }
        bridgeCall('explorer.setprop', { path: node.pathArr || ['game'], indices: node.indexArr || [], name: propName, expr: 'Color3.fromRGB(' + rgb.join(', ') + ')' }, 20000).then(() => {
          toast('Explorer', 'Updated ' + propName);
          state.explorer.propsCache.delete(node.key);
          state.explorer.propsLoading.delete(node.key);
          state.explorer.propsFailed.delete(node.key);
          const cur = explorerByKey.get(node.key);
          if (cur) ensureProps(cur, true);
          if (state.explorer.selected === node.key) renderPropsPane();
          refreshFloatingPropertyWindows();
        }).catch((err) => toast('Explorer', (err && err.message) || ('Could not update ' + propName), 'error'));
        return;
      }
      state.explorer.propOverrides[node.key + '|' + propName] = hex;
      addLog('INFO', 'Explorer', 'Color3.fromRGB(' + rgb.join(', ') + ') applied to ' + propName);
      toast('Explorer', 'Updated ' + propName);
      renderPropsList();
      refreshFloatingPropertyWindows();
    });
    state.openMenu = popup;
  }

  function hexToRgb(hex) {
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
    if (!m) return [0, 0, 0];
    return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
  }

  function showExplorerContextMenu(x, y, key) {
    closeMenus();
    const node = explorerByKey.get(key);
    if (!node) return;
    const menu = document.createElement('div');
    menu.className = 'ctx-menu';
    const items = [];
    items.push({ label: 'Properties', icon: ICONS.settings, action: () => openPropertyWindow(node) });
    if (SCRIPT_CLASSES.has(node.class) || SCRIPT_CONTAINERS.has(node.class)) {
      items.push({ label: 'Decompile', icon: ICONS.browse, action: () => openScriptWindow(node) });
    }
    items.push({ sep: true });
    items.push({ label: 'Copy path', icon: ICONS.copy, action: () => copyText(node.path, 'Explorer', 'Copied path') });
    items.push({ label: 'Copy name', icon: ICONS.copy, action: () => copyText(node.name, 'Explorer', 'Copied name') });
    items.push({ label: 'Copy class', icon: ICONS.copy, action: () => copyText(node.class, 'Explorer', 'Copied class') });
    if (node.parentIdx >= 0) {
      items.push({ sep: true });
      items.push({ label: 'Delete', icon: ICONS.close, danger: true, action: () => deleteExplorerNode(node) });
    }
    for (const item of items) {
      if (item.sep) { const s = document.createElement('div'); s.className = 'ctx-sep'; menu.appendChild(s); continue; }
      const el = document.createElement('div');
      el.className = 'ctx-item' + (item.danger ? ' danger' : '');
      el.innerHTML = (item.icon || '') + '<span>' + esc(item.label) + '</span>';
      el.addEventListener('click', () => { closeMenus(); item.action(); });
      menu.appendChild(el);
    }
    $('floatingLayer').appendChild(menu);
    menu.style.left = Math.min(window.innerWidth - menu.offsetWidth - 8, x) + 'px';
    menu.style.top = Math.min(window.innerHeight - menu.offsetHeight - 8, y) + 'px';
    state.openMenu = menu;
  }

  function deleteExplorerNode(node) {
    const parentKey = 'k' + node.indexArr.slice(0, -1).join('.');
    const afterDelete = () => {
      state.explorer.deleted.add(node.key);
      state.explorer.propsCache.delete(node.key);
      state.explorer.propsLoading.delete(node.key);
      state.explorer.propsFailed.delete(node.key);
      buildExplorerFlat();
      const parent = explorerByKey.get(parentKey) || explorerFlat[0];
      state.explorer.selected = parent ? parent.key : (explorerFlat[0] ? explorerFlat[0].key : '');
      state.explorer.selectedPath = parent ? parent.path : (explorerFlat[0] ? explorerFlat[0].path : '');
      toast('Explorer', 'Deleted ' + node.name);
      renderExplorer();
    };
    if (state.explorer.live) {
      if (!integ.bridgeOnline) { toast('Explorer', 'Launch Roblox to connect', 'error'); return; }
      bridgeCall('explorer.delete', { path: node.pathArr || ['game'], indices: node.indexArr || [] }, 20000).then(afterDelete)
        .catch((e) => toast('Explorer', (e && e.message) || ('Could not delete ' + node.name), 'error'));
      return;
    }
    afterDelete();
  }

  function renderExplorer() {
    buildExplorerFlat();
    ensureExplorerSelection();
    renderExplorerHeader();
    renderExplorerTools();
    renderExplorerTree();
    renderPropsPane();
  }

  // -----------------------------------------------------------------------
  // Floating windows (script viewer, properties, saveinstance progress)
  // -----------------------------------------------------------------------
  function createFloatingWindow(opts) {
    const layer = $('floatingLayer');
    const id = 'fw' + state.nextWindowId++;
    const maxW = Math.max(360, window.innerWidth - 80);
    const maxH = Math.max(260, window.innerHeight - 80);
    const width = Math.min(opts.width || 780, maxW);
    const height = Math.min(opts.height || 560, maxH);
    const offset = (state.windows.length % 5) * 26;
    const pos = opts.pos || {
      x: Math.max(10, (window.innerWidth - width) / 2 - 90 + offset),
      y: Math.max(10, (window.innerHeight - height) / 2 - 20 + offset),
    };
    const win = {
      id, title: opts.title, subtitle: opts.subtitle || '', iconHtml: opts.iconHtml || '',
      x: pos.x, y: pos.y, width, height, z: ++state.zCounter,
      bodyHtml: opts.bodyHtml || '',
      onClose: opts.onClose || null,
      onReady: opts.onReady || null,
      data: opts.data || {},
    };
    state.windows.push(win);

    const el = document.createElement('div');
    el.className = 'float-window';
    el.id = id;
    el.style.left = win.x + 'px';
    el.style.top = win.y + 'px';
    el.style.width = win.width + 'px';
    el.style.height = win.height + 'px';
    el.style.zIndex = win.z;
    el.innerHTML =
      '<div class="float-header">' +
        '<span class="ficon">' + (win.iconHtml || LUA_LOGO_SVG) + '</span>' +
        '<div class="float-title-wrap"><div class="float-title">' + esc(win.title) + '</div>' +
        (win.subtitle ? '<div class="float-subtitle">' + esc(win.subtitle) + '</div>' : '') + '</div>' +
        '<button class="float-close" title="Close">' + ICONS.close + '</button>' +
      '</div>' + win.bodyHtml + '<div class="float-resize" title="Resize"></div>';
    layer.appendChild(el);

    el.addEventListener('mousedown', () => {
      win.z = ++state.zCounter;
      el.style.zIndex = win.z;
    });
    el.querySelector('.float-close').addEventListener('click', () => closeFloatingWindow(id));
    const header = el.querySelector('.float-header');
    header.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || e.target.closest('button')) return;
      e.preventDefault();
      const startX = e.clientX, startY = e.clientY, origX = win.x, origY = win.y;
      const onMove = (ev) => {
        win.x = Math.max(-win.width + 90, Math.min(window.innerWidth - 90, origX + ev.clientX - startX));
        win.y = Math.max(0, Math.min(window.innerHeight - 44, origY + ev.clientY - startY));
        el.style.left = win.x + 'px';
        el.style.top = win.y + 'px';
      };
      const onUp = () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });
    const resizeGrip = el.querySelector('.float-resize');
    resizeGrip.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      const startX = e.clientX, startY = e.clientY, origW = win.width, origH = win.height;
      const onMove = (ev) => {
        win.width = Math.max(320, Math.min(window.innerWidth - win.x - 4, origW + ev.clientX - startX));
        win.height = Math.max(180, Math.min(window.innerHeight - win.y - 4, origH + ev.clientY - startY));
        el.style.width = win.width + 'px';
        el.style.height = win.height + 'px';
        if (win.monacoCtrl) win.monacoCtrl.layout();
      };
      const onUp = () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });
    if (win.onReady) win.onReady(el, win);
    return win;
  }

  function closeFloatingWindow(id) {
    const idx = state.windows.findIndex((w) => w.id === id);
    if (idx < 0) return;
    const win = state.windows[idx];
    if (win.onClose) { try { win.onClose(win); } catch (_) {} }
    state.windows.splice(idx, 1);
    const el = $(id);
    if (el) el.remove();
  }

  function buildLocalScriptFallback(node) {
    let source = D.decompiledScripts[node.class] || ('-- Decompiled with Tovek\n-- ' + node.class + ' (' + node.path + ')\n\nprint("decompiled placeholder")\n');
    if (SCRIPT_CONTAINERS.has(node.class)) {
      const rows = explorerFlat.filter((n) => n.path.startsWith(node.path + '.') && SCRIPT_CLASSES.has(n.class));
      source = '-- Decompiled with Tovek\n-- ' + node.class + ' container: ' + node.path + '\n\n' +
        (rows.length ? rows.map((n) => '-- ' + n.name + ' (' + n.class + ')\nlocal ' + n.name.replace(/[^A-Za-z0-9_]/g, '_') + ' = function()\n\t-- decompiled source unavailable in demo data\nend\n').join('\n') : '-- No scripts found in this container.\n');
    } else if (node.name === 'MainScript') source = D.decompiledScripts.Script;
    else if (node.name === 'LocalScript') source = D.decompiledScripts.LocalScript;
    else if (node.name === 'Config' || node.name === 'Utils' || node.name === 'DoorScript') source = D.decompiledScripts.ModuleScript;
    return source;
  }

  async function resolveLiveScriptSource(node, isContainer) {
    if (isContainer) {
      const parts = ['-- Decompiled with Tovek', '-- ' + node.class + ' container: ' + node.path, ''];
      const res = await bridgeCall('explorer.tree', { path: node.pathArr || ['game'], depth: 3, max_children: 120 }, 30000);
      const tree = res && res.tree ? res.tree : null;
      const scripts = [];
      const baseArr = (node.pathArr || ['game']).slice();
      const walk = (n, arr) => {
        if (!n) return;
        if (SCRIPT_CLASSES.has(n.class)) { scripts.push({ pathArr: arr, name: String(n.name || ''), class: String(n.class || '') }); return; }
        if (Array.isArray(n.children)) n.children.forEach((c) => walk(c, arr.concat(String(c.name))));
      };
      if (tree && Array.isArray(tree.children)) tree.children.forEach((c) => walk(c, baseArr.concat(String(c.name))));
      if (!scripts.length) {
        parts.push('-- No scripts found in this container.');
        return { source: parts.join('\n'), truncated: false };
      }
      let truncated = false;
      for (const sc of scripts.slice(0, 12)) {
        parts.push('-- ' + sc.name + ' (' + sc.class + ')');
        try {
          const r = await bridgeCall('explorer.decompile', { path: sc.pathArr, max_chars: 120000 }, 60000);
          parts.push(String((r && r.source) || '-- (empty)'));
          if (r && r.truncated) truncated = true;
        } catch (e) {
          parts.push('-- failed: ' + ((e && e.message) || 'error'));
        }
        parts.push('');
      }
      if (scripts.length > 12) parts.push('-- ... ' + (scripts.length - 12) + ' more scripts not shown');
      return { source: parts.join('\n'), truncated };
    }
    const r = await bridgeCall('explorer.decompile', { path: node.pathArr || ['game'], max_chars: 250000 }, 60000);
    return { source: String((r && r.source) || '-- (empty)'), truncated: !!(r && r.truncated) };
  }

  function updateScriptWindowText(win, source, truncated) {
    if (!win || !state.windows.includes(win)) return;
    win.data.source = source;
    if (win.monacoCtrl) { try { win.monacoCtrl.setValue(source); } catch (_) {} }
    const el = $(win.id);
    if (!el) return;
    const linesEl = el.querySelector('[data-script-lines]');
    if (linesEl) linesEl.textContent = source.split('\n').length + ' lines' + (truncated ? ' (truncated)' : '');
  }

  function openScriptWindow(node) {
    const title = (node.name || node.class) + '.lua';
    const isContainer = SCRIPT_CONTAINERS.has(node.class);
    const bridgeReady = integ.bridgeOnline && state.explorer.live;
    let initial;
    if (bridgeReady) initial = '-- Decompiling ' + node.path + ' ...\n';
    else if (state.explorer.live) initial = '-- Orion bridge is offline. Launch Roblox to decompile this script.\n';
    else initial = buildLocalScriptFallback(node);
    const win = createFloatingWindow({
      title, subtitle: 'Decompiled Script', iconHtml: LUA_LOGO_SVG, width: 780, height: 560,
      bodyHtml:
        '<div class="float-toolbar"><button class="browser-btn" data-script-copy>Copy</button>' +
        '<button class="browser-btn" data-script-save>Save</button>' +
        '<span class="lines" data-script-lines>' + (initial.split('\n').length) + ' lines</span></div>' +
        '<div class="float-body"><div class="float-editor"><div class="float-editor-monaco"></div></div></div>',
      data: { source: initial, title },
      onReady: (el, w) => {
        el.querySelector('[data-script-copy]').addEventListener('click', () => {
          copyText(w.data.source || '', 'Script', 'Copied ' + w.data.title);
        });
        el.querySelector('[data-script-save]').addEventListener('click', () => {
          post({ type: 'file:save', name: w.data.title, content: w.data.source || '' });
        });
        if (!window.OrionMonaco) return;
        const mountEl = el.querySelector('.float-editor-monaco');
        window.OrionMonaco.mount(mountEl, { value: w.data.source || '', readOnly: true, language: 'lua' }).then((ctrl) => {
          w.monacoCtrl = ctrl;
          if (state.windows.includes(w)) { ctrl.layout(); ctrl.setValue(w.data.source || ''); }
          else ctrl.dispose();
        });
      },
      onClose: (w) => { if (w.monacoCtrl) { try { w.monacoCtrl.dispose(); } catch (_) {} } },
    });
    if (bridgeReady) {
      resolveLiveScriptSource(node, isContainer).then((res) => {
        updateScriptWindowText(win, res.source, res.truncated);
      }).catch((e) => {
        const msg = '-- Decompile failed\n-- ' + ((e && e.message) || 'Unknown error') + '\n';
        updateScriptWindowText(win, msg, false);
        toast('Explorer', (e && e.message) || 'Decompile failed', 'error');
      });
    }
    return win;
  }

  function openPropertyWindow(node) {
    const win = createFloatingWindow({
      title: node.name, subtitle: 'Properties  •  ' + node.class,
      iconHtml: treeIconHtml(node.class, true),
      width: 420, height: 500,
      bodyHtml: '<div class="float-body float-pad" style="padding:12px 14px;gap:8px;display:flex;flex-direction:column">' +
        '<input class="input" data-fpropfilter placeholder="Filter properties..." style="height:28px" spellcheck="false">' +
        '<div data-fproplist style="flex:1 1 auto;min-height:0;overflow-y:auto"></div></div>',
      data: { key: node.key },
      onReady: (el, w) => {
        const input = el.querySelector('[data-fpropfilter]');
        const list = el.querySelector('[data-fproplist]');
        w.propFilter = '';
        const render = () => {
          const cur = explorerByKey.get(w.data.key);
          if (!cur) { list.innerHTML = '<div class="props-empty">Instance is no longer available</div>'; return; }
          const q = (w.propFilter || '').trim().toLowerCase();
          const allProps = nodeProps(cur);
          if (!allProps) {
            ensureProps(cur);
            list.innerHTML = '<div class="props-empty">' + (state.explorer.propsFailed.has(cur.key) ? 'Could not load properties' : 'Loading properties...') + '</div>';
            return;
          }
          const props = allProps.filter((p) => !q || p.name.toLowerCase().includes(q) || String(p.value).toLowerCase().includes(q));
          if (!props.length) { list.innerHTML = '<div class="props-empty">No matching properties</div>'; return; }
          list.innerHTML = props.map((p) => {
            const editable = p.kind !== 0 && p.name !== 'ClassName' && p.name !== 'UniqueId';
            let valueHtml;
            if (p.kind === 3)
              valueHtml = '<button class="toggle mini' + (p.value ? ' on' : '') + '" data-fproptoggle="' + esc(p.name) + '" style="width:32px;height:19px"></button>';
            else
              valueHtml = '<span class="pval' + (editable ? '' : ' static') + '" style="flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;' + (editable ? 'cursor:pointer' : '') + '" data-fpropedit="' + esc(p.name) + '">' + (isHexColor(String(p.display)) ? '<span class="prop-swatch" style="background:' + esc(p.display) + '"></span>' : '') + esc(p.display) + '</span>';
            return '<div class="prop-row" style="height:28px"><span class="pname">' + esc(p.name) + '</span>' + valueHtml + '</div>';
          }).join('');
          list.querySelectorAll('[data-fproptoggle]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const c = explorerByKey.get(w.data.key);
              if (!c) return;
              const name = btn.dataset.fproptoggle;
              const props2 = nodeProps(c) || [];
              const p = props2.find((x) => x.name === name);
              const next = !(p ? p.value : false);
              if (state.explorer.live) {
                if (!integ.bridgeOnline) { toast('Explorer', 'Launch Roblox to connect', 'error'); return; }
                bridgeCall('explorer.setprop', { path: c.pathArr || ['game'], indices: c.indexArr || [], name, expr: next ? 'true' : 'false' }, 20000).then(() => {
                  if (p) { p.value = next; p.display = next ? 'true' : 'false'; p.text = p.display; }
                  toast('Explorer', 'Updated ' + name);
                  render();
                  if (state.explorer.selected === c.key) renderPropsList();
                }).catch((err) => toast('Explorer', (err && err.message) || ('Could not update ' + name), 'error'));
                return;
              }
              state.explorer.propOverrides[c.key + '|' + name] = next;
              toast('Explorer', 'Updated ' + name);
              render(); renderPropsList();
            });
          });
          list.querySelectorAll('[data-fpropedit]').forEach((elVal) => {
            elVal.addEventListener('click', () => {
              const c = explorerByKey.get(w.data.key);
              if (!c) return;
              const props2 = nodeProps(c) || [];
              const p = props2.find((x) => x.name === elVal.dataset.fpropedit);
              if (!p || p.kind === 0 || p.name === 'ClassName' || p.name === 'UniqueId') return;
              const inputEl = document.createElement('input');
              inputEl.className = 'prop-edit';
              inputEl.value = String(p.value);
              inputEl.style.cssText = 'flex:1 1 auto;min-width:0;height:22px';
              elVal.replaceWith(inputEl);
              inputEl.focus(); inputEl.select();
              let finished = false;
              const commit = () => {
                if (finished) return;
                finished = true;
                const value = inputEl.value;
                if (state.explorer.live) {
                  if (!integ.bridgeOnline) { toast('Explorer', 'Launch Roblox to connect', 'error'); render(); return; }
                  const expr = propExprFor(c, p.name, value);
                  bridgeCall('explorer.setprop', { path: c.pathArr || ['game'], indices: c.indexArr || [], name: p.name, expr }, 20000).then(() => {
                    toast('Explorer', 'Updated ' + p.name);
                    if (p.name === 'Name') {
                      refreshExplorerTree({ toast: false });
                    } else {
                      state.explorer.propsCache.delete(c.key);
                      state.explorer.propsLoading.delete(c.key);
                      state.explorer.propsFailed.delete(c.key);
                      ensureProps(c, true);
                      if (state.explorer.selected === c.key) renderPropsPane();
                    }
                    render();
                  }).catch((err) => {
                    toast('Explorer', (err && err.message) || ('Could not update ' + p.name), 'error');
                    render();
                  });
                  return;
                }
                state.explorer.propOverrides[c.key + '|' + p.name] = value;
                toast('Explorer', 'Updated ' + p.name);
                render(); renderPropsList();
              };
              inputEl.addEventListener('keydown', (ev) => {
                if (ev.key === 'Enter') { ev.preventDefault(); commit(); }
                else if (ev.key === 'Escape') { finished = true; render(); }
              });
              inputEl.addEventListener('blur', commit);
            });
          });
        };
        input.addEventListener('input', () => { w.propFilter = input.value; render(); });
        w.rerenderProps = render;
        render();
      },
    });
    win.data.path = node.path;
    return win;
  }

  function refreshFloatingPropertyWindows() {
    for (const w of state.windows) {
      if (w && w.rerenderProps) { try { w.rerenderProps(); } catch (_) {} }
    }
  }

  function openSaveInstanceWindow() {
    if (state.saveProgressTimer) { clearInterval(state.saveProgressTimer); state.saveProgressTimer = null; }
    // remove existing save progress window if any
    for (const w of state.windows.slice()) if (w.isSaveProgress) closeFloatingWindow(w.id);
    const selfInfo = integ.self || state.selfInfo || {};
    const win = createFloatingWindow({
      title: 'ORION SAVE INSTANCE', subtitle: selfInfo.placeId ? ('Saving place ' + selfInfo.placeId) : 'Saving place', iconHtml: ICONS.save,
      width: 420, height: 190,
      bodyHtml: '<div class="float-body float-pad">' +
        '<div class="save-progress-line" data-saveline>Saving Workspace (0%)...</div>' +
        '<div class="progress-track"><div class="progress-fill" data-savefill style="width:0%"></div></div>' +
        '<div style="display:flex;justify-content:flex-end;margin-top:6px"><button class="browser-btn" data-savecancel>Cancel</button></div></div>',
      onReady: (el, w) => {
        let pct = 0;
        const line = el.querySelector('[data-saveline]');
        const fill = el.querySelector('[data-savefill]');
        el.querySelector('[data-savecancel]').addEventListener('click', () => {
          if (state.saveProgressTimer) { clearInterval(state.saveProgressTimer); state.saveProgressTimer = null; }
          toast('SaveInstance', 'Cancelled');
          addLog('WARN', 'SaveInstance', 'Save cancelled');
          closeFloatingWindow(w.id);
        });
        state.saveProgressTimer = setInterval(() => {
          pct = Math.min(100, pct + 8 + Math.floor(Math.random() * 6));
          line.textContent = pct < 100 ? 'Saving Workspace (' + pct + '%)...' : 'Finalizing place file...';
          fill.style.width = pct + '%';
          if (pct >= 100) {
            clearInterval(state.saveProgressTimer);
            state.saveProgressTimer = null;
            const name = (state.saveInstance.customFileName || 'place') + '.' + (state.saveInstance.outputFormat === 'rbxmx' ? 'rbxmx' : 'rbxl');
            addLog('INFO', 'SaveInstance', 'Saved ' + name + ' to workspace');
            toast('SaveInstance', 'Saved ' + name + ' to workspace');
            setTimeout(() => { if (state.windows.includes(w)) closeFloatingWindow(w.id); }, 600);
          }
        }, 220);
      },
      onClose: () => {
        if (state.saveProgressTimer) { clearInterval(state.saveProgressTimer); state.saveProgressTimer = null; }
      },
    });
    win.isSaveProgress = true;
    return win;
  }

  // -----------------------------------------------------------------------
  // Instances view
  // -----------------------------------------------------------------------
  function clientRows() {
    // Union of host Roblox processes (procs) and bridge module instances.
    // Order is frozen per client key while it stays open (first seen, then
    // launch time), so the Instances list never jumps around during refreshes.
    const procs = Array.isArray(integ.procs) ? integ.procs.filter((p) => p && p.pid) : [];
    const procPids = new Set(procs.map((p) => Number(p.pid)));
    const instanceByPid = new Map();
    const extraInstances = [];
    for (const inst of (state.instances || [])) {
      if (!inst) continue;
      const pid = Number(inst.pid || 0);
      if (pid && procPids.has(pid)) {
        if (!instanceByPid.has(pid)) instanceByPid.set(pid, inst);
      } else {
        extraInstances.push(inst);
      }
    }
    const entries = [];
    for (const proc of procs) {
      const pid = Number(proc.pid);
      entries.push({
        key: 'p:' + pid, pid,
        startTime: Number(proc.startTime || 0),
        tie: pid,
        proc, inst: instanceByPid.get(pid) || null,
      });
    }
    for (const inst of extraInstances) {
      const pid = Number(inst.pid || 0);
      entries.push({
        key: 'i:' + String(inst.id || pid || ''),
        pid,
        startTime: Number(inst.createdMs || 0),
        tie: String(inst.id || ''),
        proc: null, inst,
      });
    }
    const liveKeys = new Set(entries.map((e) => e.key));
    const order = (Array.isArray(integ.clientOrder) ? integ.clientOrder : []).filter((k) => liveKeys.has(k));
    const known = new Set(order);
    const fresh = entries.filter((e) => !known.has(e.key)).sort((a, b) =>
      (a.startTime - b.startTime) ||
      (typeof a.tie === 'number' && typeof b.tie === 'number' ? a.tie - b.tie : String(a.tie).localeCompare(String(b.tie))));
    for (const e of fresh) order.push(e.key);
    integ.clientOrder = order;
    const byKey = new Map(entries.map((e) => [e.key, e]));
    const rows = [];
    let n = 0;
    for (const key of order) {
      const e = byKey.get(key);
      if (!e) continue;
      n++;
      rows.push({
        pid: e.pid, index: n, proc: e.proc, inst: e.inst,
        injected: e.proc ? (!!e.proc.injected || !!e.inst) : true,
        connected: !!e.inst,
      });
    }
    return rows;
  }

  function pruneAccountSelection() {
    const live = new Set((state.accounts || []).map((a) => String(a.id || '')));
    for (const id of [...state.selectedAccounts]) {
      if (!live.has(id)) state.selectedAccounts.delete(id);
    }
  }

  function saveClientAccount(pid) {
    if (!host) return;
    const row = clientRows().find((r) => r.pid === pid);
    if (!row) return;
    const proc = row.proc || {};
    const inst = row.inst || {};
    const username = proc.username || inst.username || '';
    if (!username) {
      toast('Accounts', 'Account username is not known yet - wait a moment and try again', 'error');
      return;
    }
    state.savingPid = pid;
    if (state.view === 'instances') renderInstances();
    if (state.view === 'accounts') renderAccounts();
    rpc('accounts:save', {
      pid,
      username,
      displayName: proc.displayName || username,
      userId: proc.userId || 0,
      avatarUrl: proc.avatarUrl || '',
      placeId: inst.placeId || proc.placeId || 0,
    }, 20000).then((res) => {
      state.savingPid = 0;
      if (res && res.ok) toast('Accounts', 'Saved account ' + username, 'success');
      else toast('Accounts', (res && res.error) || 'Could not save account', 'error');
      if (state.view === 'instances') renderInstances();
      if (state.view === 'accounts') renderAccounts();
    });
  }

  function quickJoinTarget() {
    const rawPlace = String(state.quickJoin.placeId || '').trim();
    const jobId = String(state.quickJoin.jobId || '').trim();
    const placeId = Number(rawPlace);
    if (!rawPlace || !Number.isFinite(placeId) || placeId <= 0 || Math.floor(placeId) !== placeId)
      return { placeId: 0, jobId: '' };
    return { placeId, jobId };
  }

  function launchAccounts(ids) {
    if (!host || state.accountsBusy) return;
    const list = (ids || []).filter(Boolean);
    if (!list.length) { toast('Accounts', 'Select at least one saved account', 'error'); return; }
    const target = quickJoinTarget();
    if (String(state.quickJoin.jobId || '').trim() && !target.placeId) {
      toast('Accounts', 'Enter a Place ID to use a Job ID', 'error');
      return;
    }
    state.accountsBusy = true;
    if (state.view === 'instances') renderInstances();
    if (state.view === 'accounts') renderAccounts();
    const where = target.placeId ? ('Place ' + target.placeId + (target.jobId ? ' server' : '')) : 'Roblox home';
    toast('Accounts', 'Launching ' + list.length + ' account' + (list.length > 1 ? 's' : '') + ' \u2192 ' + where + '...');
    const payload = { ids: list };
    if (target.placeId) {
      payload.placeId = target.placeId;
      payload.jobId = target.jobId;
    }
    rpc('accounts:launch', payload, 240000).then((res) => {
      state.accountsBusy = false;
      if (res && res.ok) {
        const n = Array.isArray(res.launched) ? res.launched.length : list.length;
        const failed = Array.isArray(res.failed) ? res.failed : [];
        toast('Accounts', 'Launched ' + n + ' account' + (n > 1 ? 's' : '') + (failed.length ? ' (' + failed.length + ' failed)' : ''),
          failed.length ? 'error' : 'success');
        if (failed.length) addLog('WARN', 'Accounts', failed.join(' | '));
      } else {
        toast('Accounts', (res && res.error) || 'Could not launch accounts', 'error');
      }
      if (state.view === 'instances') renderInstances();
      if (state.view === 'accounts') renderAccounts();
    });
  }

  function deleteSavedAccount(accountId) {
    if (!host || state.accountsBusy) return;
    rpc('accounts:delete', { accountId }, 15000).then((res) => {
      if (res && res.ok) toast('Accounts', 'Saved account deleted');
      else toast('Accounts', (res && res.error) || 'Could not delete saved account', 'error');
      if (state.view === 'accounts') renderAccounts();
    });
  }

  // -----------------------------------------------------------------------
  // Accounts (SUQUI-style Accounts page) — glyphs from the Solar icon atlas
  // -----------------------------------------------------------------------
  const ACCOUNT_SI = {
    globe: 'globe', copy: 'copy', trash: 'delete', refresh: 'refresh', user: 'mark', plus: 'plus', mutex: 'tree',
  };  function ai(name) {
    return si(ACCOUNT_SI[name] || name);
  }

  function formatLastUsed(savedAt) {
    const ms = Number(savedAt || 0);
    if (!ms) return '';
    const diff = Math.max(0, Date.now() - ms);
    const min = Math.floor(diff / 60000);
    if (min < 1) return 'just now';
    if (min < 60) return min + 'm ago';
    const hr = Math.floor(min / 60);
    if (hr < 24) return hr + 'h ago';
    const day = Math.floor(hr / 24);
    if (day < 30) return day + 'd ago';
    return new Date(ms).toLocaleDateString();
  }

  // -----------------------------------------------------------------------
  // Home dashboard (Lucid-style landing tab)
  // -----------------------------------------------------------------------
  function homeHash(n) {
    const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  function homeAgo(ms) {
    const diff = Math.max(0, Date.now() - ms);
    const min = Math.floor(diff / 60000);
    if (min < 1) return 'just now';
    if (min < 60) return min + ' min ago';
    const hr = Math.floor(min / 60);
    if (hr < 24) return hr + (hr === 1 ? ' hour ago' : ' hours ago');
    const day = Math.floor(hr / 24);
    if (day === 1) return 'Yesterday';
    if (day < 7) return day + ' days ago';
    const wk = Math.floor(day / 7);
    return wk === 1 ? 'Last week' : wk + ' weeks ago';
  }

  function homeMonthYear(ms) {
    const d = new Date(ms || Date.now());
    return d.toLocaleString('en-US', { month: 'long', year: 'numeric' });
  }

  function homeRecentGames() {
    const list = Array.isArray(state.recentGames) ? state.recentGames : [];
    return list.filter((g) => g && Number(g.placeId) > 0)
      .sort((a, b) => Number(b.at || 0) - Number(a.at || 0))
      .slice(0, 4);
  }

  // Records a Roblox place in the recently played history. `touch` moves the
  // entry to the top (only the first time a place is seen in this session) and
  // `jobId` remembers the server so the card can rejoin that exact instance.
  function noteRecentGame(placeId, opts) {
    const pid = Number(placeId) || 0;
    if (!pid) return false;
    if (!Array.isArray(state.recentGames)) state.recentGames = [];
    const touch = !!(opts && opts.touch);
    const jobId = opts && opts.jobId ? String(opts.jobId) : '';
    const now = Date.now();
    let entry = state.recentGames.find((g) => g && Number(g.placeId) === pid);
    let changed = false;
    if (!entry) {
      entry = { placeId: pid, name: '', creator: '', icon: '', jobId: jobId, at: now };
      state.recentGames.unshift(entry);
      changed = true;
    } else {
      if (jobId && String(entry.jobId || '') !== jobId) {
        entry.jobId = jobId;
        changed = true;
      }
      if (touch && Math.abs(now - Number(entry.at || 0)) > 60000) {
        entry.at = now;
        state.recentGames.sort((a, b) => Number(b.at || 0) - Number(a.at || 0));
        changed = true;
      }
    }
    if (state.recentGames.length > 8) {
      state.recentGames.length = 8;
      changed = true;
    }
    if (!entry.name || !entry.icon) fetchGameInfo(pid);
    if (changed) persistSoon();
    return changed;
  }

  // Feeds placeId + server JobId from the module bridge self session.
  function noteRecentFromSelf(selfInfo) {
    const pid = selfInfo ? Number(selfInfo.placeId) || 0 : 0;
    if (!pid) return false;
    const fresh = !integ.seenPlaces.has(pid);
    if (fresh) integ.seenPlaces.add(pid);
    state.lastPlaceId = pid;
    const jobId = selfInfo && selfInfo.jobId ? String(selfInfo.jobId) : '';
    return noteRecentGame(pid, { touch: fresh, jobId });
  }

  // Account used by the Recently played rejoin buttons. null -> auto (first
  // saved account, or the current Roblox session when none are saved); '' ->
  // explicitly the current Roblox session; otherwise a saved account id.
  function homeRejoinAccount() {
    const accounts = Array.isArray(state.accounts) ? state.accounts : [];
    const picked = state.rejoinAccountId;
    if (typeof picked === 'string' && picked === '') return { id: '', account: null };
    if (typeof picked === 'string' && picked) {
      const found = accounts.find((a) => String(a.id || '') === picked);
      if (found) return { id: picked, account: found };
    }
    if (accounts.length) return { id: String(accounts[0].id || ''), account: accounts[0] };
    return { id: '', account: null };
  }

  function rejoinRecentGame(entry) {
    if (!host) { toast('Recently played', 'Host is not connected', 'error'); return; }
    if (!entry || state.rejoinBusyPlaceId) return;
    const pid = Number(entry.placeId) || 0;
    if (!pid) return;
    const jobId = entry.jobId ? String(entry.jobId) : '';
    const choice = homeRejoinAccount();
    state.rejoinBusyPlaceId = pid;
    state.homeAccountMenuOpen = false;
    if (state.view === 'home') renderHome();
    const label = entry.name || ('Place ' + pid);
    toast('Recently played', (jobId ? 'Rejoining ' : 'Launching ') + label + '...');
    rpc('emulator:launch-game', { placeId: pid, jobId, accountId: choice.id }, 60000).then((res) => {
      state.rejoinBusyPlaceId = 0;
      if (res && res.ok) {
        noteRecentGame(pid, { touch: true, jobId });
        const who = res.launchedAs ? ' as ' + res.launchedAs : '';
        toast('Recently played', (jobId ? 'Rejoining ' : 'Launching ') + label + who, 'success');
        setTimeout(() => { if (host) post({ type: 'procs', id: 0 }); }, 1200);
      } else {
        toast('Recently played', (res && res.error) || 'Could not launch Roblox', 'error');
      }
      if (state.view === 'home') renderHome();
    }).catch((e) => {
      state.rejoinBusyPlaceId = 0;
      toast('Recently played', (e && e.message) || 'Could not launch Roblox', 'error');
      if (state.view === 'home') renderHome();
    });
  }

  function fetchGameInfo(placeId) {
    const pid = Number(placeId) || 0;
    if (!pid) return;
    const cache = state.gameInfo || (state.gameInfo = {});
    const prev = cache[pid];
    if (prev && (prev.loading || prev.name || prev.icon)) return;
    cache[pid] = { loading: true, name: '', creator: '', icon: '' };
    const apply = (name, creator, icon) => {
      cache[pid] = { loading: false, name: name || '', creator: creator || '', icon: icon || '' };
      const entry = (state.recentGames || []).find((g) => g && Number(g.placeId) === pid);
      if (entry) {
        if (name) entry.name = name;
        if (creator) entry.creator = creator;
        if (icon) entry.icon = icon;
        persistSoon();
      }
      if (state.view === 'home') renderHome();
    };
    if (host) {
      rpc('game:info', { placeId: pid }, 25000).then((res) => {
        apply(res && res.name, res && res.creator, res && res.iconUrl);
      }).catch(() => apply('', '', ''));
    } else {
      // Browser/demo fallback: thumbnails endpoint sends CORS headers.
      fetch('https://thumbnails.roblox.com/v1/places/gameicons?placeIds=' + encodeURIComponent(pid) +
        '&returnPolicy=PlaceHolder&size=256x256&format=Png&isCircular=false')
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error('bad status'))))
        .then((j) => {
          const item = j && Array.isArray(j.data) ? j.data[0] : null;
          apply('', '', item && item.imageUrl ? String(item.imageUrl) : '');
        })
        .catch(() => apply('', '', ''));
    }
  }

  function homeRecentScripts() {
    const seen = new Set();
    const out = [];
    const push = (name, content, at) => {
      if (!name || seen.has(name)) return;
      seen.add(name);
      out.push({ name: String(name), content: content || '', at: at || 0 });
    };
    const now = Date.now();
    state.tabs.forEach((t, i) => push(t.name, t.content, now - (i === 0 ? 2 : 26 + i * 22) * 3600000));
    state.workspaceFiles.forEach((f) => push(f.name, f.content, 0));
    state.scriptsFolder.forEach((f) => push(f.name, f.content, 0));
    const offsets = [2 * 3600000, 26 * 3600000, 3 * 86400000, 7 * 86400000];
    out.forEach((it, i) => { if (!it.at) it.at = now - offsets[Math.min(i, offsets.length - 1)]; });
    return out.slice(0, 4);
  }

  function homeGreeting() {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  }

  const HOME_RELEASES_FALLBACK = [
    {
      tag_name: 'v1.5.10', name: 'Orion v1.5.10', published_at: '2026-12-23T09:41:56Z',
      body: '## Updates\n\n- feat(ui): match external dark layout and fix internal console (`894988a`)\n- docs(readme): rewrite module documentation with logo and contributors (`7e674c0`)\n',
    },
    {
      tag_name: 'v1.5.9', name: 'Orion v1.5.9', published_at: '2026-12-23T04:53:51Z',
      body: '## Updates\n\n- feat(gates): disable raknet by default via raknet.on marker (`61df3cb`)\n',
    },
    {
      tag_name: 'v1.5.8', name: 'Orion v1.5.8', published_at: '2026-12-23T04:44:33Z',
      body: '## Updates\n\n- feat(api): align with Volt, Potassium and Real compatibility (`60a02c7`)\n- fix(explorer): chunk tree scans and extend auto refresh interval (`b735f36`)\n- Add external UI bridge and emulator control integration (`f9b8146`)\n',
    },
  ];

  function parseHomeRelease(rel) {
    const tag = String(rel.tag_name || '').replace(/^v/i, '');
    const name = String(rel.name || rel.tag_name || 'Release');
    const rows = [];
    for (const rawLine of String(rel.body || '').split(/\r?\n/)) {
      const m = rawLine.match(/^\s*[-*]\s+(.*)$/);
      if (!m) continue;
      let text = m[1].trim().replace(/`/g, '');
      if (/^full changelog/i.test(text)) continue;
      let tagName = 'Improved';
      const pm = text.match(/^(feat|fix|docs|chore|refactor|perf|style|test|revert)(\([^)]*\))?!?:\s*/i);
      if (pm) {
        const kind = pm[1].toLowerCase();
        tagName = kind === 'fix' ? 'Fixed' : kind === 'feat' ? 'Added' : kind === 'revert' ? 'Removed' : kind === 'perf' ? 'Improved' : 'Changed';
        text = text.slice(pm[0].length);
      } else if (/^(add|new)\b/i.test(text)) tagName = 'Added';
      else if (/^(fix|resolve|correct)/i.test(text)) tagName = 'Fixed';
      else if (/^(remove|drop|delete)/i.test(text)) tagName = 'Removed';
      text = text.replace(/\s*\(`?[0-9a-f]{7,}`?\)\s*$/i, '').trim();
      if (!text) continue;
      rows.push([tagName, text]);
    }
    let title = name.replace(/^Orion\s*/i, '').trim() || ('v' + tag);
    let list = rows;
    if (rows.length > 1) {
      const first = rows[0][1];
      title = first.charAt(0).toUpperCase() + first.slice(1);
      list = rows.slice(1);
    }
    const date = rel.published_at ? new Date(rel.published_at).toLocaleString('en-US', { month: 'short', day: 'numeric' }) : '';
    return { ver: tag || '0.0.0', date, title, changes: rows.length, rows: list.slice(0, 5) };
  }

  function ensureHomeReleases(force) {
    const ttl = 3 * 60 * 1000;
    const fresh = state.homeReleases && (Date.now() - (state.homeReleasesAt || 0)) < ttl;
    if (state.homeReleasesLoading || (!force && fresh)) return;
    state.homeReleasesLoading = true;
    fetch('https://api.github.com/repos/Orion-Executor/Module/releases?per_page=3', { headers: { Accept: 'application/vnd.github+json' } })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('bad status'))))
      .then((list) => {
        state.homeReleasesLoading = false;
        state.homeReleasesAt = Date.now();
        if (!Array.isArray(list) || !list.length) return;
        const next = list.slice(0, 3).map(parseHomeRelease);
        const sig = JSON.stringify(next);
        if (sig === JSON.stringify(state.homeReleases || [])) return;
        state.homeReleases = next;
        if (state.view === 'home') renderHome();
      })
      .catch(() => { state.homeReleasesLoading = false; });
  }

  function activityKey(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function recordActivity(kind) {
    const key = activityKey(new Date());
    const day = state.activity && state.activity[key] ? state.activity[key] : { inject: 0, exec: 0 };
    if (kind === 'exec') day.exec = Number(day.exec || 0) + 1;
    else day.inject = Number(day.inject || 0) + 1;
    if (!state.activity) state.activity = {};
    state.activity[key] = day;
    persistSoon();
    if (state.view === 'home') renderHome();
  }

  function homeRecentPlace() {
    const procs = (integ.procs || []).filter((p) => p && p.placeId);
    if (procs.length) {
      procs.sort((a, b) => Number(b.startTime || 0) - Number(a.startTime || 0));
      return procs[0];
    }
    if (!host) {
      const demo = (state.instances || []).find((i) => i && i.placeId);
      return demo || null;
    }
    // Host builds: ignore bundled demo instances, only trust bridge data.
    const demoIds = new Set((D.instances || []).map((i) => String(i.placeId)));
    const inst = (state.instances || []).find((i) => i && i.placeId && !demoIds.has(String(i.placeId)));
    if (inst) return inst;
    return state.lastPlaceId ? { placeId: state.lastPlaceId } : null;
  }

  function ensureHomeThumb(placeId) {
    if (!placeId) return '';
    const key = String(placeId);
    const cache = state.homeThumb || (state.homeThumb = {});
    if (cache[key]) return cache[key].url || '';
    if (cache._loading !== key) {
      cache._loading = key;
      const apply = (url) => {
        cache[key] = { url: url || '' };
        if (cache._loading === key) cache._loading = '';
        if (url && state.view === 'home') {
          const el = $('homeHeroBg');
          if (el) { el.style.backgroundImage = 'url("' + url + '")'; el.classList.add('has-image'); }
        }
      };
      if (host) {
        // Host resolves the icon URL over WinHTTP (Roblox thumbnails have no CORS).
        rpc('thumb:gameicon', { placeId: Number(placeId) }, 15000).then((res) => {
          apply(res && res.ok && res.url ? String(res.url) : '');
        });
      } else {
        fetch('https://thumbnails.roblox.com/v1/places/gameicons?placeIds=' + encodeURIComponent(key) +
          '&returnPolicy=PlaceHolder&size=512x512&format=Png&isCircular=false')
          .then((r) => (r.ok ? r.json() : Promise.reject(new Error('bad status'))))
          .then((j) => {
            const item = j && Array.isArray(j.data) ? j.data[0] : null;
            apply(item && item.imageUrl ? String(item.imageUrl) : '');
          })
          .catch(() => apply(''));
      }
    }
    return '';
  }

  function refreshUpdateViews() {
    if (state.view === 'home') renderHome();
    maybeRerenderSettings();
  }

  function updateSetupProgressDom(stateKey, percent, message) {
    const task = document.querySelector('#setupModal [data-setup-task="' + stateKey + '"]');
    if (!task) return;
    const p = Math.max(0, Math.min(100, Number(percent) || 0));
    const fill = task.querySelector('[data-setup-fill], .smooth-progress-fill');
    if (fill) fill.style.width = p + '%';
    const bar = task.querySelector('.smooth-progress');
    if (bar) bar.setAttribute('aria-valuenow', String(Math.round(p)));
    const sub = task.querySelector('[data-setup-sub]');
    if (sub && message) sub.textContent = message;
  }

  function handleModuleUpdateEvent(data) {
    if (!data || typeof data !== 'object') return;
    if (data.action === 'progress') {
      const msg = data.message || data.stage || 'Installing module...';
      integ.moduleProgress = { busy: true, percent: Number(data.percent) || 0, message: msg };
      setScopedProgress('module', integ.moduleProgress.percent, msg);
      if (state.setup.open && state.setup.modState === 'busy') {
        state.setup.modProgress = integ.moduleProgress.percent;
        state.setup.modMsg = msg;
        updateSetupProgressDom('modState', integ.moduleProgress.percent, msg);
      }
      return;
    }
    if (data.action === 'install') {
      integ.moduleProgress = {
        busy: false, percent: 100,
        message: data.message || (data.ok ? 'Module installed' : (data.error || 'Update failed')),
      };
      if (state.setup.open && state.setup.modState === 'busy') state.setup.modProgress = 100;
    }
    integ.moduleUpdate = Object.assign({}, integ.moduleUpdate || {}, data);
    if (data.action === 'check') {
      if (data.ok) state.updateStatus = data.message || (data.available ? ('Update v' + data.latestVersion + ' available') : 'Up to date');
      else state.updateStatus = data.error || data.message || 'Update check failed';
      integ.moduleChecked = true;
      maybeOpenSetupPrompt();
    } else if (data.action === 'install') {
      state.updateStatus = data.message || (data.ok ? 'Updated' : (data.error || 'Update failed'));
    }
    refreshUpdateViews();
  }

  function moduleCheckHost(autoInstall) {
    if (!host) return false;
    if (integ.moduleCheckBusy) return true;
    integ.moduleCheckBusy = true;
    state.updateStatus = 'Checking...';
    refreshUpdateViews();
    rpc('module:update-check', {}, 25000).then((res) => {
      integ.moduleCheckBusy = false;
      integ.moduleChecked = true;
      if (res && res.ok) {
        integ.moduleUpdate = res;
        state.updateStatus = res.message || (res.available ? ('Update v' + (res.latestVersion || '') + ' available') : 'Up to date');
        if (res.available && autoInstall) {
          moduleInstallHost(true);
          return;
        }
      } else {
        state.updateStatus = (res && (res.error || res.message)) || 'Update check failed';
      }
      refreshUpdateViews();
      maybeOpenSetupPrompt();
    }).catch((e) => {
      integ.moduleCheckBusy = false;
      integ.moduleChecked = true;
      state.updateStatus = (e && e.message) || 'Update check failed';
      refreshUpdateViews();
      maybeOpenSetupPrompt();
    });
    return true;
  }

  function moduleInstallHost(auto) {
    if (!host) return false;
    if (integ.moduleInstallBusy) return true;
    integ.moduleInstallBusy = true;
    integ.moduleProgress = { busy: true, percent: 0, message: 'Preparing module download...' };
    state.updateStatus = 'Installing update...';
    refreshUpdateViews();
    if (!auto) toast('Updater', 'Installing latest module...');
    rpc('module:update-install', {}, 120000).then((res) => {
      integ.moduleInstallBusy = false;
      integ.moduleProgress = Object.assign({}, integ.moduleProgress || {}, { busy: false, percent: 100 });
      if (res && res.ok) {
        integ.moduleUpdate = res;
        state.updateStatus = res.message || 'Update installed (restart Roblox)';
        toast('Updater', state.updateStatus, 'success');
        ensureHomeReleases(true);
      } else {
        state.updateStatus = (res && (res.error || res.message)) || 'Update failed';
        toast('Updater', state.updateStatus, 'error');
      }
      refreshUpdateViews();
    }).catch((e) => {
      integ.moduleInstallBusy = false;
      integ.moduleProgress = Object.assign({}, integ.moduleProgress || {}, { busy: false, percent: 0 });
      state.updateStatus = (e && e.message) || 'Update failed';
      toast('Updater', state.updateStatus, 'error');
      refreshUpdateViews();
    });
    return true;
  }

  function handleEmulatorUpdateEvent(data) {
    if (!data || typeof data !== 'object') return;
    if (data.action === 'progress') {
      const msg = data.message || data.stage || 'Installing emulator...';
      integ.emulatorProgress = { busy: true, percent: Number(data.percent) || 0, message: msg };
      setScopedProgress('emulator', integ.emulatorProgress.percent, msg);
      if (state.setup.open && state.setup.emuState === 'busy') {
        state.setup.emuProgress = integ.emulatorProgress.percent;
        state.setup.emuMsg = msg;
        updateSetupProgressDom('emuState', integ.emulatorProgress.percent, msg);
      }
      return;
    }
    if (data.action === 'install') {
      integ.emulatorProgress = {
        busy: false, percent: 100,
        message: data.message || (data.ok ? 'Emulator installed' : (data.error || 'Emulator update failed')),
      };
      if (state.setup.open && state.setup.emuState === 'busy') state.setup.emuProgress = 100;
    }
    integ.emulatorUpdate = Object.assign({}, integ.emulatorUpdate || {}, data);
    refreshUpdateViews();
  }

  function emulatorCheckHost() {
    if (!host) return false;
    if (integ.emulatorCheckBusy) return true;
    integ.emulatorCheckBusy = true;
    refreshUpdateViews();
    rpc('emulator:update-check', {}, 30000).then((res) => {
      integ.emulatorCheckBusy = false;
      if (res && typeof res === 'object') {
        integ.emulatorUpdate = Object.assign({}, integ.emulatorUpdate || {}, res);
        if (!res.ok && !res.error) integ.emulatorUpdate.error = res.message || 'Emulator update check failed';
      }
      refreshUpdateViews();
    }).catch((e) => {
      integ.emulatorCheckBusy = false;
      integ.emulatorUpdate = Object.assign({}, integ.emulatorUpdate || {}, { ok: false, error: (e && e.message) || 'Emulator update check failed' });
      refreshUpdateViews();
    });
    return true;
  }

  function emulatorInstallHost() {
    if (!host) return false;
    if (integ.emulatorInstallBusy) return true;
    integ.emulatorInstallBusy = true;
    integ.emulatorProgress = { busy: true, percent: 0, message: 'Preparing emulator download...' };
    toast('Emulator', 'Installing latest emulator...');
    refreshUpdateViews();
    rpc('emulator:update-install', {}, 180000).then((res) => {
      integ.emulatorInstallBusy = false;
      integ.emulatorProgress = Object.assign({}, integ.emulatorProgress || {}, { busy: false, percent: 100 });
      if (res && res.ok) {
        integ.emulatorUpdate = Object.assign({}, integ.emulatorUpdate || {}, res);
        toast('Emulator', res.message || 'Emulator updated', 'success');
        rpc('emulator:state', {}, 8000).catch(() => {});
      } else {
        const msg = (res && (res.error || res.message)) || 'Emulator update failed';
        integ.emulatorUpdate = Object.assign({}, integ.emulatorUpdate || {}, res || {}, { ok: false, error: msg });
        toast('Emulator', msg, 'error');
      }
      refreshUpdateViews();
    }).catch((e) => {
      integ.emulatorInstallBusy = false;
      integ.emulatorProgress = Object.assign({}, integ.emulatorProgress || {}, { busy: false, percent: 0 });
      const msg = (e && e.message) || 'Emulator update failed';
      integ.emulatorUpdate = Object.assign({}, integ.emulatorUpdate || {}, { ok: false, error: msg });
      toast('Emulator', msg, 'error');
      refreshUpdateViews();
    });
    return true;
  }

  function homeCheckUpdates() {
    if (!host) {
      state.updateStatus = 'Checking...';
      if (state.view === 'home') renderHome();
      setTimeout(() => {
        state.updateStatus = 'Up to date';
        if (state.view === 'home') renderHome();
      }, 700);
      return;
    }
    // Host-side check: works without injecting Orion into Roblox.
    moduleCheckHost(false);
  }

  function homeCheckEmulator() {
    if (host) {
      rpc('emulator:state', {}, 8000);
      if (integ.bridgeOnline) loadEmulator();
      toast('Emulator', 'Re-checking emulator installation');
    } else {
      toast('Emulator', 'Demo mode: emulator is not installed');
    }
    if (state.view === 'home') setTimeout(() => { if (state.view === 'home') renderHome(); }, 250);
  }

  function homeInstallUpdate() {
    if (host) {
      moduleInstallHost(false);
      return;
    }
    if (!integ.bridgeOnline) { toast('Updater', 'Launch Roblox to connect', 'error'); return; }
    state.updateStatus = 'Installing update...';
    if (state.view === 'home') renderHome();
    bridgeCall('updater.trigger', { apply: true }, 30000).then((res) => {
      if (res) { integ.update = res; state.updateStatus = res.message || 'Updating...'; }
      if (state.view === 'home') renderHome();
      maybeRerenderSettings();
      pollUpdater(0);
    }).catch((e) => {
      state.updateStatus = (e && e.message) || 'Update failed';
      if (state.view === 'home') renderHome();
      maybeRerenderSettings();
    });
  }

  function maybeAutoUpdate() {
    if (!host || integ.autoUpdateChecked) return;
    integ.autoUpdateChecked = true;
    // Host-side check on startup; the setup popup handles installing emulator/module.
    moduleCheckHost(false);
    emulatorCheckHost();
  }

  // -----------------------------------------------------------------------
  // First-run / update setup modal: pick launcher -> install emulator + module
  // -----------------------------------------------------------------------
  function maybeOpenSetupPrompt() {
    if (!host || integ.setupPrompted || state.setup.open) return;
    if (!integ.emuChecked || !integ.moduleChecked) return;
    const emu = integ.emulatorInstall || state.emulatorConfig || null;
    const emuBlockedRunning = !!(emu && emu.blocked && emu.robloxRunning);
    const emuNeeds = !!(emu && !emu.installed && !emu.blocked && emu.moduleAvailable !== false);
    const modNeeds = !!(integ.moduleUpdate && integ.moduleUpdate.ok && (integ.moduleUpdate.available || integ.moduleUpdate.missing));
    if (!emuNeeds && !modNeeds) return;
    if (emuBlockedRunning && !modNeeds) return;
    integ.setupPrompted = true;
    setTimeout(() => { if (!state.setup.open) openSetupModal('pick'); }, 250);
  }

  function openSetupModal(step) {
    if (!host) return;
    state.setup.open = true;
    state.setup.step = step || 'pick';
    state.setup.error = '';
    if (!step || step === 'pick') {
      state.setup.emuState = 'idle';
      state.setup.modState = 'idle';
      state.setup.emuMsg = '';
      state.setup.modMsg = '';
      state.setup.emuProgress = 0;
      state.setup.modProgress = 0;
      state.setup.busy = false;
    }
    renderSetupModal();
    if (state.setup.step === 'pick') loadSetupFolders();
  }

  function closeSetupModal() {
    state.setup.open = false;
    state.setup.busy = false;
    integ.setupPrompted = true;
    renderSetupModal();
    refreshUpdateViews();
  }

  function loadSetupFolders() {
    const st = state.setup;
    st.loading = true;
    renderSetupModal();
    rpc('emulator:folders', {}, 12000).then((res) => {
      st.loading = false;
      const folders = res && res.ok && Array.isArray(res.folders) ? res.folders : [];
      st.folders = folders;
      if (!st.selected || !folders.some((f) => f.folder === st.selected)) {
        const sel = folders.find((f) => f.selected) || folders[0];
        st.selected = sel ? sel.folder : '';
      }
      renderSetupModal();
    }).catch(() => {
      st.loading = false;
      st.folders = [];
      renderSetupModal();
    });
  }

  // Solar icon set (https://solar-icons.dev, Bold Duotone), fetched from the
  // official Iconify mirror so the setup modal does not reuse the module atlas.
  const SOLAR_ICONS = {
    'play': '<path fill="currentColor" fill-rule="evenodd" d="M22 12C22 10.9648 21.4695 9.92953 20.4086 9.35258L7.59661 2.38548C5.53435 1.26402 3 2.72368 3 5.0329L3 12H22Z" clip-rule="evenodd"/><path fill="currentColor" d="M7.59662 21.6145L20.4086 14.6474C21.4695 14.0705 22 13.0352 22 12H3L3 18.9671C3 21.2763 5.53435 22.736 7.59662 21.6145Z" opacity=".5"/>',
    'folder': '<path fill="currentColor" d="M22 14V11.7979C22 9.16554 22 7.84935 21.2305 6.99383C21.1598 6.91514 21.0849 6.84024 21.0062 6.76946C20.1506 6 18.8345 6 16.2021 6H15.8284C14.6747 6 14.0979 6 13.5604 5.84678C13.2651 5.7626 12.9804 5.64471 12.7121 5.49543C12.2237 5.22367 11.8158 4.81578 11 4L10.4497 3.44975C10.1763 3.17633 10.0396 3.03961 9.89594 2.92051C9.27652 2.40704 8.51665 2.09229 7.71557 2.01738C7.52976 2 7.33642 2 6.94975 2C6.06722 2 5.62595 2 5.25839 2.06935C3.64031 2.37464 2.37464 3.64031 2.06935 5.25839C2 5.62595 2 6.06722 2 6.94975V14C2 17.7712 2 19.6569 3.17157 20.8284C4.34315 22 6.22876 22 10 22H14C17.7712 22 19.6569 22 20.8284 20.8284C22 19.6569 22 17.7712 22 14Z" opacity=".5"/><path fill="currentColor" d="M12.25 10C12.25 9.58579 12.5858 9.25 13 9.25H18C18.4142 9.25 18.75 9.58579 18.75 10C18.75 10.4142 18.4142 10.75 18 10.75H13C12.5858 10.75 12.25 10.4142 12.25 10Z"/>',
    'refresh': '<path fill="currentColor" d="M12.0789 2.25C7.2854 2.25 3.34478 5.913 2.96055 10.5833H2.00002C1.69614 10.5833 1.42229 10.7667 1.30655 11.0477C1.19081 11.3287 1.25606 11.6517 1.47178 11.8657L3.15159 13.5324C3.444 13.8225 3.91567 13.8225 4.20808 13.5324L5.88789 11.8657C6.10361 11.6517 6.16886 11.3287 6.05312 11.0477C5.93738 10.7667 5.66353 10.5833 5.35965 10.5833H4.4668C4.84652 6.75167 8.10479 3.75 12.0789 3.75C14.8484 3.75 17.2727 5.20845 18.6156 7.39279C18.8325 7.74565 19.2944 7.85585 19.6473 7.63892C20.0002 7.42199 20.1104 6.96007 19.8934 6.60721C18.2871 3.99427 15.3873 2.25 12.0789 2.25Z"/><path fill="currentColor" d="M20.8412 10.4666C20.5491 10.1778 20.0789 10.1778 19.7868 10.4666L18.1005 12.1333C17.8842 12.3471 17.8185 12.6703 17.934 12.9517C18.0496 13.233 18.3236 13.4167 18.6278 13.4167H19.5269C19.1456 17.2462 15.876 20.25 11.8828 20.25C9.10034 20.25 6.66595 18.7903 5.31804 16.6061C5.10051 16.2536 4.63841 16.1442 4.28591 16.3618C3.93342 16.5793 3.82401 17.0414 4.04154 17.3939C5.65416 20.007 8.56414 21.75 11.8828 21.75C16.6907 21.75 20.6476 18.0892 21.0332 13.4167H22.0002C22.3044 13.4167 22.5784 13.233 22.694 12.9517C22.8096 12.6703 22.7438 12.3471 22.5275 12.1333L20.8412 10.4666Z" opacity=".5"/>',
    'close-circle': '<path fill="currentColor" d="M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12Z" opacity=".5"/><path fill="currentColor" d="M8.96967 8.96967C9.26256 8.67678 9.73744 8.67678 10.0303 8.96967L12 10.9394L13.9697 8.96969C14.2626 8.6768 14.7374 8.6768 15.0303 8.96969C15.3232 9.26258 15.3232 9.73746 15.0303 10.0304L13.0607 12L15.0303 13.9696C15.3232 14.2625 15.3232 14.7374 15.0303 15.0303C14.7374 15.3232 14.2625 15.3232 13.9696 15.0303L12 13.0607L10.0304 15.0303C9.73746 15.3232 9.26258 15.3232 8.96969 15.0303C8.6768 14.7374 8.6768 14.2626 8.96969 13.9697L10.9394 12L8.96967 10.0303C8.67678 9.73744 8.67678 9.26256 8.96967 8.96967Z"/>',
    'check-circle': '<path fill="currentColor" d="M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12Z" opacity=".5"/><path fill="currentColor" d="M16.0303 8.96967C16.3232 9.26256 16.3232 9.73744 16.0303 10.0303L11.0303 15.0303C10.7374 15.3232 10.2626 15.3232 9.96967 15.0303L7.96967 13.0303C7.67678 12.7374 7.67678 12.2626 7.96967 11.9697C8.26256 11.6768 8.73744 11.6768 9.03033 11.9697L10.5 13.4393L12.7348 11.2045L14.9697 8.96967C15.2626 8.67678 15.7374 8.67678 16.0303 8.96967Z"/>',
    'download': '<g fill="currentColor" fill-rule="evenodd" clip-rule="evenodd"><path d="M3 14.25C3.41421 14.25 3.75 14.5858 3.75 15C3.75 16.4354 3.75159 17.4365 3.85315 18.1919C3.9518 18.9257 4.13225 19.3142 4.40901 19.591C4.68577 19.8678 5.07435 20.0482 5.80812 20.1469C6.56347 20.2484 7.56459 20.25 9 20.25H15C16.4354 20.25 17.4365 20.2484 18.1919 20.1469C18.9257 20.0482 19.3142 19.8678 19.591 19.591C19.8678 19.3142 20.0482 18.9257 20.1469 18.1919C20.2484 17.4365 20.25 16.4354 20.25 15C20.25 14.5858 20.5858 14.25 21 14.25C21.4142 14.25 21.75 14.5858 21.75 15V15.0549C21.75 16.4225 21.75 17.5248 21.6335 18.3918C21.5125 19.2919 21.2536 20.0497 20.6517 20.6516C20.0497 21.2536 19.2919 21.5125 18.3918 21.6335C17.5248 21.75 16.4225 21.75 15.0549 21.75H8.94513C7.57754 21.75 6.47522 21.75 5.60825 21.6335C4.70814 21.5125 3.95027 21.2536 3.34835 20.6517C2.74643 20.0497 2.48754 19.2919 2.36652 18.3918C2.24996 17.5248 2.24998 16.4225 2.25 15.0549C2.25 15.0366 2.25 15.0183 2.25 15C2.25 14.5858 2.58579 14.25 3 14.25Z" opacity=".5"/><path d="M12 16.75C12.2106 16.75 12.4114 16.6615 12.5535 16.5061L16.5535 12.1311C16.833 11.8254 16.8118 11.351 16.5061 11.0715C16.2004 10.792 15.726 10.8132 15.4465 11.1189L12.75 14.0682V3C12.75 2.58579 12.4142 2.25 12 2.25C11.5858 2.25 11.25 2.58579 11.25 3V14.0682L8.55353 11.1189C8.27403 10.8132 7.79963 10.792 7.49393 11.0715C7.18823 11.351 7.16698 11.8254 7.44648 12.1311L11.4465 16.5061C11.5886 16.6615 11.7894 16.75 12 16.75Z"/></g>',
    'arrow-right': '<path fill="currentColor" fill-rule="evenodd" d="M3.25 12C3.25 11.5858 3.58579 11.25 4 11.25H13.25V12.75H4C3.58579 12.75 3.25 12.4142 3.25 12Z" clip-rule="evenodd" opacity=".5"/><path fill="currentColor" d="M13.25 12.75V18C13.25 18.3034 13.4327 18.5768 13.713 18.6929C13.9932 18.809 14.3158 18.7449 14.5303 18.5304L20.5303 12.5304C20.671 12.3897 20.75 12.1989 20.75 12C20.75 11.8011 20.671 11.6103 20.5303 11.4697L14.5303 5.46969C14.3158 5.25519 13.9932 5.19103 13.713 5.30711C13.4327 5.4232 13.25 5.69668 13.25 6.00002V11.25V12.75Z"/>',
  };
  function sol(name, cls) {
    const body = SOLAR_ICONS[name];
    if (!body) return '';
    return '<svg class="solar' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + body + '</svg>';
  }

  // Official launcher icons bundled under web/assets/launchers/.
  const LAUNCHER_ICONS = {
    roblox: 'roblox.ico',
    bloxstrap: 'bloxstrap.ico',
    fishstrap: 'fishstrap.ico',
    froststrap: 'froststrap.png',
  };
  function setupLauncherTile(name) {
    const label = name || 'Roblox';
    const file = LAUNCHER_ICONS[label.trim().toLowerCase()];
    if (file) return '<span class="setup-launcher-tile is-logo"><img src="assets/launchers/' + file + '" alt="" draggable="false"></span>';
    return '<span class="setup-launcher-tile">' + sol('folder', 'sol-16') + '</span>';
  }

  function setupTaskHtml(label, stateKey, msg) {
    const st = state.setup;
    const s = st[stateKey];
    const pct = stateKey === 'emuState' ? (Number(st.emuProgress) || 0) : (Number(st.modProgress) || 0);
    const icon = s === 'ok' ? sol('check-circle', 'sol-16') : (s === 'busy' ? sol('refresh', 'sol-14 setup-spin') : (s === 'error' ? sol('close-circle', 'sol-16') : '\u2022'));
    const sub = msg || (s === 'busy' ? 'Installing...' : (s === 'ok' ? 'Done' : (s === 'error' ? 'Failed' : 'Waiting')));
    return '<div class="setup-task ' + s + '" data-setup-task="' + stateKey + '"><span class="setup-task-icon">' + icon + '</span><div class="setup-task-info">' +
      '<div class="setup-task-title">' + esc(label) + '</div><div class="setup-task-sub" data-setup-sub>' + esc(sub) + '</div>' +
      (s === 'busy' ? progressBarHtml(pct, 'setup-progress') : '') + '</div></div>';
  }

  function setupHeadHtml(iconHtml, title, sub) {
    return '<div class="setup-head"><span class="setup-head-icon">' + iconHtml + '</span><div class="setup-head-text">' +
      '<div class="setup-title">' + esc(title) + '</div><div class="setup-sub">' + esc(sub) + '</div></div></div>';
  }

  function renderSetupModal() {
    const root = $('setupModal');
    if (!root) return;
    const st = state.setup;
    if (!st.open) { root.hidden = true; root.innerHTML = ''; return; }
    root.hidden = false;
    const selected = st.folders.find((f) => f.folder === st.selected) || null;
    let body = '';
    if (st.step === 'pick') {
      let listHtml = '';
      if (st.loading) listHtml = '<div class="setup-empty">Scanning Roblox installations...</div>';
      else if (!st.folders.length) listHtml = '<div class="setup-empty">No Roblox installation found. Install Roblox or choose its Versions folder manually.</div>';
      else {
        listHtml = '<div class="setup-folders">' + st.folders.map((f) => {
          const on = f.folder === st.selected;
          return '<button class="setup-folder' + (on ? ' selected' : '') + '" data-setup-folder="' + esc(f.folder) + '">' +
            '<span class="setup-radio' + (on ? ' on' : '') + '"></span>' +
            setupLauncherTile(f.launcher || 'Roblox') +
            '<span class="setup-folder-info"><span class="setup-folder-top"><span class="setup-launcher">' + esc(f.launcher || 'Roblox') + '</span>' +
            (f.emulatorInstalled ? '<span class="setup-badge">Emulator installed</span>' : '') + '</span>' +
            '<span class="setup-folder-sub">' + esc(f.folderName || '') + ' \u00b7 ' + esc(f.folder || '') + '</span></span></button>';
        }).join('') + '</div>';
      }
      body = setupHeadHtml(sol('folder', 'sol-20'), 'Set up Orion', 'Choose the Roblox installation to install into. Roblox and popular launchers are detected automatically.') +
        listHtml +
        '<div class="setup-actions">' +
          '<button class="browser-btn" data-setup-action="browse">' + sol('folder', 'sol-14') + ' Browse folder...</button>' +
          '<button class="browser-btn" data-setup-action="refresh">' + sol('refresh', 'sol-14') + ' Refresh</button>' +
          '<div class="spacer"></div>' +
          '<button class="browser-btn" data-setup-action="close">' + sol('close-circle', 'sol-14') + ' Cancel</button>' +
          '<button class="browser-btn primary" data-setup-action="continue"' + (!st.selected || st.loading ? ' disabled' : '') + '>' + sol('arrow-right', 'sol-14') + ' Continue</button>' +
        '</div>';
    } else if (st.step === 'install') {
      body = setupHeadHtml(sol('download', 'sol-20'), 'Installing into ' + (selected ? (selected.launcher || 'Roblox') : 'Roblox'),
        selected ? ((selected.folderName || '') + ' \u00b7 ' + (selected.folder || '')) : '') +
        '<div class="setup-tasks">' +
          setupTaskHtml('Emulator DLL (RobloxPlayerBeta.dll)', 'emuState', st.emuMsg) +
          setupTaskHtml('Module.dll (latest release)', 'modState', st.modMsg) +
        '</div>' +
        (st.error ? '<div class="setup-error">' + esc(st.error) + '</div>' : '') +
        '<div class="setup-actions"><div class="spacer"></div>' +
          (st.busy ? '' : '<button class="browser-btn" data-setup-action="close">' + sol('close-circle', 'sol-14') + ' Close</button>') +
          (st.busy ? '' : '<button class="browser-btn primary" data-setup-action="continue">' + sol('refresh', 'sol-14') + ' Retry</button>') +
        '</div>';
    } else {
      body = setupHeadHtml(sol('check-circle', 'sol-20'), 'Orion is ready', 'Emulator and module are installed. Launch Roblox to connect.') +
        '<div class="setup-tasks">' +
          setupTaskHtml('Emulator DLL (RobloxPlayerBeta.dll)', 'emuState', st.emuMsg) +
          setupTaskHtml('Module.dll (latest release)', 'modState', st.modMsg) +
        '</div>' +
        '<div class="setup-actions"><div class="spacer"></div>' +
          '<button class="browser-btn" data-setup-action="close">' + sol('check-circle', 'sol-14') + ' Done</button>' +
          '<button class="browser-btn primary" data-setup-action="launch">' + sol('play', 'sol-14') + ' Launch Roblox</button>' +
        '</div>';
    }
    root.innerHTML = '<div class="setup-card" role="dialog" aria-modal="true">' + body + '</div>';
  }

  function runSetupInstall() {
    const st = state.setup;
    if (st.busy) return;
    st.busy = true;
    st.step = 'install';
    st.error = '';
    st.emuState = 'busy';
    st.emuMsg = 'Preparing emulator download...';
    st.emuProgress = 0;
    st.modProgress = 0;
    st.modState = 'idle';
    st.modMsg = '';
    integ.emulatorProgress = { busy: true, percent: 0, message: st.emuMsg };
    renderSetupModal();
    const finish = () => {
      st.busy = false;
      integ.emulatorProgress.busy = false;
      integ.moduleProgress.busy = false;
      st.step = (st.emuState === 'ok' && st.modState === 'ok') ? 'done' : 'install';
      renderSetupModal();
      refreshUpdateViews();
    };
    rpc('emulator:install', { folder: st.selected }, 180000).then((res) => {
      integ.emulatorProgress = Object.assign({}, integ.emulatorProgress || {}, { busy: false, percent: 100 });
      const ok = !!(res && res.ok && res.installed && !res.blocked);
      st.emuState = ok ? 'ok' : 'error';
      st.emuMsg = ok ? ('Installed into ' + (res.folderName || 'Roblox')) : ((res && (res.error || res.message)) || 'Emulator install failed');
      if (!ok) { st.error = st.emuMsg; finish(); return; }
      st.modState = 'busy';
      st.modMsg = 'Checking latest release...';
      st.modProgress = 0;
      renderSetupModal();
      integ.moduleProgress = { busy: true, percent: 0, message: 'Checking module release...' };
      rpc('module:update-check', {}, 30000).then((chk) => {
        if (!chk || !chk.ok) {
          st.modState = 'error';
          st.modMsg = (chk && (chk.error || chk.message)) || 'Update check failed';
          st.error = st.modMsg;
          finish();
          return;
        }
        integ.moduleUpdate = chk;
        if (!chk.available) {
          st.modState = 'ok';
          st.modMsg = chk.message || ('Up to date (v' + (chk.currentVersion || '') + ')');
          state.updateStatus = st.modMsg;
          integ.moduleProgress = { busy: false, percent: 100, message: st.modMsg };
          finish();
          return;
        }
        st.modMsg = 'Preparing module download...';
        integ.moduleProgress = { busy: true, percent: 0, message: st.modMsg };
        renderSetupModal();
        rpc('module:update-install', {}, 180000).then((ins) => {
          integ.moduleProgress = Object.assign({}, integ.moduleProgress || {}, { busy: false, percent: 100 });
          const mok = !!(ins && ins.ok);
          st.modState = mok ? 'ok' : 'error';
          st.modMsg = mok ? (ins.message || ('Installed v' + (ins.latestVersion || ''))) : ((ins && (ins.error || ins.message)) || 'Module install failed');
          if (mok) {
            integ.moduleUpdate = ins;
            state.updateStatus = st.modMsg;
            ensureHomeReleases(true);
          } else {
            st.error = st.modMsg;
          }
          finish();
        }).catch((e) => {
          integ.moduleProgress.busy = false;
          st.modState = 'error';
          st.modMsg = (e && e.message) || 'Module install failed';
          st.error = st.modMsg;
          finish();
        });
      }).catch((e) => {
        integ.moduleProgress.busy = false;
        st.modState = 'error';
        st.modMsg = (e && e.message) || 'Update check failed';
        st.error = st.modMsg;
        finish();
      });
    }).catch((e) => {
      integ.emulatorProgress.busy = false;
      st.emuState = 'error';
      st.emuMsg = (e && e.message) || 'Emulator install failed';
      st.error = st.emuMsg;
      finish();
    });
  }

  function initSetupModal() {
    const root = $('setupModal');
    if (!root) return;
    root.addEventListener('click', (e) => {
      const st = state.setup;
      if (e.target === root) { if (!st.busy) closeSetupModal(); return; }
      const f = e.target.closest('[data-setup-folder]');
      if (f) { st.selected = f.dataset.setupFolder; renderSetupModal(); return; }
      const act = e.target.closest('[data-setup-action]');
      if (!act) return;
      const a = act.dataset.setupAction;
      if (a === 'close') closeSetupModal();
      else if (a === 'refresh') loadSetupFolders();
      else if (a === 'continue') {
        if (st.step === 'pick') {
          if (!st.selected) return;
          st.step = 'install';
          st.emuState = 'idle';
          st.modState = 'idle';
          st.emuMsg = '';
          st.modMsg = '';
          runSetupInstall();
        } else if (st.step === 'install') {
          runSetupInstall();
        }
      } else if (a === 'browse') {
        rpc('emulator:choose-folder', {}, 120000).then((res) => {
          if (res && res.ok) loadSetupFolders();
          else if (res && res.error) toast('Emulator', res.error, 'error');
        }).catch(() => {});
      } else if (a === 'launch') {
        closeSetupModal();
        homeEmulatorLaunch();
      }
    });
  }

  function pollUpdater(n) {
    if (!host || !integ.bridgeOnline || n > 12) return;
    setTimeout(() => {
      if (!integ.bridgeOnline) return;
      bridgeCall('updater.state', {}, 8000).then((r) => {
        if (!r) return;
        integ.update = r;
        state.updateStatus = r.message || state.updateStatus || 'Up to date';
        if (state.view === 'home') renderHome();
        maybeRerenderSettings();
        if (r.updating || r.available) pollUpdater(n + 1);
      }).catch(() => {});
    }, 2500);
  }

  function homeEmulatorLaunch() {
    if (!host) return;
    rpc('emulator:launch-roblox', {}, 15000).then((res) => {
      if (res && !res.ok) toast('Emulator', res.error || 'Could not launch Roblox', 'error');
    }).catch((e) => toast('Emulator', (e && e.message) || 'Could not launch Roblox', 'error'));
  }

  function homeRobloxReinstall(version) {
    if (!host) { toast('Roblox', 'Host is not connected', 'error'); return; }
    if (state.robloxInstall && state.robloxInstall.busy) return;
    const requested = String(version == null ? '' : version).trim();
    state.robloxInstall = {
      busy: true, stage: 'check',
      message: requested ? 'Resolving Roblox version ' + requested + '...' : 'Checking the latest Roblox version (WEAO)...',
      percent: 0, error: '', warning: '', version: '',
    };
    refreshCurrentViewForRobloxUI();
    rpc('roblox:reinstall', requested ? { version: requested } : {}, 900000).then((res) => {
      if (res && res.type === 'robloxReinstall') return;
      if (state.robloxInstall && state.robloxInstall.busy) {
        state.robloxInstall = {
          busy: false, stage: '', percent: 0, message: '', warning: '', version: '',
          error: (res && res.error) || 'Roblox install timed out',
        };
        toast('Roblox', state.robloxInstall.error, 'error');
        refreshCurrentViewForRobloxUI();
      }
    });
  }

  function refreshCurrentViewForRobloxUI() {
    if (state.view === 'home') renderHome();
    else if (state.view === 'settings') {
      if (SETTINGS_TABS[state.settingsSection] && SETTINGS_TABS[state.settingsSection].id === 'updates')
        renderSettingsContent();
    }
  }

  function loadRobloxVersionCatalog(force) {
    if (!host) return;
    const st = state.robloxVersions || (state.robloxVersions = { loading: false, loaded: false, at: 0, entries: [], error: '' });
    if (st.loading) return;
    if (!force && st.loaded && Date.now() - (st.at || 0) < 2 * 60 * 1000) return;
    st.loading = true;
    rpc('roblox:versions', {}, 25000).then((res) => {
      st.loading = false;
      st.at = Date.now();
      if (res && res.ok && Array.isArray(res.entries)) {
        st.entries = res.entries.map((e) => ({
          folder: String((e && e.folder) || ''),
          version: String((e && e.version) || ''),
          date: String((e && e.date) || ''),
          tag: String((e && e.tag) || ''),
          source: String((e && e.source) || ''),
          installed: !!(e && e.installed),
          active: !!(e && e.active),
        })).filter((e) => e.folder);
        st.loaded = true;
        st.error = '';
      } else {
        st.error = (res && res.error) || 'Could not load Roblox versions';
      }
      if (state.view === 'home' && !homeInputFocused()) renderHome();
      else if (state.view === 'settings') maybeRerenderSettings();
    });
  }

  function progressBarHtml(percent, extraClass) {
    const p = Math.max(0, Math.min(100, Number(percent) || 0));
    return '<div class="smooth-progress' + (extraClass ? ' ' + extraClass : '') + '" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(p) + '">' +
      '<div class="smooth-progress-fill" data-progress-fill style="width:' + p + '%"></div></div>';
  }

  // Updates every visible progress bar for a scope directly in place so the
  // CSS width transition animates smoothly instead of being reset by a full
  // card re-render on every progress event.
  function setScopedProgress(scope, percent, message) {
    const p = Math.max(0, Math.min(100, Number(percent) || 0));
    document.querySelectorAll('[data-progress-scope="' + scope + '"]').forEach((root) => {
      const fill = root.querySelector('[data-progress-fill], .smooth-progress-fill');
      if (fill) fill.style.width = p + '%';
      const bar = root.querySelector('.smooth-progress');
      if (bar) bar.setAttribute('aria-valuenow', String(Math.round(p)));
      const text = root.querySelector('[data-progress-text]');
      if (text && message) text.textContent = message;
    });
  }

  function robloxInstallInfo() {
    const emuCfg = integ.emulatorInstall || state.emulatorConfig || null;
    const rob = state.robloxInstall || {};
    const busy = !!rob.busy;
    const version = (emuCfg && emuCfg.robloxVersion) || (state.emulatorConfig && state.emulatorConfig.robloxVersion) || '';
    const folder = (emuCfg && emuCfg.folderName) || (state.emulatorConfig && state.emulatorConfig.folderName) || '';
    const parts = [];
    if (version) parts.push('v' + version);
    if (folder) parts.push(folder);
    const installed = parts.length > 0;
    const label = installed ? parts.join(' \u00b7 ') : (host ? 'Not installed' : 'Demo mode');
    const percent = Number(rob.percent) || 0;
    const status = busy
      ? (rob.message || 'Installing Roblox...')
      : (rob.error || rob.warning || '');
    return { busy, version, folder, installed, label, status, percent, error: !busy && !!rob.error };
  }

  function robloxInstallBlockHtml() {
    const info = robloxInstallInfo();
    const busy = info.busy;
    const catalog = state.robloxVersions || { entries: [] };
    const entries = Array.isArray(catalog.entries) ? catalog.entries : [];
    const selVal = String(state.robloxSelectedVersion || '');
    const selEntry = selVal ? entries.find((e) => e.folder === selVal) : null;
    const latestEntry = entries.find((e) => e.tag === 'Latest') || null;
    const customOpen = !!state.robloxCustomVersionOpen;
    let buttonLabel = '';
    if (customOpen)
      buttonLabel = state.robloxCustomVersion ? String(state.robloxCustomVersion) : 'Custom version...';
    else if (selVal)
      buttonLabel = selEntry
        ? ((selEntry.version ? 'v' + selEntry.version + '  \u00b7  ' : '') + selEntry.folder)
        : selVal;
    else
      buttonLabel = latestEntry
        ? ('Latest  \u00b7  ' + (latestEntry.version ? 'v' + latestEntry.version : latestEntry.folder))
        : 'Latest from WEAO';

    let menuHtml = '';
    if (state.robloxVersionMenuOpen) {
      let items = '<button class="rob-version-item' + (!customOpen && !selVal ? ' active' : '') + '" data-robpick="" data-robpick-custom="0">' +
        '<span class="rob-version-item-main"><span class="rob-version-item-icon">' + sol('download', 'sol-14') + '</span><span class="rob-version-item-info"><span class="rob-version-item-title">Latest from WEAO</span><span class="rob-version-item-sub">' +
        esc(latestEntry && latestEntry.version ? 'v' + latestEntry.version + ' \u00b7 ' + latestEntry.folder : 'Automatically picks the newest Windows build') +
        '</span></span></span>' + (!customOpen && !selVal ? '<span class="rob-version-item-check">' + sol('check-circle', 'sol-14') + '</span>' : '') + '</button>';
      for (const e of entries) {
        const active = !customOpen && selVal === e.folder;
        const tags = [];
        if (e.tag === 'Latest') tags.push('<span class="rob-version-tag latest">Latest</span>');
        if (e.installed) tags.push('<span class="rob-version-tag installed">Installed</span>');
        if (e.active) tags.push('<span class="rob-version-tag active-tag">Active</span>');
        if (e.tag === 'Future' || e.tag === 'Past') tags.push('<span class="rob-version-tag">' + esc(e.tag) + '</span>');
        items += '<button class="rob-version-item' + (active ? ' active' : '') + '" data-robpick="' + esc(e.folder) + '" data-robpick-custom="0">' +
          '<span class="rob-version-item-main"><span class="rob-version-item-info"><span class="rob-version-item-title">' +
          esc(e.version ? 'v' + e.version : e.folder) + '</span><span class="rob-version-item-sub">' + esc(e.folder) + '</span></span></span>' +
          '<span class="rob-version-item-side">' + tags.join('') + (active ? '<span class="rob-version-item-check">' + sol('check-circle', 'sol-14') + '</span>' : '') + '</span></button>';
      }
      if (!entries.length)
        items += '<div class="rob-version-empty">' + (catalog.loading ? 'Loading versions...' : esc(catalog.error || 'No Roblox versions found')) + '</div>';
      items += '<div class="rob-version-sep"></div>' +
        '<button class="rob-version-item' + (customOpen ? ' active' : '') + '" data-robpick="__custom__" data-robpick-custom="1">' +
          '<span class="rob-version-item-main"><span class="rob-version-item-icon">' + si('code', 'si-12') + '</span><span class="rob-version-item-info"><span class="rob-version-item-title">Custom version hash...</span><span class="rob-version-item-sub">Enter a version-... hash manually</span></span></span>' +
        '</button>';
      menuHtml = '<div class="rob-version-menu">' + items + '</div>';
    }
    let html = '<div class="rob-install-block">' +
      '<div class="rob-version-picker' + (state.robloxVersionMenuOpen ? ' open' : '') + '">' +
        '<button class="rob-version-select" data-robpick-toggle="1"' + (busy ? ' disabled' : '') + ' title="Select Roblox version">' +
          '<span class="rob-version-select-text">' + esc(buttonLabel) + '</span><span class="rob-version-caret">\u25be</span>' +
        '</button>' + menuHtml +
      '</div>' +
      '<button class="home-mini-btn primary rob-install-btn" data-robinstall="1"' + (busy ? ' disabled' : '') + ' title="Download and install the selected Roblox version into Roblox\\Versions">' +
        (busy ? sol('refresh', 'sol-14 setup-spin') : sol('download', 'sol-14')) + '<span>' + (busy ? 'Installing...' : 'Install') + '</span>' +
      '</button>' +
    '</div>';
    if (customOpen) {
      html += '<div class="rob-custom-row"><input class="input rob-version-custom" data-robversion value="' + esc(state.robloxCustomVersion || '') +
        '" placeholder="version-xxxxxxxxxxxxxxxx" spellcheck="false" autocomplete="off"' + (busy ? ' disabled' : '') + '></div>';
    }
    return html;
  }

  function initRobloxInstallDelegation() {
    document.addEventListener('click', (e) => {
      const toggle = e.target.closest && e.target.closest('[data-robpick-toggle]');
      if (toggle) {
        e.preventDefault();
        e.stopPropagation();
        if (state.robloxInstall && state.robloxInstall.busy) return;
        state.robloxVersionMenuOpen = !state.robloxVersionMenuOpen;
        loadRobloxVersionCatalog(false);
        refreshCurrentViewForRobloxUI();
        return;
      }
      const pick = e.target.closest && e.target.closest('[data-robpick]');
      if (pick) {
        e.preventDefault();
        e.stopPropagation();
        const val = pick.getAttribute('data-robpick') || '';
        if (pick.getAttribute('data-robpick-custom') === '1' || val === '__custom__') {
          state.robloxCustomVersionOpen = true;
          state.robloxVersionMenuOpen = false;
          refreshCurrentViewForRobloxUI();
          setTimeout(() => { const inp = document.querySelector('[data-robversion]'); if (inp) inp.focus(); }, 0);
        } else {
          state.robloxSelectedVersion = val;
          state.robloxCustomVersionOpen = false;
          state.robloxVersionMenuOpen = false;
          refreshCurrentViewForRobloxUI();
        }
        return;
      }
      const install = e.target.closest && e.target.closest('[data-robinstall]');
      if (install) {
        e.preventDefault();
        e.stopPropagation();
        const requested = state.robloxCustomVersionOpen
          ? String(state.robloxCustomVersion || '').trim()
          : String(state.robloxSelectedVersion || '');
        state.robloxVersionMenuOpen = false;
        homeRobloxReinstall(requested);
        return;
      }
      if (state.robloxVersionMenuOpen && e.target.closest && !e.target.closest('.rob-install-block')) {
        state.robloxVersionMenuOpen = false;
        refreshCurrentViewForRobloxUI();
      }
    });
    document.addEventListener('input', (e) => {
      const el = e.target.closest && e.target.closest('[data-robversion]');
      if (el) {
        state.robloxCustomVersion = el.value;
        state.robloxCustomVersionOpen = true;
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && state.robloxVersionMenuOpen) {
        state.robloxVersionMenuOpen = false;
        refreshCurrentViewForRobloxUI();
        return;
      }
      if (e.key !== 'Enter') return;
      const el = e.target.closest && e.target.closest('[data-robversion]');
      if (!el) return;
      e.preventDefault();
      homeRobloxReinstall(String(state.robloxCustomVersion || '').trim());
    });
  }

  function renderHome() {
    const root = $('view-home');
    if (!root) return;
    const ver = state.version || '1.6.1';
    const rejoinChoice = homeRejoinAccount();
    const acc = rejoinChoice.account || (Array.isArray(state.accounts) && state.accounts[0]) || null;
    const accName = acc ? (acc.displayName || acc.username || 'Account') : 'Guest';
    const memberSince = homeMonthYear(acc && acc.savedAt ? acc.savedAt : Date.now());
    const activeTab = currentTab() || state.tabs[0] || { name: 'Untitled tab' };
    const bridgeOnline = !!integ.bridgeOnline;

    // Rejoin account picker (saved accounts + current Roblox session)
    const accounts = Array.isArray(state.accounts) ? state.accounts : [];
    const choiceName = rejoinChoice.account
      ? (rejoinChoice.account.displayName || rejoinChoice.account.username || 'Account')
      : 'Current session';
    let accountPickerHtml = '';
    if (accounts.length) {
      let optionsHtml = '';
      for (const a of accounts) {
        const aid = String(a.id || '');
        const an = a.displayName || a.username || 'Account';
        const active = !!rejoinChoice.account && String(rejoinChoice.account.id || '') === aid;
        const initial = String(an).trim().charAt(0).toUpperCase() || 'A';
        optionsHtml += '<button class="home-recent-menu-item' + (active ? ' active' : '') + '" data-haction="pick-account" data-account="' + esc(aid) + '">' +
          (a.avatarUrl ? '<img class="home-recent-account-avatar" src="' + esc(a.avatarUrl) + '" alt="" draggable="false">' : '<span class="home-recent-account-avatar fallback">' + esc(initial) + '</span>') +
          '<span class="home-recent-menu-info"><span class="home-recent-menu-name">' + esc(an) + '</span>' +
          (a.username && String(a.username).toLowerCase() !== String(an).toLowerCase() ? '<span class="home-recent-menu-user">@' + esc(a.username) + '</span>' : '') +
          '</span>' + (active ? '<span class="home-recent-menu-check">' + sol('check-circle', 'sol-14') + '</span>' : '') +
        '</button>';
      }
      optionsHtml += '<div class="home-recent-menu-sep"></div>' +
        '<button class="home-recent-menu-item' + (!rejoinChoice.account ? ' active' : '') + '" data-haction="pick-account" data-account="">' +
          '<span class="home-recent-account-avatar fallback">' + si('globe', 'si-12') + '</span>' +
          '<span class="home-recent-menu-info"><span class="home-recent-menu-name">Current Roblox session</span><span class="home-recent-menu-user">Use the account logged into Roblox</span></span>' +
          (!rejoinChoice.account ? '<span class="home-recent-menu-check">' + sol('check-circle', 'sol-14') + '</span>' : '') +
        '</button>';
      accountPickerHtml = '<div class="home-recent-account-wrap">' +
        '<button class="home-recent-account" data-haction="account-menu" title="Account used when rejoining">' +
          (rejoinChoice.account && rejoinChoice.account.avatarUrl
            ? '<img class="home-recent-account-avatar" src="' + esc(rejoinChoice.account.avatarUrl) + '" alt="" draggable="false">'
            : '<span class="home-recent-account-avatar fallback">' + (rejoinChoice.account ? esc(String(choiceName).trim().charAt(0).toUpperCase() || 'A') : si('globe', 'si-12')) + '</span>') +
          '<span class="home-recent-account-name">' + esc(choiceName) + '</span>' +
          '<span class="home-recent-account-caret">\u25be</span>' +
        '</button>' +
        (state.homeAccountMenuOpen ? '<div class="home-recent-menu"><div class="home-recent-menu-label">REJOIN AS</div>' + optionsHtml + '</div>' : '') +
      '</div>';
    } else {
      accountPickerHtml = '<span class="home-recent-account static" title="Uses the account currently logged into Roblox">' +
        '<span class="home-recent-account-avatar fallback">' + si('globe', 'si-12') + '</span>' +
        '<span class="home-recent-account-name">Current session</span></span>';
    }

    // Recently played games (place ids seen from running clients / bridge state)
    if (state.lastPlaceId) noteRecentGame(state.lastPlaceId, { touch: false });
    const recentGames = homeRecentGames();
    const thumbs = ['warm', 'crimson', 'amber', 'cool'];
    let recentHtml = '';
    recentGames.forEach((g, i) => {
      const pid = Number(g.placeId) || 0;
      const playing = (integ.procs || []).some((p) => p && Number(p.placeId) === pid);
      const title = g.name || ('Place ' + pid);
      const icon = g.icon || '';
      const jobId = g.jobId ? String(g.jobId) : '';
      const hasServer = !!jobId;
      const busy = Number(state.rejoinBusyPlaceId) === pid;
      const thumbInner = icon
        ? '<img class="home-game-img" src="' + esc(icon) + '" alt="" draggable="false">'
        : '<span class="home-game-glyph">' + si('play', 'home-game-glyph-ic') + '</span>';
      const metaParts = [];
      if (g.creator) metaParts.push(g.creator);
      if (g.at) metaParts.push(homeAgo(g.at));
      const meta = metaParts.join(' \u00b7 ');
      recentHtml += '<div class="home-game-card' + (busy ? ' is-busy' : '') + '" role="button" tabindex="0" data-haction="rejoin-game" data-place-id="' + pid + '" title="' + esc((hasServer ? 'Rejoin saved server' : 'Play again') + ' \u2014 ' + title) + '">' +
        '<div class="home-game-thumb home-thumb-' + thumbs[i % thumbs.length] + '">' +
          thumbInner +
          '<div class="home-game-shade"></div>' +
          (playing ? '<span class="home-game-badge live"><span class="home-game-live-dot"></span>Playing now</span>' : '') +
          (hasServer ? '<span class="home-game-badge server" title="Saved server ' + esc(jobId) + '">Server saved</span>' : '') +
          '<button class="home-game-open" data-haction="open-game" data-place-id="' + pid + '" title="Open on Roblox" aria-label="Open on Roblox">' + si('globe', 'si-12') + '</button>' +
          '<span class="home-game-rejoin">' + (busy ? si('refresh', 'si-12 spin') + '<span>Joining...</span>' : si('play', 'si-12') + '<span>' + (hasServer ? 'Rejoin' : 'Play again') + '</span>') + '</span>' +
        '</div>' +
        '<div class="home-game-body">' +
          '<div class="home-game-name" title="' + esc(title) + '">' + esc(title) + '</div>' +
          '<div class="home-game-meta"><span class="home-clock"></span><span class="home-game-meta-text">' + esc(meta) + '</span></div>' +
        '</div>' +
      '</div>';
    });
    if (!recentHtml) {
      recentHtml = '<div class="home-empty-card">' +
        '<span class="home-empty-icon">' + si('play', 'si-16') + '</span>' +
        '<div class="home-empty-text"><div class="home-empty-title">No games played yet</div>' +
        '<div class="home-empty-sub">Launch Roblox and join a game \u2014 it will show up here so you can rejoin in one click.</div></div>' +
        (host ? '<button class="home-mini-btn primary" data-haction="emu-launch">' + si('play', 'si-12') + '<span>Launch Roblox</span></button>' : '') +
      '</div>';
    }

    // Activity heatmap: 16 weeks x 7 days (Mon..Sun) from real recorded activity
    const weeks = 16;
    const dayLabels = ['Mon', '', 'Wed', '', 'Fri', '', 'Sun'];
    const actMap = (state.activity && typeof state.activity === 'object') ? state.activity : {};
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayDow = (today.getDay() + 6) % 7; // 0 = Monday
    const gridStart = new Date(today.getTime());
    gridStart.setDate(gridStart.getDate() - todayDow - (weeks - 1) * 7);
    const levelOf = (n) => (n <= 0 ? 0 : n <= 2 ? 1 : n <= 5 ? 2 : 3);
    const months = [];
    let lastMonth = -1;
    for (let w = 0; w < weeks; w++) {
      const md = new Date(gridStart.getTime());
      md.setDate(md.getDate() + w * 7);
      if (md.getMonth() !== lastMonth) {
        lastMonth = md.getMonth();
        months.push(md.toLocaleString('en-US', { month: 'short' }));
      }
    }
    let cellsHtml = '';
    let weekInject = 0;
    let weekActive = 0;
    for (let w = 0; w < weeks; w++) {
      cellsHtml += '<div class="home-heat-col">';
      for (let r = 0; r < 7; r++) {
        const d = new Date(gridStart.getTime());
        d.setDate(d.getDate() + w * 7 + r);
        if (d.getTime() > today.getTime()) {
          cellsHtml += '<span class="home-heat-cell lvl-0 is-future"></span>';
          continue;
        }
        const entry = actMap[activityKey(d)] || null;
        const inj = entry ? Number(entry.inject || 0) : 0;
        const ex = entry ? Number(entry.exec || 0) : 0;
        const total = inj + ex;
        if (w === weeks - 1) {
          weekInject += inj;
          if (total > 0) weekActive++;
        }
        const tip = activityKey(d) + ': ' + inj + ' injection' + (inj === 1 ? '' : 's') + ', ' + ex + ' execution' + (ex === 1 ? '' : 's');
        cellsHtml += '<span class="home-heat-cell lvl-' + levelOf(total) + '" title="' + esc(tip) + '"></span>';
      }
      cellsHtml += '</div>';
    }
    const monthHtml = months.map((m) => '<span>' + esc(m) + '</span>').join('');

    // Changelog cards — live from github.com/Orion-Executor/Module releases
    const changelog = state.homeReleases || HOME_RELEASES_FALLBACK.map(parseHomeRelease);
    let changelogHtml = '';
    for (const c of changelog) {
      let rows = '';
      for (const [tag, text] of c.rows) {
        rows += '<div class="home-cl-row"><span class="home-cl-tag">' + esc(tag) + '</span><span class="home-cl-text">' + esc(text) + '</span></div>';
      }
      changelogHtml += '<div class="home-cl-card">' +
        '<div class="home-cl-head">' +
          '<span class="home-cl-ver">' + esc(c.ver) + '</span>' +
          '<div class="home-cl-headinfo">' +
            '<div class="home-cl-title">' + esc(c.title) + '</div>' +
            '<div class="home-cl-sub">' + esc(c.date) + ' · ' + c.changes + ' change' + (c.changes === 1 ? '' : 's') + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="home-cl-rows">' + rows + '</div>' +
        '<button class="home-cl-link" data-haction="releases">Release notes <span class="home-arrow">›</span></button>' +
      '</div>';
    }

    // Hero background: most recently played game's icon, blurred.
    const place = homeRecentPlace();
    const placeId = place ? Number(place.placeId || 0) : 0;
    if (placeId && state.lastPlaceId !== placeId) { state.lastPlaceId = placeId; persistSoon(); }
    const heroUrl = placeId ? ensureHomeThumb(placeId) : '';
    const heroBgClass = 'home-hero-bg' + (heroUrl ? ' has-image' : '');
    const heroBgStyle = heroUrl ? ' style="background-image:url(\'' + esc(heroUrl) + '\')"' : '';

    // Update card state
    const emuCfg = integ.emulatorInstall || state.emulatorConfig || null;
    const emuAttached = !!state.emulatorAttached || !!integ.emulatorAttached;
    const emuBusy = !!integ.emuBusy;
    const emuInstalled = !!(emuCfg && emuCfg.installed);
    const emuBlocked = !!(emuCfg && emuCfg.blocked);
    const emuNoModule = !!(emuCfg && emuCfg.moduleAvailable === false);
    const emuRunning = !!(emuCfg && emuCfg.robloxRunning);
    let emuText = 'Not installed', emuCls = 'warn';
    if (emuAttached) { emuText = 'Attached'; emuCls = ''; }
    else if (!host) { emuText = 'Demo mode'; emuCls = 'dim'; }
    else if (emuBusy) { emuText = 'Installing...'; emuCls = ''; }
    else if (emuInstalled) { emuText = 'Installed'; emuCls = ''; }
    else if (emuBlocked) { emuText = emuRunning ? 'Close Roblox to install' : 'Blocked'; emuCls = 'warn'; }
    else if (emuNoModule) { emuText = 'Module missing'; emuCls = 'warn'; }
    const emuFolder = emuCfg && (emuCfg.folderName || emuCfg.folder) ? String(emuCfg.folderName || emuCfg.folder) : '';
    const emuPath = emuCfg && emuCfg.folder ? String(emuCfg.folder) : '';
    const emuLauncher = emuCfg && emuCfg.launcher ? String(emuCfg.launcher) : '';
    const emuVer = emuCfg && emuCfg.emulatorVersion ? String(emuCfg.emulatorVersion) : '1.1.6';
    const upd = integ.update || null;
    const hostUpd = integ.moduleUpdate || null;
    const updateAvail = !!(hostUpd && hostUpd.available) || !!(upd && upd.available);
    const updateBusy = !!(integ.moduleInstallBusy || integ.moduleCheckBusy) || !!(upd && upd.updating);
    const checkingUpdate = state.updateStatus === 'Checking...' || updateBusy;
    const emuInstallDisabled = emuBusy || emuNoModule;
    const emuNote = emuCfg && emuCfg.message && (!emuInstalled || emuBlocked) && !emuAttached ? String(emuCfg.message) : '';
    const robInfo = robloxInstallInfo();
    const robBusy = robInfo.busy;
    const robInstalled = robInfo.installed;
    const robLabel = robInfo.label;
    const robStatus = robInfo.status;
    const robError = robInfo.error;
    const modProg = integ.moduleProgress || {};
    const emuProg = integ.emulatorProgress || {};
    const modProgressBusy = !!integ.moduleInstallBusy || !!modProg.busy;
    const emuProgressBusy = !!integ.emulatorInstallBusy || !!emuProg.busy;

    root.innerHTML =
      '<div class="home-page"><div class="home-inner">' +
        '<div class="home-hero">' +
          '<div class="home-hero-glow" aria-hidden="true"></div>' +
          '<div class="' + heroBgClass + '" id="homeHeroBg"' + heroBgStyle + ' aria-hidden="true"></div>' +
          '<div class="home-hero-shade" aria-hidden="true"></div>' +
          '<div class="home-hero-text">' +
            '<h1 class="home-greeting">' + homeGreeting() + ', ' + esc(accName) + '</h1>' +
            '<div class="home-hero-sub">Take control of everything, in one place.</div>' +
          '</div>' +
          '<div class="home-hero-continue">' +
            '<div class="home-continue-thumb">' + LUA_LOGO_SVG + '</div>' +
            '<div class="home-continue-info">' +
              '<div class="home-continue-title">Continue in ' + esc(activeTab.name.replace(/\.(lua|luau)$/i, '')) + '</div>' +
              '<div class="home-continue-sub"><span class="dot ' + (bridgeOnline ? 'green' : 'muted') + '"></span>' + (bridgeOnline ? 'Bridge connected' : 'Ready to execute') + '</div>' +
            '</div>' +
            '<button class="home-join-btn" data-haction="continue">' + si('play', 'si-12') + '<span>Continue</span></button>' +
          '</div>' +
        '</div>' +

        '<div class="home-cols">' +
          '<div class="home-col-main">' +
            '<div class="home-sec-head"><span class="home-sec-title">Recently played</span>' +
              '<div class="home-recent-head-actions">' + accountPickerHtml + '<button class="home-sec-link" data-haction="open-games">Browse games <span class="home-arrow">›</span></button></div></div>' +
            '<div class="home-recent-grid">' + recentHtml + '</div>' +

            '<div class="home-sec-head home-sec-gap"><span class="home-sec-title">Changelog</span>' +
              '<button class="home-sec-link" data-haction="releases">All releases <span class="home-arrow">›</span></button></div>' +
            '<div class="home-changelog-grid">' + changelogHtml + '</div>' +
          '</div>' +

          '<div class="home-col-side">' +
            '<div class="home-card home-activity">' +
              '<div class="home-card-head">' +
                '<span class="home-card-title">Activity</span>' +
                '<span class="home-activity-range">' + esc(months[0] || '') + ' to ' + esc(months[months.length - 1] || '') + '</span>' +
              '</div>' +
              '<div class="home-heat-months">' + monthHtml + '</div>' +
              '<div class="home-heat-wrap">' +
                '<div class="home-heat-days">' + dayLabels.map((d) => '<span>' + d + '</span>').join('') + '</div>' +
                '<div class="home-heat-grid">' + cellsHtml + '</div>' +
              '</div>' +
              '<div class="home-activity-foot">' + weekInject + ' injection' + (weekInject === 1 ? '' : 's') + ' this week, ' + weekActive + ' active day' + (weekActive === 1 ? '' : 's') + '</div>' +
            '</div>' +

            '<div class="home-card home-account home-updates">' +
              '<div class="home-acc-head">' +
                '<div>' +
                  '<div class="home-acc-name">Updates</div>' +
                  '<div class="home-acc-since">Module, emulator and client ' + esc(ver) + '</div>' +
                '</div>' +
                '<button class="home-sec-link" data-haction="updates-settings">Settings <span class="home-arrow">›</span></button>' +
              '</div>' +
              '<div class="home-acc-rows">' +
                '<div class="home-acc-row"><span class="home-acc-k">Module</span><span class="home-acc-v"><span class="home-status-pill ' + (bridgeOnline ? 'on' : 'off') + '"><span class="dot ' + (bridgeOnline ? 'green' : 'muted') + '"></span>' + (bridgeOnline ? 'Active' : 'Offline') + '</span></span></div>' +
                '<div class="home-acc-row"><span class="home-acc-k">Module update</span><span class="home-acc-v"><span class="home-update-status">' + esc(state.updateStatus || 'Up to date') + '</span>' +
                  (updateAvail && !updateBusy ? '<button class="home-mini-btn primary" data-haction="install-update">' + si('plug', 'si-12') + '<span>Install</span></button>' : '') +
                  '<button class="home-mini-btn" data-haction="check-update"' + (checkingUpdate ? ' disabled' : '') + '>' + si('refresh', 'si-12') + '<span>Check</span></button></span></div>' +
                (modProgressBusy ? '<div class="home-acc-row home-acc-note" data-progress-scope="module"><div class="home-progress-wrap"><div class="home-emu-note" data-progress-text>' + esc(modProg.message || 'Installing module...') + '</div>' + progressBarHtml(modProg.percent || 0) + '</div></div>' : '') +
                '<div class="home-acc-row"><span class="home-acc-k">Emulator</span><span class="home-acc-v"><span class="' + emuCls + '" title="' + esc((emuCfg && emuCfg.message) || '') + '">' + esc(emuText) + '</span>' +
                  (host ? '<button class="home-mini-btn' + (emuInstalled || emuAttached ? '' : ' primary') + '" data-haction="emu-install"' + (emuInstallDisabled ? ' disabled' : '') + '>' + si('plug', 'si-12') + '<span>' + (emuInstalled ? 'Reinstall' : 'Install') + '</span></button>' : '') +
                  '<button class="home-mini-btn" data-haction="check-emulator"' + (emuBusy ? ' disabled' : '') + '>' + si('refresh', 'si-12') + '<span>Recheck</span></button></span></div>' +
                (emuNote ? '<div class="home-acc-row home-acc-note"><span class="home-emu-note">' + esc(emuNote) + '</span></div>' : '') +
                (emuProgressBusy ? '<div class="home-acc-row home-acc-note" data-progress-scope="emulator"><div class="home-progress-wrap"><div class="home-emu-note" data-progress-text>' + esc(emuProg.message || 'Installing emulator...') + '</div>' + progressBarHtml(emuProg.percent || 0) + '</div></div>' : '') +
                '<div class="home-acc-row"><span class="home-acc-k">Roblox client</span><span class="home-acc-v"><span class="home-emu-meta" title="' + esc(emuPath) + '">' + esc(robLabel) + '</span>' +
                  (host ? '<button class="home-mini-btn' + (robInstalled ? '' : ' primary') + '" data-haction="roblox-reinstall"' + (robBusy ? ' disabled' : '') + ' title="Download the latest Roblox version from WEAO and reinstall it">' + (robBusy ? sol('refresh', 'sol-14 setup-spin') : sol('download', 'sol-14')) + '<span>' + (robBusy ? 'Installing...' : (robInstalled ? 'Reinstall' : 'Install')) + '</span></button>' : '') +
                '</span></div>' +
                '<div class="home-acc-row"><span class="home-acc-k">Install version</span><div class="home-acc-v home-version-row">' +
                  (host ? robloxInstallBlockHtml() : '<span class="home-acc-v dim">Demo mode</span>') +
                '</div></div>' +
                (robStatus ? '<div class="home-acc-row home-acc-note" data-progress-scope="roblox"><div class="home-progress-wrap"><div class="home-emu-note' + (robError ? ' error' : '') + '" data-progress-text>' + esc(robStatus) + '</div>' + (robBusy ? progressBarHtml(robInfo.percent || 0) : '') + '</div></div>' : '') +
                '<div class="home-acc-row"><span class="home-acc-k">Emulator build</span><span class="home-acc-v"><span class="home-emu-meta" title="' + esc(emuPath) + '">v' + esc(emuVer) + (emuLauncher ? ' · ' + esc(emuLauncher) : '') + (emuFolder ? ' · ' + esc(emuFolder) : '') + '</span></span></div>' +
                '<div class="home-acc-row"><span class="home-acc-k">Roblox folder</span><span class="home-acc-v">' + (host ? '<button class="home-mini-btn" data-haction="emu-folder"' + (emuBusy ? ' disabled' : '') + '>' + si('folder', 'si-12') + '<span>Choose</span></button><button class="home-mini-btn" data-haction="emu-launch">' + si('play', 'si-12') + '<span>Launch</span></button>' : '<span class="home-acc-v dim">Demo mode</span>') + '</span></div>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div></div>';
    loadRobloxVersionCatalog(false);
    ensureHomeReleases();
  }

  function bindHomeEvents() {
    const root = $('view-home');
    if (!root) return;
    root.addEventListener('click', (e) => {
      const clickedMenu = e.target.closest('.home-recent-account-wrap');
      if (state.homeAccountMenuOpen && !clickedMenu) {
        state.homeAccountMenuOpen = false;
        renderHome();
      }
      const btn = e.target.closest('[data-haction]');
      if (!btn) return;
      const act = btn.dataset.haction;
      if (act === 'open-game') {
        const pid = Number(btn.dataset.placeId || 0);
        if (pid > 0) {
          const url = 'https://www.roblox.com/games/' + pid;
          if (host) post({ type: 'browser:open', url });
          else window.open(url, '_blank', 'noopener');
        }
      } else if (act === 'rejoin-game') {
        const pid = Number(btn.dataset.placeId || 0);
        const entry = (state.recentGames || []).find((g) => g && Number(g.placeId) === pid);
        if (entry) rejoinRecentGame(entry);
      } else if (act === 'account-menu') {
        state.homeAccountMenuOpen = !state.homeAccountMenuOpen;
        renderHome();
      } else if (act === 'pick-account') {
        state.rejoinAccountId = btn.dataset.account || '';
        state.homeAccountMenuOpen = false;
        persistSoon();
        renderHome();
      } else if (act === 'open-games') {
        const url = 'https://www.roblox.com/discover';
        if (host) post({ type: 'browser:open', url });
        else window.open(url, '_blank', 'noopener');
      } else if (act === 'all-scripts') {
        navigate('scripts');
      } else if (act === 'continue') {
        navigate('editor');
      } else if (act === 'manage') {
        navigate('accounts');
      } else if (act === 'updates-settings') {
        const idx = SETTINGS_TABS.findIndex((t) => t.id === 'updates');
        if (idx >= 0) state.settingsSection = idx;
        navigate('settings');
      } else if (act === 'check-update') {
        homeCheckUpdates();
      } else if (act === 'check-emulator') {
        homeCheckEmulator();
      } else if (act === 'install-update') {
        homeInstallUpdate();
      } else if (act === 'emu-install') {
        openSetupModal('pick');
      } else if (act === 'emu-folder') {
        openSetupModal('pick');
      } else if (act === 'emu-launch') {
        homeEmulatorLaunch();
      } else if (act === 'roblox-reinstall') {
        homeRobloxReinstall('');
      } else if (act === 'releases') {
        const url = 'https://github.com/Orion-Executor/Module/releases';
        if (host) post({ type: 'browser:open', url });
        else toast('Releases', 'github.com/Orion-Executor/Module/releases');
      }
    });
    root.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && state.homeAccountMenuOpen) {
        state.homeAccountMenuOpen = false;
        renderHome();
        return;
      }
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const card = e.target.closest('.home-game-card');
      if (!card || e.target.closest('button')) return;
      e.preventDefault();
      const pid = Number(card.dataset.placeId || 0);
      const entry = (state.recentGames || []).find((g) => g && Number(g.placeId) === pid);
      if (entry) rejoinRecentGame(entry);
    });
  }

  function renderAccounts() {
    const root = $('view-accounts');
    if (!root) return;
    const accounts = Array.isArray(state.accounts) ? state.accounts : [];
    const online = !!integ.bridgeOnline;
    const statusText = online ? 'Ready' : 'Module required';
    const statusKind = online ? 'green' : 'muted';

    let html = '<div class="accounts-page"><div class="accounts-inner">';

    // Header
    html += '<div class="accounts-header">' +
      '<div class="accounts-header-info">' +
        '<h2 class="accounts-title">Accounts</h2>' +
        '<div class="accounts-subtitle">Manage Roblox accounts and launch them side by side' +
          ' <span class="accounts-sep">·</span> <span class="dot ' + statusKind + '"></span><span class="accounts-status">' + statusText + '</span></div>' +
      '</div>' +
      '<div class="accounts-header-actions">' +
        '<button class="browser-btn" data-aaction="refresh"' + (state.accountsBusy ? ' disabled' : '') + '>' + ai('refresh') + '<span>Refresh</span></button>' +
        '<button class="browser-btn primary" data-aaction="toggle-add">' + ai('plus') + '<span>Add account</span></button>' +
      '</div>' +
    '</div>';

    // Add-account card
    if (state.addAccountOpen) {
      html += '<div class="accounts-section-gap"></div>' +
        '<div class="accounts-card accounts-add-card">' +
          '<div class="accounts-add-title">Log in with your browser (recommended)</div>' +
          '<div class="accounts-add-desc">Opens a Roblox sign-in window so you can copy your account cookie. It gets its own session, so logging out in your browser won\'t break it.</div>' +
          '<button class="browser-btn primary" data-aaction="browser-login"' + (state.addAccountBusy ? ' disabled' : '') + '>' + ai('globe') + '<span>Log in with browser</span></button>' +
          '<div class="accounts-divider"></div>' +
          '<div class="accounts-add-title">Or paste a cookie</div>' +
          '<div class="accounts-add-desc">Paste the account\'s .ROBLOSECURITY value. Only add accounts you own; this is a full login.</div>' +
          '<textarea class="accounts-cookie-input" data-acookie placeholder=".ROBLOSECURITY=..." spellcheck="false" rows="2"></textarea>' +
          (state.addAccountError ? '<div class="accounts-error">' + esc(state.addAccountError) + '</div>' : '') +
          '<div class="accounts-add-actions">' +
            '<button class="browser-btn" data-aaction="toggle-add">Cancel</button>' +
            '<button class="browser-btn primary" data-aaction="submit-cookie"' + (state.addAccountBusy ? ' disabled' : '') + '>' + (state.addAccountBusy ? 'Verifying...' : 'Verify &amp; save') + '</button>' +
          '</div>' +
        '</div>';
    }

    // Multi-instance
    html += '<div class="accounts-section-label">MULTI-INSTANCE</div>' +
      '<div class="accounts-card">' +
        '<div class="accounts-row">' +
          '<div class="accounts-row-icon">' + ai('mutex') + '</div>' +
          '<div class="accounts-row-info">' +
            '<div class="accounts-row-title">Mutex bypass</div>' +
            '<div class="accounts-row-desc">Holds Roblox\'s singleton mutexes so several clients can run at once while launching saved accounts.</div>' +
          '</div>' +
          '<span class="accounts-badge">Managed by emulator</span>' +
        '</div>' +
      '</div>';

    // Quick join
    html += '<div class="accounts-section-label">QUICK JOIN (OPTIONAL)</div>' +
      '<div class="accounts-card">' +
        '<div class="accounts-two-col">' +
          '<label class="accounts-field"><span>Place ID</span><input class="input" data-aquick="placeId" value="' + esc(state.quickJoin.placeId) + '" placeholder="e.g. 606849621" spellcheck="false"></label>' +
          '<label class="accounts-field"><span>Job ID</span><input class="input" data-aquick="jobId" value="' + esc(state.quickJoin.jobId) + '" placeholder="Server instance ID" spellcheck="false"></label>' +
        '</div>' +
        '<div class="accounts-quick-hint">' + (quickJoinTarget().placeId
          ? 'Launch will join Place ' + quickJoinTarget().placeId + (quickJoinTarget().jobId ? ' on the saved server' : '') + ' as the selected account. Clear the fields to open Roblox home.'
          : 'Leave empty to open Roblox home, or fill Place ID (and optional Job ID) to join directly when launching an account.') + '</div>' +
      '</div>';

    // Saved accounts
    html += '<div class="accounts-section-label">SAVED ACCOUNTS</div>';
    if (!accounts.length) {
      html += '<div class="accounts-card accounts-empty">' +
        '<div class="accounts-empty-icon">' + ai('user') + '</div>' +
        '<div class="accounts-empty-title">No accounts yet</div>' +
        '<div class="accounts-empty-sub">Use Add account to log in with your browser or paste a cookie.</div>' +
      '</div>';
    } else {
      html += '<div class="accounts-list">';
      for (const acc of accounts) {
        const accId = String(acc.id || '');
        const uname = String(acc.username || 'Account');
        const disp = String(acc.displayName || '');
        const avatarUrl = String(acc.avatarUrl || '');
        const initial = disp.trim().charAt(0).toUpperCase() || uname.trim().charAt(0).toUpperCase() || 'A';
        const meta = [];
        if (acc.userId) meta.push('ID ' + acc.userId);
        meta.push('last used ' + (formatLastUsed(acc.lastUsedAt || acc.savedAt) || 'unknown'));
        if (acc.hasCookie === false) meta.push('Cookie missing');
        html += '<div class="accounts-card account-card" data-account="' + esc(accId) + '">' +
          '<span class="account-avatar">' +
            (avatarUrl ? '<img src="' + esc(avatarUrl) + '" alt="" loading="lazy" onerror="this.remove()">' : '') +
            '<span class="account-avatar-fallback">' + esc(initial) + '</span>' +
          '</span>' +
          '<div class="account-info">' +
            '<div class="account-name-row"><span class="account-display" title="' + esc(disp || uname) + '">' + esc(disp || uname) + '</span>' +
              (disp && disp.toLowerCase() !== uname.toLowerCase() ? '<span class="account-username">@' + esc(uname) + '</span>' : '') +
            '</div>' +
            '<div class="account-meta">' + esc(meta.join('  ·  ')) + '</div>' +
          '</div>' +
          '<div class="account-actions">' +
            '<button class="browser-btn primary account-action-btn" data-aaction="launch" data-account="' + esc(accId) + '"' + (state.accountsBusy ? ' disabled' : '') + ' title="' + (quickJoinTarget().placeId ? 'Join Place ' + quickJoinTarget().placeId + ' as this account' : 'Launch Roblox as this account') + '">' + (quickJoinTarget().placeId ? 'Join' : 'Launch') + '</button>' +
            '<button class="browser-btn icon-btn account-action-btn" data-aaction="copy-cookie" data-account="' + esc(accId) + '" title="Copy .ROBLOSECURITY cookie"' + (acc.hasCookie === false ? ' disabled' : '') + '>' + ai('copy') + '</button>' +
            '<button class="browser-btn icon-btn account-action-btn" data-aaction="delete" data-account="' + esc(accId) + '" title="Remove account"' + (state.accountsBusy ? ' disabled' : '') + '>' + ai('trash') + '</button>' +
          '</div>' +
        '</div>';
      }
      html += '</div>';
    }
    html += '</div></div>';
    root.innerHTML = html;

    const cookieBox = root.querySelector('[data-acookie]');
    if (cookieBox && state.accountCookie) cookieBox.value = state.accountCookie;

    root.querySelectorAll('[data-acookie]').forEach((el) => {
      el.addEventListener('input', () => { state.accountCookie = el.value; });
    });
    root.querySelectorAll('[data-aquick]').forEach((el) => {
      el.addEventListener('input', () => { state.quickJoin[el.dataset.aquick] = el.value; });
    });
    root.querySelectorAll('[data-aaction]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.aaction;
        const accountId = btn.dataset.account;
        if (action === 'refresh') {
          if (host) rpc('accounts:list');
        } else if (action === 'toggle-add') {
          state.addAccountOpen = !state.addAccountOpen;
          state.addAccountError = '';
          renderAccounts();
        } else if (action === 'browser-login') {
          if (!host) { toast('Accounts', 'Host is not connected', 'error'); return; }
          post({ type: 'browser:open', url: 'https://www.roblox.com/login' });
          toast('Accounts', 'Roblox sign-in opened in your browser — copy the .ROBLOSECURITY cookie and paste it below');
        } else if (action === 'submit-cookie') {
          const cookie = String(state.accountCookie || '').trim();
          if (!cookie) { state.addAccountError = 'Paste a .ROBLOSECURITY cookie first.'; renderAccounts(); return; }
          state.addAccountBusy = true;
          state.addAccountError = '';
          renderAccounts();
          rpc('accounts:add-cookie', { cookie }, 25000).then((res) => {
            state.addAccountBusy = false;
            if (res && res.ok) {
              state.accountCookie = '';
              state.addAccountOpen = false;
              toast('Accounts', 'Added account ' + (res.username || ''), 'success');
            } else {
              state.addAccountError = (res && res.error) || 'Could not verify cookie';
            }
            renderAccounts();
          });
        } else if (action === 'launch') {
          launchAccounts([accountId]);
        } else if (action === 'delete') {
          deleteSavedAccount(accountId);
        } else if (action === 'copy-cookie') {
          if (!host) return;
          rpc('accounts:copy-cookie', { accountId }, 10000).then((res) => {
            if (res && res.ok && res.cookie) copyText(res.cookie, 'Accounts', 'Copied .ROBLOSECURITY cookie');
            else toast('Accounts', (res && res.error) || 'Could not read cookie', 'error');
          });
        }
      });
    });
  }

  function renderInstances() {
    const root = $('view-instances');
    if (!root) return;
    const rows = clientRows();
    const connected = state.instances.length;
    const batchCount = state.batches.length;
    if (!batchCount) state.batchOffset = 0;
    else if (state.batchOffset >= batchCount) state.batchOffset = batchCount - 1;
    const hasBatch = batchCount > 0;
    const batch = hasBatch ? state.batches[batchCount - 1 - state.batchOffset] : null;
    const self = state.instances.find((i) => i.isSelf);
    const emuInstall = host ? integ.emulatorInstall : null;
    const emuModuleMissing = !!(emuInstall && emuInstall.moduleAvailable === false);
    const emuBlocked = !!(emuInstall && (emuInstall.blocked || !emuInstall.installed));
    const emuAttachBlocked = emuBlocked || emuModuleMissing;
    const emuWarn = emuAttachBlocked ? emulatorInstallWarning() : '';
    const emuWarnTitle = emuModuleMissing ? 'Module.dll not found - attach disabled' : 'Emulator not installed - attach disabled';
    const modeLabels = { All: 'All', Selected: 'Selected', Current: 'Current' };
    const statusColors = { Success: '#4ADE80', Failed: '#F87171', Queued: '#A99BB1', Running: '#C58BFB', Sending: '#A99BB1', Pending: '#6F6180' };

    let html = '<div class="inst-head">' +
      '<span class="title">Instances</span>' +
      '<span class="inst-connected"><span class="dot ' + (connected > 0 ? 'green' : 'muted') + '"></span><span>' + rows.length + ' client' + (rows.length === 1 ? '' : 's') + (connected ? '  \u2022  ' + connected + ' connected' : '') + '</span></span>' +
      '<div class="spacer"></div>';
    if (hasBatch) {
      html += '<span class="batch-label">Batch ' + (batchCount - state.batchOffset) + '/' + batchCount + '</span>' +
        '<button class="browser-btn nav-btn" data-iaction="older"' + (state.batchOffset + 1 < batchCount ? '' : ' disabled') + '>&lt;</button>' +
        '<button class="browser-btn nav-btn" data-iaction="newer"' + (state.batchOffset > 0 ? '' : ' disabled') + '>&gt;</button>' +
        '<button class="browser-btn" data-iaction="copy-logs">Copy logs</button>';
    }
    if (connected > 1 && self) html += '<button class="browser-btn primary" data-iaction="join-same">Join Same Server</button>';
    html += '</div><div class="inst-scroll">';
    if (emuAttachBlocked) {
      html += '<div class="inst-warning">' + si('stop') + '<div><div class="inst-warning-title">' + esc(emuWarnTitle) + '</div>' +
        '<div class="inst-warning-text">' + esc(emuWarn) + '</div></div></div>';
    }
    html += '<div class="clients-head">' +
      '<span class="clients-title">' + si('plug') + '<span>CLIENTS</span></span>' +
      '<span class="clients-count">' + rows.length + ' open</span>' +
      (rows.length ? '<span class="clients-hint">Click a connected row to select it</span>' : '') +
      '</div>';
    html += '<div class="clients-panel">';
    if (!rows.length) {
      html += '<div class="clients-empty">' + si('plug') + '<div class="clients-empty-title">No clients found</div>' +
        '<div class="clients-empty-sub">Open Roblox and clients will appear here automatically</div></div>';
    } else {
      html += '<div class="clients-grid">';
      for (const row of rows) {
        const inst = row.inst;
        const proc = row.proc;
        const sel = inst && state.selectedInstances.has(inst.id);
        const username = (proc && proc.username) || (inst && inst.username) || '';
        const displayName = (proc && proc.displayName) || username || (proc && proc.title) || 'Roblox Client';
        const primaryName = username || displayName || 'Roblox Client';
        const secondaryName = (username && displayName && username.toLowerCase() !== displayName.toLowerCase()) ? displayName : '';
        const avatarUrl = (proc && proc.avatarUrl) || '';
        const placeId = (inst && inst.placeId) || (proc && proc.placeId) || 0;
        const initial = String(primaryName || 'R').trim().charAt(0).toUpperCase() || 'R';
        const metaParts = [];
        if (placeId) metaParts.push('Place ' + placeId);
        metaParts.push('PID ' + row.pid);
        if (inst && inst.port) metaParts.push(':' + inst.port);
        else if (proc && proc.startTime) { const d = new Date(Number(proc.startTime)); metaParts.push('started ' + d.toTimeString().slice(0, 5)); }
        const meta = metaParts.join('  \u2022  ');
        const avatarHtml = '<span class="client-avatar">' +
          (avatarUrl ? '<img src="' + esc(avatarUrl) + '" alt="" loading="lazy" onerror="this.remove()">' : '') +
          '<span class="client-avatar-fallback">' + esc(initial) + '</span></span>';
        html += '<div class="inst-row client-card' + (sel ? ' selected' : '') + (!row.injected ? ' not-injected' : '') + '" data-inst="' + esc(inst ? inst.id : '') + '" data-pid="' + row.pid + '">' +
          (inst
            ? '<span class="inst-check" title="Toggle selection for Selected mode">' + (sel ? '<svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>' : '') + '</span>'
            : '<span class="inst-check inst-check-empty" title="Launch Roblox to connect this client"></span>') +
          avatarHtml +
          '<div class="client-card-info">' +
            '<div class="client-card-top">' +
              '<span class="inst-title" title="' + esc(primaryName) + '">' + esc(primaryName) + '</span>' +
              (secondaryName ? '<span class="client-username">' + esc(secondaryName) + '</span>' : '') +
              (inst && inst.isSelf ? '<span class="inst-this">THIS</span>' : '') +
              (placeId ? '<span class="client-place">Place ' + esc(String(placeId)) + '</span>' : '') +
            '</div>' +
            '<div class="client-card-meta">' + esc(meta) + '</div>' +
          '</div>' +
          '<div class="client-card-actions">' +
            (row.connected
              ? '<span class="inst-status-pill injected">CONNECTED</span>'
              : (row.injected ? '<span class="inst-status-pill">CONNECTING</span>' : '<span class="inst-status-pill">NOT CONNECTED</span>')) +
            '<div class="client-card-buttons">' +
              '<button class="browser-btn inst-save-btn" data-iaction="save-account" data-pid="' + row.pid + '"' + (state.savingPid === row.pid ? ' disabled' : '') + '>' + (state.savingPid === row.pid ? 'Saving...' : 'Save') + '</button>' +
            '</div>' +
          '</div>' +
          '</div>';
      }
      html += '</div>';
    }
    html += '</div>';

    // Saved accounts (cookie jars) - always framed, accounts added inside.
    const accounts = Array.isArray(state.accounts) ? state.accounts : [];
    const selectedAccountCount = state.selectedAccounts.size;
    html += '<div class="inst-section-gap"></div>';
    html += '<div class="clients-head accounts-head">' +
      '<span class="clients-title">' + si('save') + '<span>SAVED ACCOUNTS</span></span>' +
      '<span class="clients-count">' + accounts.length + ' saved</span>' +
      '<span class="clients-hint">' + (selectedAccountCount ? selectedAccountCount + ' selected for launch' : 'Save a client account with its cookies, then launch it any time') + '</span>' +
      '<button class="browser-btn primary accounts-launch-btn" data-iaction="launch-selected"' + (selectedAccountCount && !state.accountsBusy ? '' : ' disabled') + '>' +
        (state.accountsBusy ? 'Launching...' : 'Launch Selected' + (selectedAccountCount ? ' (' + selectedAccountCount + ')' : '')) + '</button>' +
      '</div>';
    html += '<div class="clients-panel accounts-panel">';
    if (!accounts.length) {
      html += '<div class="clients-empty">' + si('save') + '<div class="clients-empty-title">No saved accounts yet</div>' +
        '<div class="clients-empty-sub">Use Save on a client card to store its account cookie here</div></div>';
    } else {
      html += '<div class="clients-grid accounts-grid">';
      for (const acc of accounts) {
        const accId = String(acc.id || '');
        const sel = state.selectedAccounts.has(accId);
        const uname = String(acc.username || 'Account');
        const disp = String(acc.displayName || '');
        const avatarUrl = String(acc.avatarUrl || '');
        const initial = uname.trim().charAt(0).toUpperCase() || 'A';
        const metaParts = [];
        if (acc.placeId) metaParts.push('Place ' + acc.placeId);
        metaParts.push(acc.hasCookie === false ? 'Cookie missing' : 'Cookie saved');
        html += '<div class="inst-row client-card account-card' + (sel ? ' selected' : '') + '" data-account="' + esc(accId) + '">' +
          '<span class="client-avatar">' +
            (avatarUrl ? '<img src="' + esc(avatarUrl) + '" alt="" loading="lazy" onerror="this.remove()">' : '') +
            '<span class="client-avatar-fallback">' + esc(initial) + '</span>' +
          '</span>' +
          '<div class="client-card-info">' +
            '<div class="client-card-top">' +
              '<span class="inst-title" title="' + esc(uname) + '">' + esc(uname) + '</span>' +
              (disp && disp.toLowerCase() !== uname.toLowerCase() ? '<span class="client-username">' + esc(disp) + '</span>' : '') +
              (acc.userId ? '<span class="client-place">ID ' + esc(String(acc.userId)) + '</span>' : '') +
            '</div>' +
            '<div class="client-card-meta">' + esc(metaParts.join('  \u2022  ')) + '</div>' +
          '</div>' +
          '<div class="client-card-actions">' +
            '<div class="client-card-buttons">' +
              '<button class="browser-btn inst-save-btn" data-iaction="launch-account" data-account="' + esc(accId) + '"' + (state.accountsBusy ? ' disabled' : '') + '>Launch</button>' +
              '<button class="browser-btn inst-del-btn" data-iaction="delete-account" data-account="' + esc(accId) + '"' + (state.accountsBusy ? ' disabled' : '') + '>Delete</button>' +
            '</div>' +
            '<label class="account-check' + (sel ? ' on' : '') + '" title="Select for multi-launch"><input type="checkbox" data-account="' + esc(accId) + '"' + (sel ? ' checked' : '') + '></label>' +
          '</div>' +
        '</div>';
      }
      html += '</div>';
    }
    html += '</div>';
    html += '<div class="inst-section-gap"></div><div class="inst-caption">EXECUTION RESULTS</div>';
    if (!hasBatch) {
      html += '<div class="props-empty">No execution requests yet. Use Execute or Execute All in the editor.</div>';
    } else {
      const elapsed = batch.finished ? Math.max(0, Math.round(batch.finishedMs - batch.startedMs)) : 0;
      const summary = 'Batch #' + batch.batchId + '  \u2022  ' + (modeLabels[batch.mode] || batch.mode) + '  \u2022  ' + batch.targetCount + ' target(s)  \u2022  ' + batch.payloadBytes + ' bytes  \u2022  ' + (batch.finished ? 'finished in ' + elapsed + ' ms' : 'in progress');
      html += '<div class="inst-summary">' + esc(summary) + '</div>';
      if (batch.instances.length) {
        const resultLine = batch.instances.map((r) => 'Instance ' + r.ordinal + ': ' + r.status).join('   ');
        html += '<div class="inst-result-line">' + esc(resultLine) + '</div>';
      }
      for (const run of batch.instances) {
        const col = statusColors[run.status] || '#71717a';
        html += '<div class="run-head"><span class="dot" style="background:' + col + '"></span><span style="color:' + col + '">Instance ' + run.ordinal + ': ' + esc(run.status) + '</span>' +
          '<span class="meta">PID ' + run.pid + (run.isSelf ? '  \u2022  this instance' : '') + '</span></div><div class="run-body">';
        if (run.message) html += '<div class="run-msg' + (run.status === 'Failed' ? ' failed' : '') + '">' + esc(run.message) + '</div>';
        if (run.logs && run.logs.length) {
          html += '<div class="run-logs">' + run.logs.map((l) => '<div class="run-log-line' + (l.error ? ' error' : '') + '">[' + esc(l.timestamp) + '] ' + esc(l.message) + '</div>').join('') + '</div>';
        }
        html += '</div>';
      }
    }
    html += '</div>';
    root.innerHTML = html;

    root.querySelectorAll('.inst-row').forEach((row) => {
      row.addEventListener('click', (e) => {
        if (e.target.closest('[data-iaction]')) return;
        const id = row.dataset.inst;
        if (!id) return;
        if (state.selectedInstances.has(id)) state.selectedInstances.delete(id);
        else state.selectedInstances.add(id);
        updateExecuteLabel();
        renderInstances();
      });
    });
    root.querySelectorAll('.account-card').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('[data-iaction]') || e.target.closest('.account-check')) return;
        const id = card.dataset.account;
        if (!id) return;
        if (state.selectedAccounts.has(id)) state.selectedAccounts.delete(id);
        else state.selectedAccounts.add(id);
        renderInstances();
      });
    });
    root.querySelectorAll('.account-check input').forEach((cb) => {
      cb.addEventListener('change', () => {
        const id = cb.dataset.account;
        if (!id) return;
        if (cb.checked) state.selectedAccounts.add(id);
        else state.selectedAccounts.delete(id);
        renderInstances();
      });
    });
    root.querySelectorAll('[data-iaction]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const action = btn.dataset.iaction;
        if (action === 'save-account') {
          e.stopPropagation();
          saveClientAccount(Number(btn.dataset.pid));
          return;
        }
        if (action === 'launch-account') {
          e.stopPropagation();
          launchAccounts([btn.dataset.account]);
          return;
        }
        if (action === 'delete-account') {
          e.stopPropagation();
          deleteSavedAccount(btn.dataset.account);
          return;
        }
        if (action === 'launch-selected') {
          launchAccounts([...state.selectedAccounts]);
          return;
        }
        if (action === 'join-same') {
          const selfInfo = integ.self || state.selfInfo || {};
          const selfInst = state.instances.find((i) => i.isSelf);
          const placeId = Number(selfInfo.placeId || (selfInst && selfInst.placeId) || 0);
          const jobId = String(selfInfo.jobId || (selfInst && selfInst.jobId) || '');
          const others = state.instances.filter((i) => !i.isSelf).map((i) => i.id);
          if (!placeId || !jobId) { toast('Instances', 'Current server JobId is not available yet', 'error'); return; }
          if (!others.length) return;
          if (!integ.bridgeOnline) {
            addLog('INFO', 'Instances', 'Teleporting other instances to this server');
            toast('Instances', 'Launch Roblox to connect', 'error');
            return;
          }
          const lua = "game:GetService('TeleportService'):TeleportToPlaceInstance(" + placeId + ", '" + jobId.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "')";
          bridgeCall('dispatch.exec', { code: lua, mode: 'selected', ids: others }, 30000).then(() => {
            toast('Instances', 'Teleporting other instances to this server');
            refreshInstances();
          }).catch((err) => toast('Instances', (err && err.message) || 'Teleport failed', 'error'));
        } else if (action === 'older') {
          if (state.batchOffset + 1 < batchCount) { state.batchOffset++; renderInstances(); }
        } else if (action === 'newer') {
          if (state.batchOffset > 0) { state.batchOffset--; renderInstances(); }
        } else if (action === 'copy-logs') {
          const out = formatBatchLogs(batch);
          copyText(out, 'Instances', 'Copied execution logs');
        }
      });
    });
  }

  function formatBatchLogs(batch) {
    if (!batch) return '';
    let out = 'Batch #' + batch.batchId + ' (' + (batch.mode === 'All' ? 'All' : batch.mode === 'Selected' ? 'Selected' : 'Current') + ') - ' + batch.targetCount + ' target(s)\n';
    for (const run of batch.instances) {
      out += 'Instance ' + run.ordinal + (run.isSelf ? ' (this instance)' : '') + ' [PID ' + run.pid + ']: ' + run.status + ' - ' + run.message + '\n';
      for (const l of (run.logs || [])) out += '    [' + l.timestamp + '] ' + l.message + '\n';
    }
    return out;
  }

  // -----------------------------------------------------------------------
  // Theme + ASCII backdrop (SUQUI AsciiScene: halftone dot grid at 12 fps)
  // -----------------------------------------------------------------------
  function applyThemeByName(name) {
    if (!window.OrionThemes) return;
    const t = window.OrionThemes.apply(name || 'Dark');
    state.settings.theme = t.name;
    if (window.OrionMonaco && window.OrionMonaco.setTheme) window.OrionMonaco.setTheme(t.monaco);
    if (state.asciiBackdrop) state.asciiBackdrop.setInk(t.ink, t.light);
  }

  function applyBgBlur() {
    const radius = state.settings.blurBg === false ? 0 : Math.max(0, Math.min(40, Number(state.settings.blurRadius) || 0));
    document.documentElement.style.setProperty('--bg-blur', radius + 'px');
  }

  function initAsciiBackdrop() {
    const shell = document.querySelector('.shell');
    if (!shell || !window.OrionAscii) return;
    let canvas = shell.querySelector('.ambient-canvas');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.className = 'ambient-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      const glow = shell.querySelector('.ambient-glow');
      const layer = shell.querySelector('.ambient-layer');
      if (layer) layer.appendChild(canvas);
      else if (glow) glow.after(canvas);
      else shell.insertBefore(canvas, shell.firstChild);
    }
    const t = window.OrionThemes ? window.OrionThemes.currentTheme() : null;
    state.asciiBackdrop = window.OrionAscii.create(canvas, {
      mode: state.settings.asciiEffect || 'Swell',
      ink: t ? window.OrionThemes.ink(t) : { r: 220, g: 200, b: 255 },
      light: t ? t.light : false,
    });
  }

  // -----------------------------------------------------------------------
  // Init
  // -----------------------------------------------------------------------
  function init() {
    applyThemeByName(state.settings.theme || 'Dark');
    applyBgBlur();
    initAsciiBackdrop();
    initShell();
    initEditorToolbar();
    initSidebar();
    initSettingsDelegation();
    initRobloxInstallDelegation();
    initExplorerDelegation();

    renderTabs();
    renderSidebar();
    updateExecuteLabel();
    updateNavPill();
    setStatusPos('Ln 1, Col 1  •  UTF-8');
    renderLogs();
    initGameConsole();
    initMonacoEditor();

    // Initial view
    navigate('home');
    initIntegration();
    requestAnimationFrame(() => updateNavPill());

    // Refresh relative timestamps in explorer header while visible
    setInterval(() => { if (state.view === 'explorer') renderExplorerHeader(); }, 1000);
    // Explorer auto-refresh: only while the Explorer tab is open (and the
    // window is visible), every 3 seconds. Preserves expansion, selection and
    // scroll position via refreshExplorerTree.
    setInterval(() => {
      if (state.view !== 'explorer' || document.hidden) return;
      if (!host || !integ.bridgeOnline || !state.explorerBuilt) return;
      refreshExplorerTree({ auto: true });
    }, 3000);

    // Boot screen (SUQUI BootWindow layout): halftone field, progress bar, stage text.
    const splash = $('splash');
    if (splash) {
      const subtitle = $('bootSubtitle');
      const heading = $('bootHeading');
      const statusSub = $('bootStatusSub');
      const stage = $('bootStage');
      const fill = $('bootFill');
      if (subtitle) subtitle.textContent = 'Orion for Windows   ·   version ' + (state.version || '1.6.1');
      const bootCanvas = $('bootAscii');
      if (bootCanvas && window.OrionAscii) {
        window.OrionAscii.create(bootCanvas, {
          mode: 'Swell', cell: 12, alpha: 0.10,
          ink: { r: 255, g: 255, b: 255 }, light: false,
        });
      }
      const steps = [
        [160, 16, 'Preparing the interface'],
        [420, 44, 'Loading editor assets'],
        [700, 74, 'Starting services'],
        [980, 100, 'Ready'],
      ];
      for (const [at, pct, label] of steps) {
        setTimeout(() => {
          if (fill) fill.style.width = pct + '%';
          if (stage) stage.textContent = pct + '%';
          if (statusSub) statusSub.textContent = label;
          if (heading && pct === 100) heading.textContent = 'Orion is ready';
        }, at);
      }
      setTimeout(() => {
        splash.classList.add('hide');
        setTimeout(() => splash.remove(), 460);
      }, 1220);
    }
  }

  window.addEventListener('beforeunload', persistNow);
  window.addEventListener('error', (e) => {
    console.error('OrionUI error:', e.message, e.filename, e.lineno);
  });

  init();
})();

/**
 * MojoMatrix Universal Tauri IPC Adapter & In-Memory Event Bus
 * 
 * Bridges all Tauri 2 frontend calls:
 * - __TAURI_INTERNALS__.invoke -> POST /api/tauri/invoke
 * - __TAURI_INTERNALS__.transformCallback
 * - __TAURI_INTERNALS__.convertFileSrc
 * - __TAURI_INTERNALS__.metadata
 * - __TAURI_EVENT_PLUGIN_INTERNALS__
 * - __TAURI_OS_PLUGIN_INTERNALS__
 * - In-memory event dispatching + automatic INIT_STATUS trigger
 */
(function () {
  console.log('[MojoMatrix] Initializing Enhanced Universal Tauri Adapter...');

  let nextCallbackId = 1000;
  const callbacks = new Map();
  const eventListeners = new Map(); // eventName -> Map<eventId, handlerFn>

  // Helper: transformCallback as required by Tauri 2
  const transformCallback = (cb, once = false) => {
    const id = nextCallbackId++;
    const fn = (res) => {
      if (once) {
        delete window[`_${id}`];
        callbacks.delete(id);
      }
      return cb(res);
    };
    window[`_${id}`] = fn;
    callbacks.set(id, fn);
    return id;
  };

  // Helper: emit event to all registered listeners
  const emitLocalEvent = (eventName, payload) => {
    console.log(`[IPC:EVENT:EMIT] -> ${eventName}:`, payload);
    const listeners = eventListeners.get(eventName);
    if (listeners) {
      for (const [id, handler] of listeners.entries()) {
        try {
          handler({ event: eventName, id, payload });
        } catch (e) {
          console.error(`[IPC:EVENT:ERROR] Error in listener for ${eventName}:`, e);
        }
      }
    }
  };

  // Primary IPC invoke dispatcher
  const invokeHandler = async (cmd, args = {}, options = {}) => {
    // 1. Intercept client-side event plugin commands
    if (cmd === 'plugin:event|listen') {
      const { event, handler } = args;
      const eventId = nextCallbackId++;
      if (!eventListeners.has(event)) {
        eventListeners.set(event, new Map());
      }
      // handler can be an ID from transformCallback or a direct function
      const handlerFn = typeof handler === 'number' ? window[`_${handler}`] : handler;
      if (handlerFn) {
        eventListeners.get(event).set(eventId, handlerFn);
      }
      console.log(`[IPC:LISTEN] Subscribed to '${event}' (listenerId: ${eventId})`);
      return eventId;
    }

    if (cmd === 'plugin:event|unlisten') {
      const { event, eventId } = args;
      const listeners = eventListeners.get(event);
      if (listeners) {
        listeners.delete(eventId);
        console.log(`[IPC:UNLISTEN] Unsubscribed '${event}' (listenerId: ${eventId})`);
      }
      return true;
    }

    if (cmd === 'plugin:event|emit') {
      const { event, payload } = args;
      emitLocalEvent(event, payload);
      return true;
    }

    // 2. Client-side shell / window / app plugins
    if (cmd === 'plugin:window|get_all_windows') {
      return ['main'];
    }
    if (cmd === 'plugin:app|name') {
      return 'MojoMatrix';
    }
    if (cmd === 'plugin:app|version') {
      return '1.0.0';
    }
    if (cmd === 'plugin:resources|close') {
      return null;
    }
    if (cmd === 'plugin:shell|open') {
      console.log('[SHELL:OPEN]', args);
      if (args.path && args.path.startsWith('http')) {
        window.open(args.path, '_blank');
      }
      return null;
    }

    // 3. Dispatch to backend Fastify /api/tauri/invoke
    try {
      console.log(`[IPC:INVOKE] -> ${cmd}`, args);
      const res = await fetch('/api/tauri/invoke', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ cmd, args })
      });

      if (!res.ok) {
        throw new Error(`HTTP error ${res.status}: ${res.statusText}`);
      }

      const data = await res.json();
      if (data.error) {
        console.warn(`[IPC:WARN] <- ${cmd}:`, data.error);
        throw new Error(data.error);
      }

      console.log(`[IPC:SUCCESS] <- ${cmd}:`, data.result);
      return data.result;
    } catch (err) {
      console.error(`[IPC:FAIL] <- ${cmd}:`, err.message);
      throw err;
    }
  };

  // 1. Shim __TAURI_INTERNALS__
  window.__TAURI_INTERNALS__ = window.__TAURI_INTERNALS__ || {};
  window.__TAURI_INTERNALS__.invoke = invokeHandler;
  window.__TAURI_INTERNALS__.transformCallback = transformCallback;
  window.__TAURI_INTERNALS__.convertFileSrc = (path, protocol = 'asset') => {
    return `/api/files?path=${encodeURIComponent(path)}`;
  };
  window.__TAURI_INTERNALS__.metadata = {
    currentWindow: { label: 'main' },
    currentWebview: { label: 'main' }
  };
  window.__TAURI_INTERNALS__.plugins = window.__TAURI_INTERNALS__.plugins || {};

  // 2. Shim __TAURI_EVENT_PLUGIN_INTERNALS__
  window.__TAURI_EVENT_PLUGIN_INTERNALS__ = {
    unregisterListener: (event, eventId) => {
      const listeners = eventListeners.get(event);
      if (listeners) {
        listeners.delete(eventId);
      }
    }
  };

  // 3. Shim __TAURI_OS_PLUGIN_INTERNALS__
  window.__TAURI_OS_PLUGIN_INTERNALS__ = {
    os_type: 'windows',
    arch: 'x86_64',
    platform: () => 'windows',
    family: () => 'windows',
    version: () => '10.0.26100'
  };

  // 4. Global environment flags
  window.isTauri = true;
  globalThis.isTauri = true;
  window.__TAURI_TO_IPC_KEY__ = '__TAURI_TO_IPC_KEY__';

  // 5. Shim __TAURI__ (v1 / v2 compatibility)
  window.__TAURI__ = window.__TAURI__ || {};
  window.__TAURI__.invoke = invokeHandler;
  window.__TAURI__.core = { invoke: invokeHandler };
  window.__TAURI__.event = {
    listen: (event, cb) => invokeHandler('plugin:event|listen', { event, handler: cb }),
    emit: (event, payload) => invokeHandler('plugin:event|emit', { event, payload })
  };
  window.__TAURI__.window = {
    appWindow: {
      minimize: async () => console.log('[WINDOW] minimize'),
      maximize: async () => console.log('[WINDOW] maximize'),
      toggleMaximize: async () => console.log('[WINDOW] toggleMaximize'),
      close: async () => console.log('[WINDOW] close'),
      setTitle: async (title) => { document.title = title; }
    }
  };

  // 6. Provide manual event emitter helper on window for debugging & testing
  window.MojoMatrix = {
    emit: emitLocalEvent,
    invoke: invokeHandler
  };

  // 7. Auto-trigger INIT_STATUS stage "completed" and recurring device sync
  window.addEventListener('DOMContentLoaded', () => {
    console.log('[MojoMatrix] DOM loaded. Scheduling agent INIT_STATUS signal...');
    setTimeout(() => {
      console.log('[MojoMatrix] Dispatching INIT_STATUS (completed)...');
      emitLocalEvent('INIT_STATUS', { stage: 'completed' });
    }, 500);

    // Initial triggers for child components that mount after root
    setTimeout(() => {
      emitLocalEvent('reload_devices', {});
      emitLocalEvent('request_devices', {});
    }, 1200);

    setTimeout(() => {
      emitLocalEvent('reload_devices', {});
      emitLocalEvent('request_devices', {});
    }, 2500);

    // Recurring 3s poll so newly connected phones show up in real-time
    setInterval(() => {
      emitLocalEvent('reload_devices', {});
    }, 3000);
  });

  console.log('[MojoMatrix] Universal Tauri Adapter successfully initialized.');
})();

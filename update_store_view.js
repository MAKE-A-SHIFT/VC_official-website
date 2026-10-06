const fs = require('fs');

let store = fs.readFileSync('src/store/useAppStore.ts', 'utf8');

if (!store.includes('activeView:')) {
  store = store.replace(
    'isTerminalMode: boolean;',
    'isTerminalMode: boolean;\n  activeView: \'SHOWCASE\' | \'TERMINAL\' | \'HUB\';\n  setActiveView: (view: \'SHOWCASE\' | \'TERMINAL\' | \'HUB\') => void;'
  );

  store = store.replace(
    'isTerminalMode: false,',
    'isTerminalMode: false,\n  activeView: \'SHOWCASE\',\n  setActiveView: (view) => set({ activeView: view }),'
  );

  // Retro-compatibility logic for toggleTerminalMode
  store = store.replace(
    'toggleTerminalMode: () => set((state) => ({ isTerminalMode: !state.isTerminalMode })),',
    'toggleTerminalMode: () => set((state) => ({ isTerminalMode: !state.isTerminalMode, activeView: state.isTerminalMode ? \'SHOWCASE\' : \'TERMINAL\' })),'
  );

  fs.writeFileSync('src/store/useAppStore.ts', store);
  console.log('Added activeView to store');
}

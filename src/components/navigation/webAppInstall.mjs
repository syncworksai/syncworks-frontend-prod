// The browser owns installation. Hold an exposed one-use install event in
// memory, never start a prompt automatically, and avoid storing user data.
export function createWebAppInstallController(win) {
  let deferred = null, installedEvent = false;
  const listeners = new Set();
  const media = win?.matchMedia?.('(display-mode: standalone)');
  const state = () => {
    const installed = !!(installedEvent || media?.matches || win?.navigator?.standalone === true);
    return {installed,canPrompt:!installed && !!deferred};
  };
  const notify = () => listeners.forEach(fn=>fn(state()));
  win?.addEventListener?.('beforeinstallprompt', event => {
    if(typeof event?.prompt !== 'function' || !event.userChoice || state().installed) return;
    event.preventDefault?.();
    deferred=event;
    notify();
  });
  win?.addEventListener?.('appinstalled', () => {installedEvent=true;deferred=null;notify();});
  if(media?.addEventListener)media.addEventListener('change',notify);else media?.addListener?.(notify);
  return {
    state,
    subscribe(fn){listeners.add(fn);fn(state());return ()=>listeners.delete(fn);},
    async promptFromUserClick(){
      if(!state().canPrompt) return 'guide';
      const event=deferred;deferred=null;notify();
      try {
        await event.prompt();
        const result=await event.userChoice;
        return result?.outcome==='accepted'?'accepted':result?.outcome==='dismissed'?'dismissed':'guide';
      } catch {return 'guide';}
    }
  };
}
export const webAppInstall = createWebAppInstallController(typeof window==='undefined'?undefined:window);

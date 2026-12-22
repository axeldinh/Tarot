/**
 * Tell somebody whenever the device may have just come back to us: the page is
 * on screen again after the player looked at another app, was restored from the
 * back/forward cache, or the network returned. Timers are frozen while a page
 * is in the background, so these events are the first sign of life there is.
 */
export function onDeviceWake(wake: () => void): () => void {
  const visible = (): void => {
    if (document.visibilityState === 'visible') wake();
  };
  document.addEventListener('visibilitychange', visible);
  window.addEventListener('pageshow', wake);
  window.addEventListener('online', wake);
  return () => {
    document.removeEventListener('visibilitychange', visible);
    window.removeEventListener('pageshow', wake);
    window.removeEventListener('online', wake);
  };
}

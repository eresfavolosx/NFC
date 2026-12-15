// Keep this outside the router so navigation cannot erase an unresolved warning.
export function installSaveNotice(store, doc) {
  const panel = doc.createElement('aside');
  panel.className = 'save-notice';
  panel.hidden = true;
  const message = doc.createElement('p');
  message.setAttribute('role', 'alert');
  const retry = doc.createElement('button');
  retry.type = 'button';
  const messages = {
    unavailable: 'saveFailure',
    changed: 'saveConflict',
    unreadable: 'saveUnreadable',
  };
  let timer;
  const paint = issue => {
    clearTimeout(timer);
    if (!issue) {
      if (panel.hidden) return;
      message.setAttribute('role', 'status');
      message.textContent = store.t('localSaveOK');
      retry.hidden = true;
      panel.classList.add('resolved');
      timer = setTimeout(() => { panel.hidden = true; }, 3500);
      return;
    }
    panel.classList.remove('resolved');
    panel.hidden = false;
    message.setAttribute('role', 'alert');
    message.textContent = store.t(messages[issue]);
    retry.textContent = store.t('retryLocalSave');
    retry.hidden = issue !== 'unavailable';
  };
  retry.addEventListener('click', () => {
    if (!store.saveNow() && store.storageIssue === 'unavailable') {
      message.textContent = store.t('saveFailure');
    }
  });
  panel.append(message, retry);
  doc.body.append(panel);
  const off = store.onStorageIssue(paint);
  const unsubscribe = store.subscribe(() => {
    if (store.storageIssue) paint(store.storageIssue);
  });
  return () => {
    clearTimeout(timer);
    off();
    unsubscribe();
    panel.remove();
  };
}

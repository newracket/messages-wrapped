function bindImportGuide({ready, kind, app, scheme, folder, filename}) {
  const guide = document.getElementById('import-guide')
  const triggers = [...document.querySelectorAll('[data-import-guide]')]
  const {escape} = WrappedUI
  guide.innerHTML = `<div class="modal-head"><h2 id="import-guide-heading">Import ${escape(kind)} history</h2>
    <button type="button" class="close" aria-label="Back">←</button></div>
    <div class="prose"><p>The importer reads the history available on this Mac and updates your local dashboard.</p>
    <ol>
      <li>Open <strong>${escape(app)}</strong> and click <strong>Continue to Import</strong>. If the browser prompt doesn’t appear, open the app in Finder next to this dashboard.</li>
      <li>If macOS asks, choose <code>${escape(folder)}</code>. In the picker, press <kbd>⇧⌘G</kbd> to enter the path.</li>
      <li>Choose <strong>Use Contacts</strong> for matching names or <strong>Skip Contacts</strong> for private labels.</li>
    </ol>
    <details><summary>Import a local copy</summary><p>Copy ${escape(filename)} and any matching <code>-wal</code> and <code>-shm</code> files into the dashboard’s <code>import</code> folder. Run the importer again. If the copy remains there, the next import uses that copy.</p></details>
    <p>Your unencrypted recap is stored in this dashboard’s <code>private</code> folder.</p>
    <div class="modal-actions"><a class="btn btn-primary primary" href="${escape(scheme)}://import">Open Mac importer</a></div></div>`
  guide.querySelector('.close').onclick = () => guide.close()
  for (const button of triggers) {
    if (button.dataset.importGuide === 'header') button.textContent = ready ? 'Update history' : 'Import history'
    button.addEventListener('click', () => guide.showModal())
  }
}

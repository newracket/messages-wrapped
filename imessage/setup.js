(() => {
  const $ = selector => document.querySelector(selector)
  const hasData = !!window.archive
  bindImportGuide({
    ready: hasData, kind: 'iMessage', app: 'Import Messages.app', scheme: 'imessage-wrapped',
    folder: '~/Library/Messages', filename: 'chat.db'
  })
  $('#info').hidden = true
  $('#exitDemo').onclick = () => location.reload()
  const load = src => new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = src
    script.onload = resolve
    script.onerror = reject
    document.head.append(script)
  })
  async function start() {
    try {
      if (!hasData) await load('sample.js')
      $('#demo').hidden = hasData
      $('#info').hidden = false
      $('#startGuide').hidden = true
      $('#dashboard').hidden = false
      $('.hero-actions').hidden = false
      await load('app.js')
    } catch {
      $('#startGuide').hidden = false
      $('#dashboard').hidden = true
      $('#setup-status').textContent = 'Could not open the dashboard.'
    }
  }
  if (hasData) start()
  else {
    $('.hero-actions').hidden = true
    $('#preview').onclick = start
  }
})()

function createDashboardHistory(restore) {
  const button = document.querySelector('[data-dashboard-back]')
  const entries = []
  button.addEventListener('click', () => {
    const entry = entries.pop()
    button.hidden = !entries.length
    if (entry) {
      restore(entry)
      document.querySelector('#tabs [aria-current="page"]')?.focus({preventScroll:true})
    }
  })
  return {
    push(entry) {
      entries.push(entry)
      if (entries.length > 40) entries.shift()
      button.hidden = false
    }
  }
}

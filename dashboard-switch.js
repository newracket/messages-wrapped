const dashboardSwitch = document.querySelector('.dashboard-switch')
const dashboardBack = document.querySelector('[data-back-from]')

if (dashboardBack) {
  const source = new URLSearchParams(location.search).get('from')
  dashboardBack.hidden = source !== dashboardBack.dataset.backFrom
}

document.addEventListener('click', event => {
  if (!dashboardSwitch.contains(event.target)) dashboardSwitch.open = false
})

dashboardSwitch.addEventListener('keydown', event => {
  if (event.key === 'Escape' && dashboardSwitch.open) {
    dashboardSwitch.open = false
    dashboardSwitch.querySelector('summary').focus()
  }
})

window.addEventListener('pageshow', () => { dashboardSwitch.open = false })

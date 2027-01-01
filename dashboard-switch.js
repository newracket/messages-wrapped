const dashboardSwitch = document.querySelector('.dashboard-switch')
const dashboardBackLinks = [...document.querySelectorAll('[data-back-from]')]
const dashboardSource = new URLSearchParams(location.search).get('from')
const dashboardBack = dashboardBackLinks.find(link => link.dataset.backFrom === dashboardSource)
  || dashboardBackLinks.find(link => link.hasAttribute('data-back-default'))
for (const link of dashboardBackLinks) {
  link.hidden = link !== dashboardBack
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

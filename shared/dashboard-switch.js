const dashboardSwitch = document.querySelector('.dashboard-switch')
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

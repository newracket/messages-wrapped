function createMonthlyLeaders() {
  const months = new Map()
  const dates = new Map()
  function add(timestamp, identity) {
    if (identity == null || identity === '') return
    const day = Math.floor(timestamp / 86400)
    if (!dates.has(day)) dates.set(day, new Date(day * 86400000).toISOString().slice(0, 7))
    addMonth(dates.get(day), identity)
  }
  function addMonth(month, identity) {
    if (!months.has(month)) months.set(month, new Map())
    const counts = months.get(month)
    counts.set(identity, (counts.get(identity) || 0) + 1)
  }
  function result() {
    return [...months].sort(([a], [b]) => a.localeCompare(b)).map(([month, counts]) => {
      const [leader, count] = [...counts].reduce((best, row) =>
        row[1] > best[1] || row[1] === best[1] && String(row[0]).localeCompare(String(best[0])) < 0 ? row : best)
      return [month, leader, count]
    })
  }
  return {add, addMonth, result}
}

function createLeaderCharts(onSelect) {
  const graphs = new Map()
  const pages = new Map()
  const chartInstances = []
  const {panel, escape} = WrappedUI
  const format = new Intl.DateTimeFormat(undefined, {month: 'short', year: 'numeric', timeZone: 'UTC'})
  const labelMonth = value => format.format(new Date(value + '-01T00:00:00Z'))
  const pageSize = 12

  function clear() {
    for (const chart of chartInstances.splice(0)) chart.destroy()
    graphs.clear()
  }
  function markup(id, title, description, rows, label, kind) {
    graphs.set(id, {rows, label, kind})
    return panel(title, `<p class="caption">${escape(description)}</p><div data-leader-chart="${id}"></div>`)
  }
  function draw(container) {
    const id = container.dataset.leaderChart
    const {rows, label, kind} = graphs.get(id)
    if (!rows.length) {
      container.innerHTML = '<p class="empty">No matching activity in this period.</p>'
      return
    }
    const lastPage = Math.max(0, Math.ceil(rows.length / pageSize) - 1)
    const page = Math.min(pages.get(id) ?? lastPage, lastPage)
    const selected = rows.slice(page * pageSize, (page + 1) * pageSize)
    const prevChart = chartInstances.find(chart => chart.canvas.parentElement === container.querySelector('.leader-canvas'))
    if (prevChart) {
      prevChart.destroy()
      chartInstances.splice(chartInstances.indexOf(prevChart), 1)
    }
    container.innerHTML = `<div class="row g-3 leader-layout">
      <div class="col-12 col-xl-7"><div class="leader-canvas" style="--chart-height:${Math.max(126, selected.length * 24 + 40)}px"><canvas role="img" aria-label="Monthly leader counts"></canvas></div></div>
      <div class="col-12 col-xl-5"><ol class="leader-list" aria-label="Monthly leaders">${selected.map(([month, identity, count], index) =>
        `<li><button type="button" data-leader="${index}"><span>${escape(labelMonth(month))}</span><strong>${escape(label(identity))}</strong><b>${count.toLocaleString()}</b></button></li>`).join('')}</ol></div>
      </div>${lastPage ? `<div class="leader-page"><button data-page="-1" ${page===0?'disabled':''}>Earlier</button><span>${page+1} / ${lastPage+1}</span><button data-page="1" ${page===lastPage?'disabled':''}>Later</button></div>` : ''}`
    const activate = index => {
      const [month, identity] = selected[index]
      onSelect(kind, identity, month)
    }
    for (const button of container.querySelectorAll('[data-leader]')) button.onclick = () => activate(Number(button.dataset.leader))
    for (const button of container.querySelectorAll('[data-page]')) button.onclick = () => {
      pages.set(id, page + Number(button.dataset.page))
      draw(container)
    }
    if (typeof Chart !== 'function') return
    const canvas = container.querySelector('canvas')
    chartInstances.push(new Chart(canvas, {
      type: 'bar',
      data: {
        labels: selected.map(([month]) => labelMonth(month)),
        datasets: [{data: selected.map(([, , count]) => count), backgroundColor: '#6197ea', hoverBackgroundColor: '#9cc3ff', borderRadius: 4, maxBarThickness: 17}]
      },
      options: {
        responsive: true, maintainAspectRatio: false, animation: false, indexAxis: 'y',
        plugins: {legend: {display: false}, tooltip: {callbacks: {afterLabel: context => label(selected[context.dataIndex][1])}}},
        scales: {
          x: {beginAtZero: true, ticks: {color: '#a7b5ca', precision: 0}, grid: {color: '#273548'}},
          y: {ticks: {color: '#a7b5ca'}, grid: {display: false}}
        },
        onClick: (_, items) => {if (items.length) activate(items[0].index)}
      }
    }))
  }

  return {clear, markup, mount(root) {root.querySelectorAll('[data-leader-chart]').forEach(draw)}}
}

function monthDayBounds(month) {
  const [year, number] = month.split('-').map(Number)
  return [Date.UTC(year, number - 1, 1) / 86400000, Date.UTC(year, number, 1) / 86400000 - 1]
}

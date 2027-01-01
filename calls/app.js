(() => {
  const $ = id => document.getElementById(id)
  const serviceNames = {
    video: 'FaceTime video', audio: 'FaceTime audio', facetime: 'FaceTime, type unknown',
    phone: 'Phone', other: 'Other'
  }
  const directionNames = { incoming: 'Incoming', outgoing: 'Outgoing', unknown: 'Direction unknown' }
  const statusNames = { answered: 'Answered', missed: 'Missed', unanswered: 'Unanswered', unknown: 'Status unknown' }
  const stamp = new Intl.DateTimeFormat(undefined, {dateStyle: 'medium', timeStyle: 'short'})
  const monthName = new Intl.DateTimeFormat(undefined, {month: 'short', year: 'numeric'})
  const hourName = new Intl.DateTimeFormat(undefined, {hour: 'numeric'})
  const weekdayName = new Intl.DateTimeFormat(undefined, {weekday: 'long'})
  const number = new Intl.NumberFormat()
  const filterIds = ['year', 'from', 'through', 'service', 'direction', 'call-status', 'contact']
  const pageSize = 20
  let archive = window.callArchive
  let calls = []
  let page = 0
  let selectedCaller = null
  const tabs = $('tabs')
  const views = [...document.querySelectorAll('[data-call-view]')]
  let tab = 'Overview'
  let visibleRecords = []
  const callHistory = createDashboardHistory(previous => {
    for (const [id, value] of previous.filters) $(id).value = value
    ;({selectedCaller, page, tab} = previous)
    setTab(tab)
    render()
  })
  function rememberView() {
    callHistory.push({filters: filterIds.map(id => [id, $(id).value]), selectedCaller, page, tab})
  }
  const leaderChart = createLeaderCharts((_, person, month) => {
    rememberView()
    const [year, number] = month.split('-').map(Number)
    $('year').value = ''
    $('from').value = month + '-01'
    $('through').value = dateKey(new Date(year, number, 0, 12))
    selectedCaller = person
    $('contact').value = archive.labels[person]
    page = 0
    setTab('Call log')
    render()
  })
  tabs.innerHTML = WrappedUI.tabs(['Overview', 'Activity', 'Monthly', 'Direction', 'Call log'])
  function setTab(label) {
    tab = label
    WrappedUI.selectTab(tabs, label)
    for (const view of views) view.hidden = view.dataset.callView !== label
  }
  setTab('Overview')
  tabs.addEventListener('click', event => {
    const button = event.target.closest('[data-tab]')
    if (!button || button.dataset.tab === tab) return
    rememberView()
    setTab(button.dataset.tab)
    render()
  })
  $('call-filter').addEventListener('click', () => {
    const fields = $('call-filters')
    fields.hidden = !fields.hidden
    $('call-filter').setAttribute('aria-expanded', String(!fields.hidden))
  })

  const escape = WrappedUI.escape

  function dateKey(date) {
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
      .map(value => String(value).padStart(2, '0')).join('-')
  }

  function time(seconds) {
    if (seconds < 60) return seconds + 's'
    const minutes = Math.floor(seconds / 60)
    const hours = Math.floor(minutes / 60)
    return hours ? number.format(hours) + 'h ' + (minutes % 60) + 'm' : minutes + 'm'
  }

  function bump(groups, key, seconds) {
    if (!groups.has(key)) groups.set(key, { count: 0, seconds: 0 })
    const group = groups.get(key)
    group.count++
    group.seconds += seconds
  }

  function summarize(rows) {
    const result = {
      seconds: 0, answered: 0, missed: 0, incoming: 0, outgoing: 0,
      days: new Map(), months: new Map(), hours: new Map(), weekdays: new Map(),
      people: new Map(), services: new Map(), longest: null
    }
    for (const call of rows) {
      result.seconds += call.seconds
      if (call.status === 'answered') result.answered++
      if (call.status === 'missed') result.missed++
      if (call.direction === 'outgoing') result.outgoing++
      if (call.direction === 'incoming') result.incoming++
      if (call.seconds > (result.longest?.seconds || 0)) result.longest = call
      bump(result.days, call.day, call.seconds)
      bump(result.months, call.day.slice(0, 7), call.seconds)
      bump(result.hours, call.date.getHours(), call.seconds)
      bump(result.weekdays, call.date.getDay(), call.seconds)
      bump(result.people, call.person, call.seconds)
      bump(result.services, call.service, call.seconds)
    }
    return result
  }

  function selectedCalls(ignoreDirection = false) {
    const year = $('year').value
    const from = $('from').value
    const through = $('through').value
    const service = $('service').value
    const direction = $('direction').value
    const status = $('call-status').value
    const query = $('contact').value.trim().toLowerCase()
    return calls.filter(call => {
      const serviceMatch = !service || service === call.service ||
        (service === 'any-facetime' && ['audio', 'video', 'facetime'].includes(call.service))
      const contactIds = [call.person, ...call.participants]
      const contactMatch = selectedCaller === null
        ? contactIds.some(id => archive.labels[id].toLowerCase().includes(query))
        : contactIds.includes(selectedCaller)
      return (!year || call.day.startsWith(year)) &&
        (!from || call.day >= from) && (!through || call.day <= through) &&
        serviceMatch && (ignoreDirection || !direction || call.direction === direction) &&
        (!status || call.status === status) && contactMatch
    })
  }

  function busiest(groups) {
    return [...groups].sort((a, b) => b[1].count - a[1].count)[0]?.[0]
  }

  function bars(items, describe, metric) {
    if (!items.length) return '<p>No matching calls.</p>'
    const max = Math.max(1, ...items.map(([, value]) => value[metric]))
    const format = metric === 'seconds' ? time : number.format
    return items.map(([key, value]) => {
      const label = escape(describe(key))
      return `<div class="call-meter"><p><span>${label}</span><strong>${format(value[metric])}</strong></p>
        <meter aria-label="${label}" min="0" max="${max}" value="${value[metric]}"></meter></div>`
    }).join('')
  }

  function render() {
    const rows = selectedCalls()
    visibleRecords = rows
    const stats = summarize(rows)
    const total = rows.length
    const year = $('year').value
    $('yearText').textContent = year || 'All years'
    $('selection').textContent = $('from').value && $('through').value && $('from').value > $('through').value
      ? 'The start date must come before the end date.'
      : total ? number.format(total) + ' calls match your filters.' : 'No calls match your filters.'

    $('cards').innerHTML = [
      ['Calls', number.format(total)], ['Talk time', time(stats.seconds)], ['Answered', number.format(stats.answered)],
      ['Missed incoming', number.format(stats.missed)], ['Active days', number.format(stats.days.size)],
      ['FaceTime calls', number.format(['audio', 'video', 'facetime'].reduce((sum, key) => sum + (stats.services.get(key)?.count || 0), 0))]
    ].map(([title, value]) => WrappedUI.card({title, value})).join('')

    const peakHour = busiest(stats.hours)
    const peakWeekday = busiest(stats.weekdays)
    const peakDay = busiest(stats.days)
    $('habits').innerHTML = [
      ['Longest call', stats.longest ? time(stats.longest.seconds) + ' · ' + archive.labels[stats.longest.person] : '—'],
      ['Average answered call', stats.answered ? time(Math.round(stats.seconds / stats.answered)) : '—'],
      ['Busiest date', peakDay ? peakDay + ' · ' + number.format(stats.days.get(peakDay).count) + ' calls' : '—'],
      ['Peak weekday', peakWeekday === undefined ? '—' : weekdayName.format(new Date(2025, 0, 5 + peakWeekday))],
      ['Peak hour', peakHour === undefined ? '—' : hourName.format(new Date(2025, 0, 1, peakHour))],
      ['Incoming / outgoing', number.format(stats.incoming) + ' / ' + number.format(stats.outgoing)],
      ['Unanswered outgoing', number.format(rows.filter(call => call.status === 'unanswered').length)]
    ].map(([label, value]) => `<div><dt>${label}</dt><dd>${escape(value)}</dd></div>`).join('')
    $('services').innerHTML = bars([...stats.services].sort((a, b) => b[1].seconds - a[1].seconds), key => serviceNames[key] || 'Other', 'seconds')
    $('months').innerHTML = bars([...stats.months].sort(([a], [b]) => a.localeCompare(b)), key => monthName.format(new Date(key + '-01T12:00:00')), 'count')

    const metric = $('rank').value
    const ranked = [...stats.people].sort((a, b) => b[1][metric] - a[1][metric] || b[1].count - a[1].count)
    $('people').innerHTML = ranked.length
      ? ranked.slice(0, 12).map(([id, entry]) => `<div class="call-line">
        <button type="button" data-caller="${id}">${escape(archive.labels[id])}</button>
        <small>${number.format(entry.count)} calls · ${time(entry.seconds)}</small></div>`).join('')
      : '<p>No matching callers.</p>'

    page = Math.min(page, Math.max(0, Math.ceil(total / pageSize) - 1))
    const offset = page * pageSize
    $('records').innerHTML = rows.slice(offset, offset + pageSize).map((call, index) => `<div class="call-line">
      <span><button type="button" data-call-detail="${offset + index}">${escape(archive.labels[call.person])}</button><br><small>${escape(stamp.format(call.date))}</small>${call.participants.length
        ? '<br><small>Recorded participants: ' + escape(call.participants.map(id => archive.labels[id]).join(', ')) + '</small>'
        : ''}</span>
      <small>${escape(serviceNames[call.service] || 'Other')} · ${directionNames[call.direction]} · ${statusNames[call.status]}${call.seconds ? ' · ' + time(call.seconds) : ''}</small>
    </div>`).join('') || '<p>No matching calls.</p>'
    $('page').textContent = total ? `${offset + 1}–${Math.min(total, offset + pageSize)} of ${number.format(total)}` : '0 calls'
    $('prev').disabled = page === 0
    $('next').disabled = offset + pageSize >= total

    leaderChart.clear()
    if (tab === 'Monthly') {
      const leaders = createMonthlyLeaders()
      for (const call of rows) {
        const people = call.participants.length ? call.participants : [call.person]
        for (const person of people) {
          if (!archive.labels[person].startsWith('Group call ') && archive.labels[person] !== 'Unknown caller') {
            leaders.addMonth(call.day.slice(0, 7), person)
          }
        }
      }
      $('call-monthly').innerHTML = leaderChart.markup('call-people', 'Top person by month',
        'Call records per person. A call can count for multiple recorded participants.', leaders.result(), id => archive.labels[id], 'person')
      leaderChart.mount($('call-monthly'))
    }
    if (tab === 'Direction') {
      const comparable = selectedCalls(true)
      $('call-directions').innerHTML = ['outgoing', 'incoming'].map(direction => {
        const records = comparable.filter(call => call.direction === direction)
        const measures = summarize(records)
        const title = direction === 'outgoing' ? 'Calls you made' : 'Calls you received'
        const button = `<button type="button" class="outline" data-direction-view="${direction}">View calls</button>`
        const outcomes = direction === 'outgoing'
          ? [['Unanswered', records.filter(call => call.status === 'unanswered').length]]
          : [['Missed', measures.missed]]
        const content = [['Calls', records.length], ['Talk time', time(measures.seconds)], ['Answered', measures.answered], ...outcomes]
        return WrappedUI.panel(title, content.map(([label,value]) =>
          `<div class="call-line"><span>${label}</span><strong>${typeof value === 'number' ? number.format(value) : value}</strong></div>`).join(''), {actions:button})
      }).join('')
    }
  }

  function start(data) {
    archive = {labels: [...data.labels]}
    const rosterIds = new Map()
    calls = data.calls.map(([timestamp, seconds, service, direction, status, storedPerson, members = []]) => {
      const date = new Date(timestamp * 1000)
      const participants = [...new Set(members)].filter(id => typeof archive.labels[id] === 'string').sort((a, b) => a - b)
      let person = storedPerson
      if (participants.length === 1) {
        // Older snapshots used Apple's group UUID even for one remote caller.
        person = participants.pop()
      } else if (participants.length > 1) {
        const roster = participants.join(',')
        if (!rosterIds.has(roster)) {
          rosterIds.set(roster, archive.labels.length)
          archive.labels.push(participants.map(id => archive.labels[id]).join(', '))
        }
        person = rosterIds.get(roster)
      }
      return {date, day: dateKey(date), seconds, service, direction, status, person, participants}
    }).sort((a, b) => b.date - a.date)
    const years = [...new Set(calls.map(call => call.day.slice(0, 4)))].sort().reverse()
    $('year').replaceChildren(new Option('All years', ''), ...years.map(year => new Option(year, year)))
    $('year').value = years[0] || ''
    $('dashboard').hidden = false
    $('coverage').textContent = calls.length
      ? 'Available history · ' + calls.at(-1).day + ' to ' + calls[0].day
      : 'The imported call log is empty.'
    render()
  }

  for (const id of filterIds) {
    $(id).addEventListener('input', () => {
      if (id === 'contact') selectedCaller = null
      if (id === 'year') $('from').value = $('through').value = ''
      if (id === 'from' || id === 'through') $('year').value = ''
      page = 0
      render()
    })
  }
  $('people').addEventListener('click', event => {
    const caller = event.target.closest('[data-caller]')
    if (!caller) return
    rememberView()
    selectedCaller = Number(caller.dataset.caller)
    $('contact').value = archive.labels[selectedCaller]
    page = 0
    setTab('Call log')
    render()
  })
  $('reset').addEventListener('click', () => {
    for (const id of filterIds) $(id).value = ''
    selectedCaller = null
    page = 0
    render()
  })
  $('rank').addEventListener('change', render)
  $('prev').addEventListener('click', () => { page--; render() })
  $('next').addEventListener('click', () => { page++; render() })
  $('exit-demo').addEventListener('click', () => location.reload())
  $('preview').addEventListener('click', () => {
    const labels = ['Morgan', 'Avery', 'Casey', 'Group call 4']
    const types = ['video', 'phone', 'audio', 'video']
    const rows = Array.from({length: 96}, (_, index) => {
      const person = index % labels.length
      const date = Date.UTC(2025 + Math.floor(index / 48), Math.floor(index / 4) % 12, (index * 7) % 27 + 1, (index * 3 + 17) % 24)
      const incoming = index % 3 !== 0
      const answered = index % 7 !== 0
      return [date / 1000, answered ? 60 + (index * 71) % 4900 : 0, types[person],
        incoming ? 'incoming' : 'outgoing', answered ? 'answered' : incoming ? 'missed' : 'unanswered', person,
        person === 3 ? [0, 1, 2] : []]
    })
    $('demo').hidden = false
    $('preview').hidden = true
    start({calls: rows, labels})
  })
  $('call-directions').addEventListener('click', event => {
    const button = event.target.closest('[data-direction-view]')
    if (!button) return
    rememberView()
    $('direction').value = button.dataset.directionView
    setTab('Call log')
    page = 0
    render()
  })
  $('records').addEventListener('click', event => {
    const button = event.target.closest('[data-call-detail]')
    if (!button) return
    const call = visibleRecords[Number(button.dataset.callDetail)]
    const dialog = $('call-detail')
    const participants = call.participants.length
      ? `<h3>Recorded participants</h3><ul>${call.participants.map(id => '<li>'+escape(archive.labels[id])+'</li>').join('')}</ul>`
      : archive.labels[call.person].startsWith('Group call ') ? '<p>This record has no participant list.</p>' : ''
    dialog.innerHTML = `<div class="modal-head"><h2>${escape(archive.labels[call.person])}</h2>
      <button type="button" class="close" aria-label="Back">←</button></div>
      <div class="prose"><p>${escape(stamp.format(call.date))}</p>
      <p>${escape(serviceNames[call.service] || 'Other')} · ${directionNames[call.direction]} · ${statusNames[call.status]} · ${time(call.seconds)}</p>${participants}</div>`
    dialog.querySelector('.close').onclick = () => dialog.close()
    dialog.showModal()
  })
  bindImportGuide({
    ready: !!archive, kind: 'call', app: 'Import Calls.app', scheme: 'calls-wrapped',
    folder: '~/Library/Application Support/CallHistoryDB', filename: 'CallHistory.storedata'
  })
  if (archive) {
    $('import').hidden = true
    start(archive)
  }
})()

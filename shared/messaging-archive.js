function createMessagingArchive(archive, {onStats, onError}) {
  const source = [createPhraseCounter, createMonthlyLeaders, statsWorker].map(fn => fn.toString()).join('\n')
  const url = URL.createObjectURL(new Blob([source, '\nstatsWorker()'], {type:'text/javascript'}))
  const worker = new Worker(url)
  URL.revokeObjectURL(url)
  const jobs = new Map()
  const ready = new Map()
  let sequence = 0

  window.loadYear = (year, payload) => worker.postMessage({year, payload})
  worker.postMessage({meta:archive})
  worker.onerror = onError
  worker.onmessage = ({data}) => {
    if (data.error) { onError(); return }
    if (data.ready) {
      ready.get(String(data.ready))?.()
      ready.delete(String(data.ready))
      return
    }
    if (data.seq === sequence) onStats(data.stats)
  }

  function load(year) {
    if (jobs.has(year)) return jobs.get(year)
    const job = new Promise((resolve, reject) => {
      ready.set(year, resolve)
      if (archive.demo) {
        window.loadYear(Number(year), archive.demo[year])
        return
      }
      const script = document.createElement('script')
      script.src = 'private/' + year + '.js'
      script.onerror = reject
      document.head.append(script)
    }).catch(error => {
      jobs.delete(year)
      ready.delete(year)
      throw error
    })
    jobs.set(year, job)
    return job
  }

  return {
    async read(filter, previous) {
      const seq = ++sequence
      const snapshots = [structuredClone(filter), previous && structuredClone(previous)]
      const years = Object.keys(archive.ranges).filter(year =>
        snapshots.some(scope => scope && archive.ranges[year][0] < (scope.end + 1) * 86400 &&
          archive.ranges[year][1] >= scope.start * 86400))
      try {
        await Promise.all(years.map(load))
        if (seq === sequence) worker.postMessage({seq, filter:snapshots[0], prev:snapshots[1]})
      } catch {
        if (seq === sequence) onError()
      }
    }
  }
}

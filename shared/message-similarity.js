// This function is also included in both local statistics workers.
function createMessageSimilarity(query) {
  const families = [
    /^(?:i am (?:down(?: for (?:it|that|this))?|in|game|up for (?:it|that))|i (?:would be down|am down to join|would love to)|count me in|sign me up|lets do (?:it|this)|(?:that )?works for me|sounds (?:good|like a plan)|you can count on me)$/,
    /^(?:thank you(?: (?:so much|very much))?|thanks(?: (?:a lot|so much|for that))?|ty(?:sm)?|thx|much appreciated|i appreciate (?:it|you|that))$/,
    /^(?:i am on (?:my|the) way|on my way|omw|heading (?:there|over|your way)|i (?:just left|am heading out)|be there soon)$/,
    /^(?:i am (?:running )?(?:a bit |a little )?late|running (?:a bit |a little )?late|i will be (?:a bit |a little )?late|i am behind schedule)$/,
    /^(?:got it|i got it|understood|noted|roger(?: that)?|i see|makes sense|that makes sense|okay|ok|kk)$/,
    /^(?:no worries|no problem|all good|it is all good|you are good|do not worry(?: about it)?|not a problem|it is fine)$/
  ]
  function normalize(text) {
    if (text.length > 400) return ''
    const cleaned = text.normalize('NFKC').toLowerCase()
      .replace(/https?:\/\/[^\s<>]+|<[^<>]*\d+>/gu, ' ')
      .replace(/[’‘]/g, "'").trim()
    const key = (cleaned.match(/[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)*/gu) || []).join(' ')
    return key.length <= 140 && key.split(' ').length <= 18 ? key : ''
  }
  function canonical(key) {
    return key
      .replace(/\b(?:im|i'm|i m)\b/g, 'i am')
      .replace(/\b(?:id|i'd)\b/g, 'i would')
      .replace(/\b(?:ill|i'll)\b/g, 'i will')
      .replace(/\b(?:its|it's)\b/g, 'it is')
      .replace(/\b(?:ur|you're|youre)\b/g, 'you are')
      .replace(/\b(?:dont|don't)\b/g, 'do not')
      .replace(/\b(?:lets|let's)\b/g, 'lets')
      .replace(/^(?:yeah|yep|yup|sure) (?!$)| (?:lol|haha|tbh|fr)$/g, '')
      .replace(/\b(?:totally|definitely|absolutely|really) /g, '')
      .replace(/'/g, '')
  }
  function near(a, b) {
    // Bound the edit cost and keep typo matching conservative for short replies.
    if (Math.min(a.length, b.length) < 6 || a.length > 70 || b.length > 70) return false
    const limit = Math.min(2, Math.max(1, Math.floor(a.length / 12)))
    if (Math.abs(a.length - b.length) > limit || a.split(' ').length !== b.split(' ').length) return false
    let previous = Array.from({length: b.length + 1}, (_, i) => i)
    for (let i = 1; i <= a.length; i++) {
      const row = [i]
      for (let j = 1; j <= b.length; j++) {
        row.push(Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)))
      }
      if (Math.min(...row) > limit) return false
      previous = row
    }
    return previous[b.length] <= limit
  }
  const target = normalize(query)
  const canonicalQuery = canonical(target)
  const family = families.find(pattern => pattern.test(canonicalQuery))
  const question = /\?\s*$/.test(query)
  const polarity = value => /\b(?:no|not|never|cannot|cant|wont|didnt|isnt)\b/.test(value)
  const negative = polarity(canonicalQuery)
  const variants = new Map()
  const conversations = new Map()
  let examined = 0
  let matches = 0
  let exact = 0

  return {
    add(text, chat) {
      const key = normalize(text)
      if (!key) return
      examined++
      if (!target || question !== /\?\s*$/.test(text)) return
      const candidate = canonical(key)
      if (polarity(candidate) !== negative && !family?.test(candidate)) return
      if (key !== target && candidate !== canonicalQuery && !family?.test(candidate) && !near(canonicalQuery, candidate)) return
      matches++
      if (key === target) exact++
      variants.set(key, (variants.get(key) || 0) + 1)
      conversations.set(chat, (conversations.get(chat) || 0) + 1)
    },
    result() {
      const rank = (entries, n) => [...entries].sort((a, b) => b[1] - a[1]).slice(0, n)
      return {
        examined, matches, exact, variantCount: variants.size,
        variants: rank(variants, 12), chatCount: conversations.size, chats: rank(conversations, 5)
      }
    }
  }
}

function createSimilarityPanel(worker, channels) {
  const number = new Intl.NumberFormat()
  let query = '', seq = 0, key = '', waiting = false
  let latest = null

  function markup() {
    return `<section class="panel similarity" aria-labelledby="similarity-heading">
      <h2 id="similarity-heading">Message similarity</h2>
      <p>Find alternate ways you say the same thing. Uses your sent messages and current dashboard filters.</p>
      <form id="similarity-form">
        <input type="search" id="similarity-query" aria-label="Phrase to match" placeholder="Try I’m down" maxlength="140" required>
        <button type="submit" class="outline">Find similar</button>
      </form>
      <div class="similarity-presets" aria-label="Example phrases">
        <button type="button" data-phrase="I'm down">I’m down</button>
        <button type="button" data-phrase="Thanks">Thanks</button>
        <button type="button" data-phrase="On my way">On my way</button>
        <button type="button" data-phrase="Running late">Running late</button>
        <button type="button" data-phrase="Got it">Got it</button>
        <button type="button" data-phrase="No worries">No worries</button>
      </div>
      <p id="similarity-status" role="status"></p>
      <div id="similarity-results"></div>
      <details><summary>How matches work</summary><p>Matching combines common English paraphrases, normalized wording and small typo edits. It scans short text of up to 18 words and 140 normalized characters. Check the listed variants to spot false matches or missing paraphrases.</p></details>
    </section>`
  }

  function paint() {
    const status = document.getElementById('similarity-status')
    const output = document.getElementById('similarity-results')
    if (!status || !output) return
    output.replaceChildren()
    status.textContent = waiting ? 'Comparing messages…' : ''
    if (!latest || waiting) return
    if (latest.error) {
      status.textContent = 'Could not compare messages. Try the search again.'
      return
    }
    const {matches, exact, examined, variantCount, variants, chatCount, chats} = latest
    const share = examined ? new Intl.NumberFormat(undefined, {
      style: 'percent', maximumFractionDigits: 2
    }).format(matches / examined) : ''
    status.textContent = examined
      ? `${number.format(matches)} matches for “${query}” in ${number.format(examined)} short sent messages (${share}).`
      : 'There are no short sent messages in this selection.'
    if (!matches) return
    const detail = document.createElement('p')
    detail.textContent = `${number.format(exact)} same wording · ${number.format(matches - exact)} similar wording · ${number.format(variantCount)} distinct forms · ${number.format(chatCount)} conversations`
    output.append(detail)
    const grid = document.createElement('div')
    grid.className = 'similarity-lists'
    function addList(title, items) {
      const section = document.createElement('div')
      const heading = document.createElement('h3')
      heading.textContent = title
      const list = document.createElement('ul')
      for (const [name, count] of items) {
        const row = document.createElement('li')
        const label = document.createElement('span')
        const total = document.createElement('strong')
        label.textContent = name
        total.textContent = number.format(count)
        row.append(label, total)
        list.append(row)
      }
      section.append(heading, list)
      grid.append(section)
    }
    addList('Most frequent wording', variants)
    addList('Where you said it', chats.map(([id, count]) => {
      const [, label, guild] = channels[id]
      return [guild ? '# ' + label : label, count]
    }))
    output.append(grid)
  }

  function request(filter, retry = false) {
    const next = JSON.stringify([query, filter])
    if (!query || !retry && next === key) return
    key = next
    waiting = true
    latest = null
    paint()
    worker.postMessage({similarity: {query, seq: ++seq}, filter})
  }

  return {
    markup,
    bind(filter) {
      const form = document.getElementById('similarity-form')
      if (!form) return
      const input = document.getElementById('similarity-query')
      input.value = query
      form.addEventListener('submit', event => {
        event.preventDefault()
        const value = input.value.trim()
        if (!value) return
        query = value
        request(filter, true)
      })
      form.parentElement.querySelector('.similarity-presets').addEventListener('click', event => {
        const phrase = event.target.closest('[data-phrase]')?.dataset.phrase
        if (!phrase) return
        input.value = phrase
        form.requestSubmit()
      })
      request(filter)
      paint()
    },
    receive(data) {
      if (data.seq !== seq) return
      waiting = false
      latest = data.result
      paint()
    }
  }
}

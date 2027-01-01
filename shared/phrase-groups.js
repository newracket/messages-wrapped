// Runs in both statistics workers. Counts are by message, not by substring.
function createPhraseCounter() {
  const families = [
    ["I'm down", /^(?:i am (?:down(?: for (?:it|that|this))?|in|game|up for (?:it|that))|i (?:would be down|am down to join|would love to)|count me in|sign me up|lets do (?:it|this)|(?:that )?works for me|sounds (?:good|like a plan))$/],
    ['Thanks', /^(?:thank you(?: (?:so much|very much))?|thanks(?: (?:a lot|so much|for that))?|ty(?:sm)?|thx|much appreciated|i appreciate (?:it|you|that))$/],
    ['On my way', /^(?:i am on (?:my|the) way|on my way|omw|heading (?:there|over|your way)|i (?:just left|am heading out)|be there soon)$/],
    ['Running late', /^(?:i am (?:running )?(?:a bit |a little )?late|running (?:a bit |a little )?late|i will be (?:a bit |a little )?late|i am behind schedule)$/],
    ['Got it', /^(?:got it|i got it|understood|noted|roger(?: that)?|i see|makes sense|that makes sense|okay|ok|kk)$/],
    ['No worries', /^(?:no worries|no problem|all good|it is all good|you are good|do not worry(?: about it)?|not a problem|it is fine)$/]
  ]
  const groups = new Map()
  const descending = (a, b) => b.count - a.count || a.key.localeCompare(b.key)
  function add(text) {
    if (!text || text.length > 180 || /https?:\/\//i.test(text)) return
    const question = /\?\s*$/u.test(text)
    const cleaned = text.normalize('NFKC').toLowerCase().replace(/[’‘]/g, "'").replace(/<[^<>]*\d+>/gu, ' ')
    const words = cleaned.match(/[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)*/gu) || []
    if (!words.length || words.length > 12) return
    const variant = words.join(' ') + (question ? '?' : '')
    const canonical = words.join(' ')
      .replace(/\b(?:im|i'm|i m)\b/g, 'i am')
      .replace(/\b(?:id|i'd)\b/g, 'i would')
      .replace(/\b(?:ill|i'll)\b/g, 'i will')
      .replace(/\b(?:it's|its)\b/g, 'it is')
      .replace(/\b(?:you're|youre)\b/g, 'you are')
      .replace(/\b(?:dont|don't)\b/g, 'do not')
      .replace(/\b(?:lets|let's)\b/g, 'lets')
      .replace(/^(?:yeah|yep|yup|sure) /, '')
      .replace(/ (?:lol|haha|tbh|fr)$/, '')
      .replace(/\b(?:totally|definitely|absolutely|really) /g, '')
      .replace(/\bdwn\b/g, 'down')
      .replace(/\bthnks\b/g, 'thanks')
      .replace(/'/g, '')
    const family = !question && families.find(([, pattern]) => pattern.test(canonical))
    const key = family ? 'reply:' + family[0] : canonical + (question ? '?' : '')
    if (!groups.has(key)) groups.set(key, {key, label: family ? family[0] : '', count: 0, variants: new Map()})
    const entry = groups.get(key)
    entry.count++
    entry.variants.set(variant, (entry.variants.get(variant) || 0) + 1)
  }

  // Only fold near spellings into established phrases. No fuzzy chaining and
  // no spelling edits to short single words or negations.
  const signature = text => text.length >= 8 && text.length <= 70 && text.includes(' ') &&
      !/\b(?:no|not|never|cant|cannot|wont|dont|didnt)\b/.test(text)
  function near(a, b) {
    if (a.endsWith('?') !== b.endsWith('?') || a.split(' ').length !== b.split(' ').length) return false
    if (Math.abs(a.length - b.length) !== 1) return false
    if (b.length > a.length) [a, b] = [b, a]
    let i = 0
    while (a[i] === b[i] && i < b.length) i++
    // Leave short words alone, where a missing letter often changes meaning.
    const before = b.slice(0, i).split(' ').at(-1)
    const after = b.slice(i).split(' ')[0]
    return before.length + after.length >= 4 && a[i] !== ' ' && a.slice(i + 1) === b.slice(i)
  }

  function result() {
    const ranked = [...groups.values()].sort(descending)
    const anchors = ranked.filter(entry => !entry.label && entry.count >= 2 && signature(entry.key)).slice(0, 120)
    const anchorKeys = new Set(anchors.map(anchor => anchor.key))
    const byLength = new Map()
    for (const anchor of anchors) {
      const len = anchor.key.length
      if (!byLength.has(len)) byLength.set(len, [])
      byLength.get(len).push(anchor)
    }
    const unmerged = []
    for (const entry of ranked) {
      const target = !entry.label && !anchorKeys.has(entry.key) && signature(entry.key)
        ? [...(byLength.get(entry.key.length - 1) || []), ...(byLength.get(entry.key.length + 1) || [])]
          .find(anchor => near(anchor.key, entry.key)) : null
      if (!target) {
        unmerged.push(entry)
        continue
      }
      target.count += entry.count
      for (const [wording, n] of entry.variants) target.variants.set(wording, (target.variants.get(wording) || 0) + n)
    }
    return unmerged.sort(descending).slice(0, 150).map(entry => {
      const variants = [...entry.variants].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      return {label: entry.label || variants[0][0], count: entry.count, variantCount: variants.length, variants: variants.slice(0, 30)}
    })
  }

  return {add, result}
}

function phraseGroupsPanel(groups) {
  const {escape, panel} = WrappedUI
  const rows = groups.map(({label, count, variantCount, variants}) => `<details class="phrase-row">
    <summary><span>${escape(label)} <small>${variantCount} ${variantCount === 1 ? 'variant' : 'variants'}</small></span><strong>${count.toLocaleString()}</strong></summary>
    <ul>${variants.map(([text, n]) => `<li><span>${escape(text)}</span><span>${n.toLocaleString()}</span></li>`).join('')}</ul>
    ${variants.length < variantCount ? '<p class="caption">Showing the 30 most frequent variants.</p>' : ''}
  </details>`)
  const more = rows.length > 8 ? `<details class="phrase-more"><summary>Show more phrase groups</summary>${rows.slice(8).join('')}</details>` : ''
  return panel('Top phrases', '<p class="caption">Short messages you sent, grouped by similar wording or common replies. Expand a phrase to see what counted.</p>' +
    (rows.slice(0, 8).join('') || '<p class="empty">No matching sent phrases.</p>') + more)
}

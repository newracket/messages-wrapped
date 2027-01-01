// Shared presentation primitives. Markup arguments are composed by callers;
// labels and values from records are escaped before they reach these helpers.
const WrappedUI = {
  escape(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char])
  },
  card({ title, value, detail = '', icon = '', accent = 'var(--primary)', chart = '' }) {
    return `<article class="card" style="--accent:${accent}"><div class="stat-title">${icon}${title}</div><strong>${value}</strong><div class="detail">${detail}</div>${chart}</article>`
  },
  panel(title, content, { actions = '', className = '', icon = '' } = {}) {
    return `<section class="panel ${className}"><div class="panel-head"><h2>${icon}${title}</h2>${actions}</div>${content}</section>`
  },
  split(left, right, wide = false) {
    return `<div class="split${wide ? ' wide' : ''}">${left}${right}</div>`
  },
  tabs(labels, icon = () => '') {
    return labels.map(label => `<button type="button" data-tab="${WrappedUI.escape(label)}">${icon(label)}${WrappedUI.escape(label)}</button>`).join('')
  },
  selectTab(container, value) {
    for (const button of container.querySelectorAll('[data-tab]')) {
      button.setAttribute('aria-current', button.dataset.tab === value ? 'page' : 'false')
    }
  }
}

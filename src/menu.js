// The Ctrl K menu. It opens without animation, because people use it to move fast.
export function createMenu(groups) {
  const dialog = document.getElementById('menu')
  const input = document.getElementById('menu-input')
  const list = document.getElementById('menu-list')
  let options = []
  let at = 0

  function highlight(next) {
    if (!options.length) { input.removeAttribute('aria-activedescendant'); return }
    options[at]?.setAttribute('aria-selected', 'false')
    at = (next + options.length) % options.length
    options[at].setAttribute('aria-selected', 'true')
    options[at].scrollIntoView({ block: 'nearest' })
    input.setAttribute('aria-activedescendant', options[at].id)
  }
  // stay: keep the same item selected and the list where it was, for settings that only change their name.
  function render(stay = false) {
    const keep = stay ? { at, top: list.scrollTop } : { at: 0, top: 0 }
    const words = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean)
    options = []
    list.replaceChildren()
    for (const [title, items] of groups()) {
      const found = items.filter(({ name, also = '' }) => words.every((w) => `${name} ${title} ${also}`.toLowerCase().includes(w)))
      if (!found.length) continue
      const group = document.createElement('div')
      group.setAttribute('role', 'group')
      group.setAttribute('aria-label', title)
      const heading = document.createElement('p')
      heading.textContent = title
      heading.setAttribute('aria-hidden', 'true')
      group.append(heading)
      for (const item of found) {
        const option = document.createElement('div')
        option.id = `menu-${options.length}`
        option.setAttribute('role', 'option')
        option.setAttribute('aria-selected', 'false')
        option.textContent = item.name
        option.addEventListener('click', () => choose(item))
        option.addEventListener('pointermove', () => options[at] !== option && highlight(options.indexOf(option)))
        option.run = item
        options.push(option)
        group.append(option)
      }
      list.append(group)
    }
    if (!options.length) {
      const empty = document.createElement('p')
      empty.className = 'empty'
      empty.textContent = 'Nothing matches. Try “resume” or “dark”.'
      list.append(empty)
    }
    at = 0
    list.scrollTop = keep.top
    highlight(Math.min(keep.at, options.length - 1))
  }
  function choose(item) {
    if (item.stay) { item.run(() => render(true)); return }
    dialog.close()
    item.run()
  }
  // Clicking an item must not take the keyboard away from the search box.
  list.addEventListener('mousedown', (e) => e.preventDefault())
  input.addEventListener('input', () => render())
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); highlight(at + 1) }
    if (e.key === 'ArrowUp') { e.preventDefault(); highlight(at - 1) }
    if (e.key === 'Enter') { e.preventDefault(); if (options[at]) choose(options[at].run) }
  })
  dialog.addEventListener('click', (e) => e.target === dialog && dialog.close())
  return () => {
    if (dialog.open) { dialog.close(); return }
    input.value = ''
    dialog.showModal()
    render()
    input.focus()
  }
}

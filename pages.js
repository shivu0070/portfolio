'use strict'

/* Work page: filter the project index by area. The choice lives in the URL
   (?area=docs) so a filtered view can be shared, refreshed and navigated back to. */
;(() => {
	const chips = [...document.querySelectorAll('.filters .chip')]
	const items = [...document.querySelectorAll('.index-grid .item')]
	const count = document.getElementById('filterCount')
	if (!chips.length || !items.length) return
	const valid = new Set(chips.map(c => c.dataset.filter))

	const apply = (area, push) => {
		if (!valid.has(area)) area = 'all'
		let shown = 0
		chips.forEach(c => c.setAttribute('aria-pressed', String(c.dataset.filter === area)))
		items.forEach(it => {
			const on = area === 'all' || it.dataset.area.split(' ').includes(area)
			it.hidden = !on
			if (on) shown++
		})
		if (count) count.textContent = `${shown} of ${items.length} projects`
		if (push) {
			const url = new URL(location.href)
			if (area === 'all') url.searchParams.delete('area')
			else url.searchParams.set('area', area)
			history.pushState({ area }, '', url)
		}
	}

	chips.forEach(c => c.addEventListener('click', () => apply(c.dataset.filter, true)))
	window.addEventListener('popstate', () => apply(new URL(location.href).searchParams.get('area') || 'all', false))
	apply(new URL(location.href).searchParams.get('area') || 'all', false)
})()

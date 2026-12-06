let activePcFilters = new Set();
let ultimoHashEquipos = '';

function getEstadoVisualPc(pc) {
    if (pc.estado === 'ocupado') return 'uso';
    if (!pc.token || pc.estado === 'apagada' || pc.etiqueta === 'Sin vincular' || pc.etiqueta === 'Pendiente') return 'sin-vincular';
    return 'disponible';
}

function toggleFiltroEquipo(estado) {
    if (activePcFilters.has(estado)) {
        activePcFilters.delete(estado);
    } else {
        activePcFilters.add(estado);
    }

    document.querySelectorAll('#pc-filters .pc-filter-btn').forEach(btn => {
        const key = btn.getAttribute('data-filter');
        btn.classList.toggle('is-active', activePcFilters.has(key));
    });

    ultimoHashEquipos = '';
    renderEquipos();
}

function renderEquipos() {
    const grid = document.getElementById('pcs-grid');
    if (!grid) return;

    const filtered = pcs.filter(pc => {
        const matchesSearch =
            pc.id.toLowerCase().includes(currentSearchQuery) ||
            (pc.nombre && pc.nombre.toLowerCase().includes(currentSearchQuery)) ||
            (pc.usuario && pc.usuario.toLowerCase().includes(currentSearchQuery)) ||
            (pc.detalleFalla && pc.detalleFalla.toLowerCase().includes(currentSearchQuery)) ||
            (pc.ip && pc.ip.toLowerCase().includes(currentSearchQuery));

        const estadoVisual = getEstadoVisualPc(pc);
        const tieneReporte = Boolean(pc.tieneReporte || pc.detalleFalla);
        const matchesFilter =
            activePcFilters.size === 0 ||
            activePcFilters.has(estadoVisual) ||
            (activePcFilters.has('reporte') && tieneReporte);

        return matchesSearch && matchesFilter;
    });

    const nuevoHash = JSON.stringify({
        q: currentSearchQuery,
        filters: Array.from(activePcFilters),
        items: filtered.map(pc => ({
            id: pc.id,
            nombre: pc.nombre,
            estadoVisual: getEstadoVisualPc(pc),
            usuario: pc.usuario || '',
            tieneReporte: Boolean(pc.tieneReporte || pc.detalleFalla),
            detalleFalla: pc.detalleFalla || ''
        }))
    });

    if (nuevoHash === ultimoHashEquipos) return;
    ultimoHashEquipos = nuevoHash;

    if (filtered.length === 0) {
        grid.innerHTML = `<div class="col-span-full py-10 text-center text-xs text-[#64748b]">No se encontraron equipos con los filtros seleccionados.</div>`;
        return;
    }

    grid.innerHTML = filtered.map((pc, index) => {
        const safeId = escapeAttr(pc.id);
        const estadoVisual = getEstadoVisualPc(pc);
        const tieneReporte = Boolean(pc.tieneReporte || pc.detalleFalla);

        let stateClass = 'pc-disponible';
        let innerIcon = '';
        let pillHtml = '';

        if (estadoVisual === 'uso') {
            stateClass = 'pc-uso';
            if (pc.usuario) {
                pillHtml = `<span class="pc-pill pc-pill-uso" title="${escapeHtml(pc.usuario)}">${escapeHtml(pc.usuario)}</span>`;
            }
        } else if (estadoVisual === 'sin-vincular') {
            stateClass = 'pc-sin-vincular';
            innerIcon = `<i data-lucide="unplug" class="w-6 h-6 text-[#3C3E4A]/70"></i>`;
        }

        const warnBadgeHtml = tieneReporte
            ? `<span class="pc-warn-badge" title="${escapeHtml(pc.detalleFalla || 'Reporte pendiente')}"><i data-lucide="alert-triangle" class="w-3.5 h-3.5"></i></span>`
            : '';

        return `
            <div id="pc-card-${index}" onclick="openModal('${safeId}')" oncontextmenu="abrirMenuContextualPc(event, ${index})" class="pc-item ${stateClass}">
                <div id="pc-menu-${index}" onclick="event.stopPropagation()" class="pc-dropdown-menu hidden absolute -top-6 -right-6 w-36 bg-[#F3F1EC] border border-[#B6B8AB] rounded-xl shadow-lg py-1.5 z-30 text-left">
                    <button type="button" onclick="abrirEditarEquipo(event, '${safeId}')" class="w-full px-3 py-1.5 text-xs font-medium text-[#3C3E4A] hover:bg-[#E0DFD2] flex items-center gap-2 cursor-pointer transition-colors">
                        <i data-lucide="pencil" class="w-3.5 h-3.5 text-[#64748b]"></i>
                        <span>Editar nombre</span>
                    </button>
                    <div class="my-1 border-t border-[#B6B8AB]/50"></div>
                    <button type="button" onclick="abrirEliminarRapido(event, '${safeId}')" class="w-full px-3 py-1.5 text-xs font-medium text-[#9a3412] hover:bg-[#E0DFD2] flex items-center gap-2 cursor-pointer transition-colors">
                        <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                        <span>Eliminar</span>
                    </button>
                </div>

                <div class="pc-monitor">
                    ${warnBadgeHtml}
                    <div class="pc-screen">${innerIcon}</div>
                    <div class="pc-neck"></div>
                    <div class="pc-base"></div>
                </div>

                <span class="pc-name">${escapeHtml(pc.nombre)}</span>
                <div class="pc-sub-slot">
                    ${pillHtml}
                </div>
            </div>
        `;
    }).join('');

    if (window.lucide) lucide.createIcons();
}

function closeAllPcMenus() {
    document.querySelectorAll('.pc-dropdown-menu').forEach(menu => menu.classList.add('hidden'));
    document.querySelectorAll('[id^="pc-card-"]').forEach(card => card.classList.remove('z-30'));
}

function togglePcMenu(event, index) {
    event.stopPropagation();
    const menu = document.getElementById(`pc-menu-${index}`);
    const card = document.getElementById(`pc-card-${index}`);
    if (!menu) return;

    const isHidden = menu.classList.contains('hidden');
    closeAllPcMenus();

    if (isHidden) {
        menu.classList.remove('hidden');
        if (card) card.classList.add('z-30');
    }
}

function abrirMenuContextualPc(event, index) {
    event.preventDefault();
    event.stopPropagation();

    const menu = document.getElementById(`pc-menu-${index}`);
    const card = document.getElementById(`pc-card-${index}`);
    if (!menu) return;

    const isHidden = menu.classList.contains('hidden');
    closeAllPcMenus();

    if (isHidden) {
        menu.classList.remove('hidden');
        if (card) card.classList.add('z-30');
        if (window.lucide) lucide.createIcons();
    }
}

document.addEventListener('click', closeAllPcMenus);
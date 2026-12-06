// js/equipos/modal.js: apertura, cierre, datos y reloj en vivo del modal de equipo

let currentPC = null;
let modalTimerInterval = null;

function detenerRelojModal() {
    if (modalTimerInterval) {
        clearInterval(modalTimerInterval);
        modalTimerInterval = null;
    }
}

function formatearTiempoEnVivo(isoInicio) {
    if (!isoInicio) return '—';
    const inicio = new Date(isoInicio).getTime();
    if (isNaN(inicio)) return '—';
    const segsTotales = Math.max(0, Math.floor((Date.now() - inicio) / 1000));
    const horas = Math.floor(segsTotales / 3600);
    const mins = Math.floor((segsTotales % 3600) / 60);
    const segs = segsTotales % 60;
    const mm = String(mins).padStart(2, '0');
    const ss = String(segs).padStart(2, '0');
    return horas > 0 ? `${horas}:${mm}:${ss}` : `${mm}:${ss}`;
}

function openModal(pcId) {
    cerrarModalMasOpciones();
    closeAllPcMenus();
    detenerRelojModal();

    currentPC = (typeof pcId === 'object' && pcId !== null)
        ? pcId
        : pcs.find(p => p.id === pcId || p.nombre === pcId);
    if (!currentPC) return;

    sessionStorage.setItem('daiky_modal_pc', currentPC.id);
    sessionStorage.setItem('daiky_modal_pc_data', JSON.stringify(currentPC));

    cancelModalConfirm();
    if (typeof cerrarMensajeModal === 'function') cerrarMensajeModal();

    document.getElementById('modal-pc-name').textContent = currentPC.nombre;

    const estadoVisual = getEstadoVisualPc(currentPC);
    const estaVinculada = estadoVisual !== 'sin-vincular';
    const tieneReporte = Boolean(currentPC.tieneReporte || currentPC.detalleFalla);

    const estadoEl = document.getElementById('modal-info-estado');
    const textosEstado = {
        'sin-vincular': 'Sin vincular',
        'disponible': 'Disponible',
        'uso': 'En uso'
    };
    const textoBase = textosEstado[estadoVisual] || 'Disponible';
    estadoEl.textContent = tieneReporte ? `${textoBase} · Reporte` : textoBase;
    estadoEl.className = 'text-sm font-bold mt-0.5 ' + (
        estadoVisual === 'uso' ? 'text-[#2e7d32]' :
            estadoVisual === 'disponible' ? 'text-[#3C3E4A]' : 'text-[#9FA3AD]'
    );

    const tiempoEl = document.getElementById('modal-info-ip');
    const tarjetaTiempo = tiempoEl ? tiempoEl.closest('div') : null;
    const labelTiempo = tarjetaTiempo ? tarjetaTiempo.querySelector('p, span, label') : null;
    if (labelTiempo) {
        labelTiempo.textContent = 'Tiempo en sesión';
        labelTiempo.style.color = '#9FA3AD';
    }
    if (tarjetaTiempo) {
        tarjetaTiempo.style.backgroundColor = '#F3F1EC';
        tarjetaTiempo.style.borderColor = '#B6B8AB';
    }

    if (tiempoEl) {
        if (estadoVisual === 'uso' && currentPC.inicioSesion) {
            const pintarReloj = () => {
                tiempoEl.textContent = formatearTiempoEnVivo(currentPC.inicioSesion);
            };
            pintarReloj();
            modalTimerInterval = setInterval(pintarReloj, 1000);
        } else {
            tiempoEl.textContent = estaVinculada ? 'Sin sesión activa' : 'No vinculado';
        }
        tiempoEl.style.color = '#3C3E4A';
    }

    const usuarioEl = document.getElementById('modal-info-usuario');
    const tarjetaUsuario = usuarioEl ? usuarioEl.closest('div') : null;
    const labelUsuario = tarjetaUsuario ? tarjetaUsuario.querySelector('p, span, label') : null;
    if (labelUsuario) {
        labelUsuario.textContent = 'Usuario en sesión';
        labelUsuario.style.color = '#9FA3AD';
    }
    if (tarjetaUsuario) {
        tarjetaUsuario.style.backgroundColor = '#F3F1EC';
        tarjetaUsuario.style.borderColor = '#B6B8AB';
    }
    if (usuarioEl) {
        usuarioEl.textContent = currentPC.usuario || 'Ninguno';
        usuarioEl.style.color = '#3C3E4A';
    }

    const controlEl = document.getElementById('modal-info-control');
    const tarjetaControl = controlEl ? controlEl.closest('div') : null;
    const labelControl = tarjetaControl ? tarjetaControl.querySelector('p, span, label') : null;
    if (labelControl) {
        labelControl.textContent = 'Referencia / Folio';
        labelControl.style.color = '#9FA3AD';
    }
    if (tarjetaControl) {
        tarjetaControl.style.backgroundColor = '#F3F1EC';
        tarjetaControl.style.borderColor = '#B6B8AB';
    }
    if (controlEl) {
        controlEl.textContent = currentPC.control
            ? (currentPC.carrera ? `${currentPC.control} · ${currentPC.carrera}` : currentPC.control)
            : '—';
        controlEl.style.color = '#3C3E4A';
    }

    const tokenDisplay = document.getElementById('modal-token-display');
    const tarjetaToken = tokenDisplay ? tokenDisplay.closest('div') : null;
    if (tarjetaToken) {
        tarjetaToken.style.backgroundColor = '#E0DFD2';
        tarjetaToken.style.borderColor = '#B6B8AB';
    }
    const copyBtn = document.getElementById('btn-copy-token');
    if (currentPC.token) {
        tokenDisplay.textContent = currentPC.token;
        tokenDisplay.className = 'font-mono text-base sm:text-lg font-extrabold text-[#3C3E4A] tracking-wider';
        if (copyBtn) copyBtn.classList.remove('hidden');
    } else {
        tokenDisplay.textContent = 'Sin token generado.';
        tokenDisplay.className = 'text-xs font-medium text-[#3C3E4A]/80';
        if (copyBtn) copyBtn.classList.add('hidden');
    }

    const btnGenerar = document.querySelector('[onclick*="generarTokenModal"]');
    const btnBloquear = document.querySelector('[onclick*="bloquearEquipoModal"]');
    const btnDesvincular = document.querySelector('[onclick*="solicitarDesvincular"]');
    const moreDivider = document.getElementById('modal-more-divider');
    if (moreDivider) moreDivider.style.display = (currentPC.estaPrendida || estaVinculada) ? 'block' : 'none';
    const btnEliminar = document.querySelector('[onclick*="solicitarEliminar"]');
    const btnLimpiar = document.querySelector('[onclick*="solicitarLimpiarAdmin"]');
    const btnApagar = document.querySelector('[onclick*="solicitarApagarEquipo"]');
    const btnMensaje = document.querySelector('[onclick*="abrirMensajeModal"]');
    if (btnMensaje) btnMensaje.style.display = estadoVisual === 'uso' ? 'inline-flex' : 'none';
    const btnPantalla = document.querySelector('[onclick*="solicitarPantallaModal"]');
    if (btnPantalla) btnPantalla.style.display = (currentPC.estaPrendida && estadoVisual === 'uso') ? 'inline-flex' : 'none';


    if (btnLimpiar) btnLimpiar.style.display = (currentPC.estaPrendida && estadoVisual === 'uso') ? 'inline-flex' : 'none';
    if (btnApagar) btnApagar.style.display = (currentPC.estaPrendida && estadoVisual === 'uso') ? 'inline-flex' : 'none';
    if (btnGenerar) {
        btnGenerar.style.display = !estaVinculada ? 'inline-flex' : 'none';
        btnGenerar.classList.toggle('col-span-2', !estaVinculada);
    }
    if (btnBloquear) btnBloquear.style.display = estadoVisual === 'uso' ? 'inline-flex' : 'none';
    if (btnDesvincular) btnDesvincular.style.display = estaVinculada ? 'inline-flex' : 'none';
    if (btnEliminar) btnEliminar.style.display = 'inline-flex';

    const soloDesvincularYEliminar = estaVinculada && estadoVisual !== 'uso';
    sincronizarBotonesDirectosModal(soloDesvincularYEliminar);

    const moreWrap = document.getElementById('modal-more-wrap');
    if (moreWrap) moreWrap.style.display = (estaVinculada && !soloDesvincularYEliminar) ? '' : 'none';
    ajustarGridBotonesModal();

    const dot = document.getElementById('modal-status-dot');
    dot.className = 'w-2.5 h-2.5 rounded-full ' + (
        estadoVisual === 'uso' ? 'bg-[#2e7d32]' :
            estadoVisual === 'disponible' ? 'bg-[#7F8372]' : 'bg-[#9FA3AD]'
    );

    const modal = document.getElementById('task-modal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    if (window.lucide) lucide.createIcons();
}

function closeModal() {
    cerrarModalMasOpciones();
    detenerRelojModal();
    const modal = document.getElementById('task-modal');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
    cancelModalConfirm();
    if (typeof cerrarMensajeModal === 'function') cerrarMensajeModal();
    sessionStorage.removeItem('daiky_modal_pc');
    sessionStorage.removeItem('daiky_modal_pc_data');
    currentPC = null;
}

function cancelModalConfirm() {
    const box = document.getElementById('modal-confirm-box');
    if (box) box.classList.add('hidden');
    sessionStorage.removeItem('daiky_modal_sub');
}

function actualizarModalAbierto() {
    const modal = document.getElementById('task-modal');
    if (!modal || pcs.length === 0) return;

    if (modal.classList.contains('hidden') || !currentPC) {
        const pcGuardada = sessionStorage.getItem('daiky_modal_pc');
        if (pcGuardada && pcs.some(p => p.id === pcGuardada)) {
            openModal(pcGuardada);
        }
        return;
    }

    const actualizado = pcs.find(p => p.id === currentPC.id);
    if (!actualizado) {
        closeModal();
        return;
    }

    const inicioAnterior = currentPC.inicioSesion;
    const estadoAnterior = getEstadoVisualPc(currentPC);
    currentPC = actualizado;
    sessionStorage.setItem('daiky_modal_pc_data', JSON.stringify(actualizado));

    const estadoVisual = getEstadoVisualPc(currentPC);
    const estaVinculada = estadoVisual !== 'sin-vincular';
    const tieneReporte = Boolean(currentPC.tieneReporte || currentPC.detalleFalla);

    document.getElementById('modal-pc-name').textContent = currentPC.nombre;

    const estadoEl = document.getElementById('modal-info-estado');
    const textosEstado = { 'sin-vincular': 'Sin vincular', 'disponible': 'Disponible', 'uso': 'En uso' };
    const textoBase = textosEstado[estadoVisual] || 'Disponible';
    estadoEl.textContent = tieneReporte ? `${textoBase} · Reporte` : textoBase;
    estadoEl.className = 'text-sm font-bold mt-0.5 ' + (
        estadoVisual === 'uso' ? 'text-[#2e7d32]' :
            estadoVisual === 'disponible' ? 'text-[#3C3E4A]' : 'text-[#9FA3AD]'
    );

    const tiempoEl = document.getElementById('modal-info-ip');
    if (tiempoEl) {
        if (estadoVisual === 'uso' && currentPC.inicioSesion) {
            if (estadoAnterior !== 'uso' || inicioAnterior !== currentPC.inicioSesion || !modalTimerInterval) {
                detenerRelojModal();
                const pintarReloj = () => {
                    tiempoEl.textContent = formatearTiempoEnVivo(currentPC.inicioSesion);
                };
                pintarReloj();
                modalTimerInterval = setInterval(pintarReloj, 1000);
            }
        } else {
            detenerRelojModal();
            tiempoEl.textContent = estaVinculada ? 'Sin sesión activa' : 'No vinculado';
        }
    }

    const usuarioEl = document.getElementById('modal-info-usuario');
    if (usuarioEl) usuarioEl.textContent = currentPC.usuario || 'Ninguno';

    const controlEl = document.getElementById('modal-info-control');
    if (controlEl) {
        controlEl.textContent = currentPC.control
            ? (currentPC.carrera ? `${currentPC.control} · ${currentPC.carrera}` : currentPC.control)
            : '—';
    }

    const tokenDisplay = document.getElementById('modal-token-display');
    const copyBtn = document.getElementById('btn-copy-token');
    if (currentPC.token) {
        if (tokenDisplay.textContent !== currentPC.token) {
            tokenDisplay.textContent = currentPC.token;
            tokenDisplay.className = 'font-mono text-base sm:text-lg font-extrabold text-[#3C3E4A] tracking-wider';
        }
        if (copyBtn) copyBtn.classList.remove('hidden');
    } else {
        tokenDisplay.textContent = 'Sin token generado.';
        tokenDisplay.className = 'text-xs font-medium text-[#3C3E4A]/80';
        if (copyBtn) copyBtn.classList.add('hidden');
    }

    const btnGenerar = document.querySelector('[onclick*="generarTokenModal"]');
    const btnBloquear = document.querySelector('[onclick*="bloquearEquipoModal"]');
    const btnDesvincular = document.querySelector('[onclick*="solicitarDesvincular"]');
    const btnLimpiar = document.querySelector('[onclick*="solicitarLimpiarAdmin"]');
    const btnApagar = document.querySelector('[onclick*="solicitarApagarEquipo"]');

    if (btnLimpiar) btnLimpiar.style.display = (currentPC.estaPrendida && estadoVisual === 'uso') ? 'inline-flex' : 'none';
    if (btnApagar) btnApagar.style.display = (currentPC.estaPrendida && estadoVisual === 'uso') ? 'inline-flex' : 'none';
    if (btnGenerar) {
        btnGenerar.style.display = !estaVinculada ? 'inline-flex' : 'none';
        btnGenerar.classList.toggle('col-span-2', !estaVinculada);
    }
    if (btnBloquear) btnBloquear.style.display = estadoVisual === 'uso' ? 'inline-flex' : 'none';
    if (btnDesvincular) btnDesvincular.style.display = estaVinculada ? 'inline-flex' : 'none';
    const moreDivider = document.getElementById('modal-more-divider');
    if (moreDivider) moreDivider.style.display = (currentPC.estaPrendida || estaVinculada) ? 'block' : 'none';
    const btnMensaje = document.querySelector('[onclick*="abrirMensajeModal"]');
    if (btnMensaje) btnMensaje.style.display = estadoVisual === 'uso' ? 'inline-flex' : 'none';
    const btnPantalla = document.querySelector('[onclick*="solicitarPantallaModal"]');
    if (btnPantalla) btnPantalla.style.display = (currentPC.estaPrendida && estadoVisual === 'uso') ? 'inline-flex' : 'none';

    const soloDesvincularYEliminar = estaVinculada && estadoVisual !== 'uso';
    sincronizarBotonesDirectosModal(soloDesvincularYEliminar);

    const moreWrap = document.getElementById('modal-more-wrap');
    if (moreWrap) moreWrap.style.display = (estaVinculada && !soloDesvincularYEliminar) ? '' : 'none';
    ajustarGridBotonesModal();

    const dot = document.getElementById('modal-status-dot');
    if (dot) {
        dot.className = 'w-2.5 h-2.5 rounded-full ' + (
            estadoVisual === 'uso' ? 'bg-[#2e7d32]' :
                estadoVisual === 'disponible' ? 'bg-[#7F8372]' : 'bg-[#9FA3AD]'
        );
    }
}

function sincronizarBotonesDirectosModal(mostrarDirectos) {
    const wrap = document.getElementById('modal-more-wrap');
    if (!wrap || !wrap.parentElement) return;
    const grid = wrap.parentElement;

    let btnDesv = document.getElementById('btn-direct-desvincular');
    let btnElim = document.getElementById('btn-direct-eliminar');
    let creados = false;

    if (!btnDesv) {
        btnDesv = document.createElement('button');
        btnDesv.id = 'btn-direct-desvincular';
        btnDesv.type = 'button';
        btnDesv.className = 'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#E0DFD2] hover:bg-[#d5d3c4] border border-[#B6B8AB] text-[#3C3E4A] text-xs font-semibold transition-colors cursor-pointer';
        btnDesv.innerHTML = '<i data-lucide="unplug" class="w-4 h-4"></i> Desvincular';
        btnDesv.onclick = () => solicitarDesvincular();
        grid.insertBefore(btnDesv, wrap);
        creados = true;
    }

    if (!btnElim) {
        btnElim = document.createElement('button');
        btnElim.id = 'btn-direct-eliminar';
        btnElim.type = 'button';
        btnElim.className = 'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#F3F1EC] hover:bg-[#dc2626]/10 border border-[#dc2626]/30 text-[#dc2626] text-xs font-semibold transition-colors cursor-pointer';
        btnElim.innerHTML = '<i data-lucide="trash-2" class="w-4 h-4"></i> Eliminar';
        btnElim.onclick = () => solicitarEliminar();
        grid.insertBefore(btnElim, wrap);
        creados = true;
    }

    btnDesv.style.display = mostrarDirectos ? 'inline-flex' : 'none';
    btnElim.style.display = mostrarDirectos ? 'inline-flex' : 'none';

    // Evita duplicar "Eliminar" en móvil cuando ya aparece el botón directo
    const btnEliminarMovil = document.getElementById('btn-eliminar-movil');
    const btnEditarMovil = document.getElementById('btn-editar-movil');
    if (btnEliminarMovil) {
        btnEliminarMovil.style.display = mostrarDirectos ? 'none' : 'inline-flex';
    }
    if (btnEditarMovil) {
        btnEditarMovil.classList.toggle('col-span-2', Boolean(mostrarDirectos));
    }

    if (creados && window.lucide) lucide.createIcons();
}

function ajustarGridBotonesModal() {
    const wrap = document.getElementById('modal-more-wrap');
    if (!wrap || !wrap.parentElement) return;
    if (wrap.style.display === 'none') {
        wrap.classList.remove('col-span-2');
        return;
    }

    const otrosVisibles = Array.from(wrap.parentElement.children).filter(el =>
        el !== wrap && el.style.display !== 'none'
    ).length;

    wrap.classList.toggle('col-span-2', otrosVisibles % 2 === 0);
}

function toggleModalMasOpciones(event) {
    if (event) event.stopPropagation();
    const btn = document.getElementById('btn-modal-more');
    const menu = document.getElementById('modal-more-menu');
    const chevron = document.getElementById('modal-more-chevron');
    if (!menu || !btn) return;

    const estabaOculto = menu.classList.contains('hidden');
    if (!estabaOculto) {
        cerrarModalMasOpciones();
        return;
    }

    const rect = btn.getBoundingClientRect();

    // Mostrar temporalmente invisible para medir su altura y ancho reales
    menu.style.visibility = 'hidden';
    menu.style.width = `${Math.max(rect.width, 170)}px`;
    menu.classList.remove('hidden');

    const menuHeight = menu.offsetHeight;
    const menuWidth = menu.offsetWidth;
    const margen = 8;

    const espacioAbajo = window.innerHeight - rect.bottom - margen;
    const abrirArriba = espacioAbajo < menuHeight && rect.top > menuHeight + margen;

    const top = abrirArriba
        ? rect.top - menuHeight - margen
        : Math.min(rect.bottom + margen, window.innerHeight - menuHeight - margen);

    const left = Math.max(
        margen,
        Math.min(rect.left, window.innerWidth - menuWidth - margen)
    );

    menu.style.top = `${top}px`;
    menu.style.left = `${left}px`;
    menu.style.visibility = '';

    if (chevron) chevron.style.transform = 'rotate(180deg)';
    if (window.lucide) lucide.createIcons();
}

window.addEventListener('resize', cerrarModalMasOpciones);
window.addEventListener('scroll', cerrarModalMasOpciones, true);

function cerrarModalMasOpciones() {
    const menu = document.getElementById('modal-more-menu');
    const chevron = document.getElementById('modal-more-chevron');
    if (menu) menu.classList.add('hidden');
    if (chevron) chevron.style.transform = '';
}

document.addEventListener('click', cerrarModalMasOpciones);

window.addEventListener('DOMContentLoaded', () => {
    const subGuardado = sessionStorage.getItem('daiky_modal_sub');
    const raw = sessionStorage.getItem('daiky_modal_pc_data');
    if (raw) {
        try {
            const pcCache = JSON.parse(raw);
            if (pcCache && pcCache.id) {
                openModal(pcCache);
                if (subGuardado === 'mensaje' && typeof abrirMensajeModal === 'function') abrirMensajeModal();
                if (subGuardado === 'desvincular' && typeof solicitarDesvincular === 'function') solicitarDesvincular();
                if (subGuardado === 'eliminar' && typeof solicitarEliminar === 'function') solicitarEliminar();
                if (subGuardado === 'limpiar' && typeof solicitarLimpiarAdmin === 'function') solicitarLimpiarAdmin();
                if (subGuardado === 'apagar' && typeof solicitarApagarEquipo === 'function') solicitarApagarEquipo();
            }
        } catch (e) { }
    }
    requestAnimationFrame(() => {
        document.documentElement.style.visibility = '';
    });
});

function editarEquipoDesdeModal() {
    if (!currentPC) return;
    const id = currentPC.id;
    const nombre = currentPC.nombre;
    closeModal();
    if (typeof mostrarModalEditar === 'function') {
        mostrarModalEditar(id, nombre);
    }
}
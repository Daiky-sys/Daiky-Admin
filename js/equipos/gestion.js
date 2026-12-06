// js/equipos/gestion.js: crear, editar nombre y eliminar equipos

let editingPcId = null;
let deletingPcId = null;

function obtenerSiguienteNumeroPc() {
    let maxNum = pcs.length;
    pcs.forEach(p => {
        const matchId = /^PC-(\d+)$/i.exec(p.id);
        const matchNombre = /^PC-(\d+)$/i.exec(p.nombre || '');
        if (matchId) maxNum = Math.max(maxNum, parseInt(matchId[1], 10));
        if (matchNombre) maxNum = Math.max(maxNum, parseInt(matchNombre[1], 10));
    });

    let siguiente = maxNum + 1;
    const existentes = new Set([
        ...pcs.map(p => (p.id || '').toLowerCase()),
        ...pcs.map(p => (p.nombre || '').toLowerCase())
    ]);

    while (existentes.has(`pc-${String(siguiente).padStart(2, '0')}`)) {
        siguiente += 1;
    }

    return siguiente;
}

function actualizarPreviewLote() {
    const input = document.getElementById('nuevo-equipo-cantidad');
    const preview = document.getElementById('nuevo-equipo-preview');
    if (!input || !preview) return;

    const cant = parseInt(input.value, 10);
    if (!Number.isInteger(cant) || cant < 1) {
        preview.textContent = 'Ingresa un número entero desde 1.';
        return;
    }

    const inicio = obtenerSiguienteNumeroPc();
    const primero = `PC-${String(inicio).padStart(2, '0')}`;
    const ultimo = `PC-${String(inicio + cant - 1).padStart(2, '0')}`;

    preview.textContent = cant === 1
        ? `Se creará: ${primero}`
        : `Se crearán ${cant} equipos: ${primero} hasta ${ultimo}`;
}

function crearNuevoEquipo() {
    const modal = document.getElementById('create-pc-modal');
    const input = document.getElementById('nuevo-equipo-cantidad');
    const errorEl = document.getElementById('nuevo-equipo-error');

    if (!modal || !input) return;

    if (errorEl) errorEl.classList.add('hidden');
    input.value = '1';
    input.oninput = actualizarPreviewLote;
    actualizarPreviewLote();

    modal.classList.remove('hidden');
    modal.classList.add('flex');
    if (window.lucide) lucide.createIcons();
    setTimeout(() => {
        input.focus();
        input.select();
    }, 50);
}

function cerrarCrearEquipoModal() {
    const modal = document.getElementById('create-pc-modal');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
}

async function confirmarCrearEquipo() {
    const input = document.getElementById('nuevo-equipo-cantidad');
    const errorEl = document.getElementById('nuevo-equipo-error');
    if (!input) return;

    const raw = input.value.trim();
    if (!/^\d+$/.test(raw)) {
        if (errorEl) {
            errorEl.textContent = 'Escribe solo números enteros (ej. 1 o 20).';
            errorEl.classList.remove('hidden');
        }
        return;
    }

    const cantidad = parseInt(raw, 10);
    if (cantidad < 1 || cantidad > 100) {
        if (errorEl) {
            errorEl.textContent = 'La cantidad debe estar entre 1 y 100.';
            errorEl.classList.remove('hidden');
        }
        return;
    }

    const existentes = new Set([
        ...pcs.map(p => (p.id || '').toLowerCase()),
        ...pcs.map(p => (p.nombre || '').toLowerCase())
    ]);

    let candidatoNum = obtenerSiguienteNumeroPc();
    const ahora = new Date().toISOString();
    const nuevosEquipos = [];

    while (nuevosEquipos.length < cantidad) {
        const codigo = `PC-${String(candidatoNum).padStart(2, '0')}`;
        if (!existentes.has(codigo.toLowerCase())) {
            existentes.add(codigo.toLowerCase());
            nuevosEquipos.push({
                id_equipo: codigo,
                nombre: codigo,
                token_vinculacion: null,
                estado_vinculacion: 'Sin vincular',
                cuenta_id: CUENTA_ACTUAL,
                ultima_actualizacion: ahora
            });
        }
        candidatoNum += 1;
    }

    try {
        const { error } = await sb.from('equipos').insert(nuevosEquipos);
        if (error) throw error;

        cerrarCrearEquipoModal();
        await cargarDatosSupabase();
        showToast(
            cantidad === 1
                ? `Equipo ${nuevosEquipos[0].id_equipo} creado.`
                : `${cantidad} equipos creados (${nuevosEquipos[0].id_equipo} – ${nuevosEquipos[nuevosEquipos.length - 1].id_equipo}).`
        );
    } catch (err) {
        console.error('error al crear equipos en lote:', err);
        if (errorEl) {
            errorEl.textContent = err.message || 'No se pudieron crear los equipos en Supabase.';
            errorEl.classList.remove('hidden');
        } else {
            showToast('No se pudieron crear los equipos en Supabase.');
        }
    }
}

function mostrarModalEditar(pcId, nombre) {
    editingPcId = pcId;
    const idInput = document.getElementById('edit-pc-id-input');
    const errorEl = document.getElementById('edit-pc-error');
    const modal = document.getElementById('edit-pc-modal');

    if (idInput) idInput.value = nombre;
    if (errorEl) errorEl.classList.add('hidden');
    if (!modal) return;

    sessionStorage.setItem('daiky_modal_edit', JSON.stringify({ id: pcId, nombre }));

    modal.classList.remove('hidden');
    modal.classList.add('flex');
    if (window.lucide) lucide.createIcons();
    if (idInput) setTimeout(() => idInput.focus(), 50);
}

function abrirEditarEquipo(event, pcId) {
    if (event) event.stopPropagation();
    closeAllPcMenus();
    const pc = pcs.find(p => p.id === pcId);
    if (!pc) return;
    mostrarModalEditar(pcId, pc.nombre);
}

function cerrarEditarEquipo() {
    const modal = document.getElementById('edit-pc-modal');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
    sessionStorage.removeItem('daiky_modal_edit');
    editingPcId = null;
}

async function guardarCambiosEquipo() {
    if (!editingPcId) return;
    const idInput = document.getElementById('edit-pc-id-input');
    const errorEl = document.getElementById('edit-pc-error');
    const nuevoNombre = idInput.value.trim();

    if (!nuevoNombre) {
        errorEl.textContent = 'El nombre del equipo no puede estar vacío.';
        errorEl.classList.remove('hidden');
        return;
    }

    const nuevoLower = nuevoNombre.toLowerCase();
    const yaExiste = pcs.some(p =>
        p.id !== editingPcId &&
        (p.nombre.toLowerCase() === nuevoLower || p.id.toLowerCase() === nuevoLower)
    );
    if (yaExiste) {
        errorEl.textContent = `Ya existe un equipo llamado "${nuevoNombre}".`;
        errorEl.classList.remove('hidden');
        return;
    }

    const pcActual = pcs.find(p => p.id === editingPcId);
    const nombreAnterior = pcActual ? pcActual.nombre : editingPcId;

    try {
        const ahora = new Date().toISOString();

        const { error } = await sb
            .from('equipos')
            .update({ nombre: nuevoNombre, ultima_actualizacion: ahora })
            .eq('id_equipo', editingPcId);

        if (error) throw error;

        await Promise.all([
            sb.from('registros')
                .update({ equipo: nuevoNombre })
                .eq('cuenta_id', CUENTA_ACTUAL)
                .in('equipo', [editingPcId, nombreAnterior]),
            sb.from('reportes')
                .update({ equipo: nuevoNombre })
                .eq('cuenta_id', CUENTA_ACTUAL)
                .in('equipo', [editingPcId, nombreAnterior])
        ]);

        cerrarEditarEquipo();
        await cargarDatosSupabase();
        showToast(`Equipo ${nombreAnterior} renombrado a ${nuevoNombre}`);
    } catch (err) {
        errorEl.textContent = err.message || 'No se pudo actualizar el nombre.';
        errorEl.classList.remove('hidden');
    }
}

function mostrarModalEliminarRapido(pcId, etiqueta) {
    deletingPcId = pcId;
    const msgEl = document.getElementById('delete-pc-message');
    if (msgEl) msgEl.textContent = `¿Estás seguro de eliminar permanentemente el equipo ${etiqueta} del laboratorio?`;

    const modal = document.getElementById('delete-pc-modal');
    if (!modal) return;

    sessionStorage.setItem('daiky_modal_delete', JSON.stringify({ id: pcId, nombre: etiqueta }));

    modal.classList.remove('hidden');
    modal.classList.add('flex');
    if (window.lucide) lucide.createIcons();
}

function abrirEliminarRapido(event, pcId) {
    if (event) event.stopPropagation();
    closeAllPcMenus();
    const pc = pcs.find(p => p.id === pcId);
    const etiqueta = pc ? pc.nombre : pcId;
    mostrarModalEliminarRapido(pcId, etiqueta);
}

function cerrarEliminarRapido() {
    const modal = document.getElementById('delete-pc-modal');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
    sessionStorage.removeItem('daiky_modal_delete');
    deletingPcId = null;
}

async function confirmarEliminarRapido() {
    if (!deletingPcId) return;
    const id = deletingPcId;
    const pc = pcs.find(p => p.id === id);
    const nombre = pc ? pc.nombre : id;
    const ahora = new Date().toISOString();

    try {
        await sb
            .from('reportes')
            .delete()
            .in('equipo', [id, nombre]);

        await sb
            .from('registros')
            .update({ estado: 'Finalizado', hora_salida: ahora })
            .in('equipo', [id, nombre])
            .eq('estado', 'Activo');

        const { error } = await sb
            .from('equipos')
            .delete()
            .eq('id_equipo', id);

        if (error) throw error;

        cerrarEliminarRapido();
        await cargarDatosSupabase();
        showToast(`Equipo ${nombre} eliminado.`);
    } catch (err) {
        console.error('error al eliminar equipo:', err);
        showToast('No se pudo eliminar el equipo.');
    }
}

window.addEventListener('DOMContentLoaded', () => {
    const rawEdit = sessionStorage.getItem('daiky_modal_edit');
    if (rawEdit) {
        try {
            const data = JSON.parse(rawEdit);
            if (data && data.id) mostrarModalEditar(data.id, data.nombre || data.id);
        } catch (e) {}
    }

    const rawDelete = sessionStorage.getItem('daiky_modal_delete');
    if (rawDelete) {
        try {
            const data = JSON.parse(rawDelete);
            if (data && data.id) mostrarModalEliminarRapido(data.id, data.nombre || data.id);
        } catch (e) {}
    }
});
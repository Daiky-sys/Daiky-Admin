// js/equipos/acciones.js: comandos remotos (token, bloquear, desvincular, limpiar, apagar, eliminar)

async function generarTokenModal() {
    if (!currentPC) return;

    const caracteres = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let parte1 = '', parte2 = '';
    for (let i = 0; i < 4; i++) parte1 += caracteres.charAt(Math.floor(Math.random() * caracteres.length));
    for (let i = 0; i < 4; i++) parte2 += caracteres.charAt(Math.floor(Math.random() * caracteres.length));

    const nuevoToken = `DKY-${parte1}-${parte2}`;
    const updatedId = currentPC.id;

    try {
        const { error } = await sb
            .from('equipos')
            .update({
                token_vinculacion: nuevoToken,
                estado_vinculacion: 'Pendiente',
                ultima_actualizacion: new Date().toISOString()
            })
            .eq('id_equipo', updatedId);

        if (error) throw error;

        await cargarDatosSupabase();
        openModal(updatedId);
    } catch (err) {
        console.error('error al generar token:', err);
        showToast('No se pudo guardar el token en Supabase.');
    }
}

let copyTokenTimer = null;

function animarBotonCopiado() {
    const btn = document.getElementById('btn-copy-token');
    if (!btn) return;

    clearTimeout(copyTokenTimer);
    btn.classList.add('is-copied');
    btn.innerHTML = `<i data-lucide="check" class="w-3.5 h-3.5 icon-copy-check"></i> Copiar Token`;
    if (window.lucide) lucide.createIcons();

    copyTokenTimer = setTimeout(() => {
        btn.classList.remove('is-copied');
        btn.innerHTML = `<i data-lucide="copy" class="w-3.5 h-3.5"></i> Copiar Token`;
        if (window.lucide) lucide.createIcons();
    }, 1800);
}

function copiarTokenModal() {
    if (!currentPC || !currentPC.token) return;

    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(currentPC.token)
            .then(() => animarBotonCopiado())
            .catch(() => {});
        return;
    }

    try {
        const tempInput = document.createElement('input');
        tempInput.value = currentPC.token;
        document.body.appendChild(tempInput);
        tempInput.select();
        document.execCommand('copy');
        document.body.removeChild(tempInput);
        animarBotonCopiado();
    } catch (err) {}
}

async function bloquearEquipoModal() {
    if (!currentPC) return;
    const id = currentPC.id;
    const nombre = currentPC.nombre;
    const ahora = new Date().toISOString();

    try {
        await sb
            .from('registros')
            .update({ estado: 'Finalizado', hora_salida: ahora })
            .in('equipo', [id, nombre])
            .eq('estado', 'Activo');

        const { error } = await sb
            .from('equipos')
            .update({
                usuario_actual: null,
                referencia_actual: null,
                inicio_sesion: null,
                registro_activo_id: null,
                ultima_actualizacion: ahora
            })
            .eq('id_equipo', id);

        if (error) throw error;

        await cargarDatosSupabase();
        closeModal();
        showToast(`Sesión cerrada y ${nombre} bloqueado.`);
    } catch (err) {
        console.error('error al cerrar sesion:', err);
        showToast('No se pudo cerrar la sesión.');
    }
}

function solicitarDesvincular() {
    if (!currentPC) return;
    if (typeof debeConfirmarAccion === 'function' && !debeConfirmarAccion()) {
        confirmarDesvincularEquipo();
        return;
    }
    const box = document.getElementById('modal-confirm-box');
    const text = document.getElementById('modal-confirm-text');
    const yesBtn = document.getElementById('modal-confirm-yes-btn');

    text.textContent = `¿Desvincular ${currentPC.nombre}? Se limpiará su vinculación y sesión actual.`;
    yesBtn.onclick = confirmarDesvincularEquipo;
    box.classList.remove('hidden');
    sessionStorage.setItem('daiky_modal_sub', 'desvincular');
}

async function confirmarDesvincularEquipo() {
    if (!currentPC) return;
    const id = currentPC.id;
    const nombre = currentPC.nombre;
    const ahora = new Date().toISOString();

    try {
        await sb
            .from('reportes')
            .delete()
            .in('equipo', [id, nombre])
            .eq('estado', 'Pendiente');

        const { error } = await sb
            .from('equipos')
            .update({
                estado_vinculacion: 'Desvincular',
                token_vinculacion: null,
                usuario_actual: null,
                referencia_actual: null,
                inicio_sesion: null,
                registro_activo_id: null,
                ultima_conexion: null,
                ultima_actualizacion: ahora
            })
            .eq('id_equipo', id);

        if (error) throw error;

        await cargarDatosSupabase();
        closeModal();
        showToast(`Orden de desvinculación enviada a ${nombre}.`);
    } catch (err) {
        console.error('error al desvincular:', err);
        showToast('No se pudo desvincular el equipo.');
    }
}

function solicitarEliminar() {
    if (!currentPC) return;
    const box = document.getElementById('modal-confirm-box');
    const text = document.getElementById('modal-confirm-text');
    const yesBtn = document.getElementById('modal-confirm-yes-btn');

    text.textContent = `¿Eliminar permanentemente ${currentPC.nombre} de la base de datos?`;
    yesBtn.onclick = confirmarEliminarEquipo;
    box.classList.remove('hidden');
    sessionStorage.setItem('daiky_modal_sub', 'eliminar');
}

async function confirmarEliminarEquipo() {
    if (!currentPC) return;
    const id = currentPC.id;
    const nombre = currentPC.nombre;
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

        await cargarDatosSupabase();
        closeModal();
        showToast(`Equipo ${nombre} eliminado y desvinculado.`);
    } catch (err) {
        console.error('error al eliminar desde modal:', err);
        showToast('No se pudo eliminar el equipo.');
    }
}

function solicitarLimpiarAdmin() {
    if (!currentPC) return;
    if (typeof debeConfirmarAccion === 'function' && !debeConfirmarAccion()) {
        confirmarLimpiarAdmin();
        return;
    }
    const box = document.getElementById('modal-confirm-box');
    const text = document.getElementById('modal-confirm-text');
    const yesBtn = document.getElementById('modal-confirm-yes-btn');

    text.textContent = `¿Ejecutar limpieza profunda en ${currentPC.nombre}? Se borrarán archivos de usuario, cuentas, juegos y temporales (sin tocar apps de trabajo).`;
    yesBtn.onclick = confirmarLimpiarAdmin;
    box.classList.remove('hidden');
    sessionStorage.setItem('daiky_modal_sub', 'limpiar');
}

async function confirmarLimpiarAdmin() {
    if (!currentPC) return;
    const id = currentPC.id;
    const nombre = currentPC.nombre;

    try {
        const { error } = await sb
            .from('equipos')
            .update({
                comando_remoto: 'limpiar_admin',
                ultima_actualizacion: new Date().toISOString()
            })
            .eq('id_equipo', id);

        if (error) throw error;

        closeModal();
        showToast(`Orden de limpieza enviada a ${nombre}.`);
    } catch (err) {
        console.error('error al enviar limpieza:', err);
        showToast('No se pudo enviar la orden de limpieza.');
    }
}

function solicitarApagarEquipo() {
    if (!currentPC) return;
    if (typeof debeConfirmarAccion === 'function' && !debeConfirmarAccion()) {
        confirmarApagarEquipo();
        return;
    }
    const box = document.getElementById('modal-confirm-box');
    const text = document.getElementById('modal-confirm-text');
    const yesBtn = document.getElementById('modal-confirm-yes-btn');

    text.textContent = `¿Apagar ${currentPC.nombre} ahora? Si hay una sesión activa se cerrará antes de apagar.`;
    yesBtn.onclick = confirmarApagarEquipo;
    box.classList.remove('hidden');
    sessionStorage.setItem('daiky_modal_sub', 'apagar');
}

async function confirmarApagarEquipo() {
    if (!currentPC) return;
    const id = currentPC.id;
    const nombre = currentPC.nombre;

    try {
        const { error } = await sb
            .from('equipos')
            .update({
                comando_remoto: 'apagar',
                ultima_actualizacion: new Date().toISOString()
            })
            .eq('id_equipo', id);

        if (error) throw error;

        closeModal();
        showToast(`Orden de apagado enviada a ${nombre}.`);
    } catch (err) {
        console.error('error al enviar apagado:', err);
        showToast('No se pudo enviar la orden de apagado.');
    }
}

function abrirMensajeModal() {
    if (!currentPC) return;
    cancelModalConfirm();
    const box = document.getElementById('modal-mensaje-box');
    const input = document.getElementById('modal-mensaje-input');
    if (!box || !input) return;

    box.classList.remove('hidden');
    sessionStorage.setItem('daiky_modal_sub', 'mensaje');
    setTimeout(() => input.focus(), 50);
    if (window.lucide) lucide.createIcons();
}

function cerrarMensajeModal() {
    const box = document.getElementById('modal-mensaje-box');
    const input = document.getElementById('modal-mensaje-input');
    if (box) box.classList.add('hidden');
    if (input) input.value = '';
    sessionStorage.removeItem('daiky_modal_sub');
}

async function enviarMensajeModal() {
    if (!currentPC) return;
    const input = document.getElementById('modal-mensaje-input');
    const texto = input ? input.value.trim() : '';

    if (!texto) {
        showToast('Escribe un mensaje antes de enviar.');
        return;
    }

    const id = currentPC.id;
    const nombre = currentPC.nombre;

    try {
        const { error } = await sb
            .from('equipos')
            .update({
                mensaje_admin: texto,
                mensaje_visto_at: null,
                ultima_actualizacion: new Date().toISOString()
            })
            .eq('id_equipo', id);

        if (error) throw error;

        cerrarMensajeModal();
        showToast(`Mensaje enviado a ${nombre}.`);
    } catch (err) {
        console.error('error al enviar mensaje:', err);
        showToast('No se pudo enviar el mensaje.');
    }
}
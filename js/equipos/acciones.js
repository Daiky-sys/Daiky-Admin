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

// --- LANZADOR REMOTO DE ENLACES ---

function abrirLanzadorModal() {
    const modal = document.getElementById('launch-url-modal');
    const input = document.getElementById('lanzar-url-input');
    const select = document.getElementById('lanzar-destino-select');
    const errorEl = document.getElementById('lanzar-url-error');
    if (!modal || !input) return;

    input.value = '';
    if (select) select.value = 'en_uso';
    if (errorEl) errorEl.classList.add('hidden');
    cambiarDestinoLanzador();

    modal.classList.remove('hidden');
    modal.classList.add('flex');
    if (window.lucide) lucide.createIcons();
    setTimeout(() => input.focus(), 50);
}

function cerrarLanzadorModal() {
    const modal = document.getElementById('launch-url-modal');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
}

function cambiarDestinoLanzador() {
    const select = document.getElementById('lanzar-destino-select');
    const wrap = document.getElementById('lanzar-lista-wrap');
    const lista = document.getElementById('lanzar-lista-pcs');
    if (!select || !wrap || !lista) return;

    if (select.value !== 'personalizado') {
        wrap.classList.add('hidden');
        return;
    }

    const vinculados = pcs.filter(p => p.etiqueta === 'Vinculado');
    if (vinculados.length === 0) {
        lista.innerHTML = `<p class="col-span-2 text-center text-xs text-[#64748b] py-2">No hay equipos vinculados.</p>`;
    } else {
        lista.innerHTML = vinculados.map(p => `
            <label class="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#F3F1EC] border border-[#B6B8AB] text-xs font-semibold text-[#3C3E4A] cursor-pointer select-none">
                <input type="checkbox" value="${escapeAttr(p.id)}" class="lanzar-pc-check accent-[#3C3E4A]" ${p.estado === 'ocupado' ? 'checked' : ''}>
                <span class="truncate">${escapeHtml(p.nombre)}</span>
            </label>
        `).join('');
    }

    wrap.classList.remove('hidden');
}

async function enviarEnlaceRemoto() {
    const input = document.getElementById('lanzar-url-input');
    const select = document.getElementById('lanzar-destino-select');
    const errorEl = document.getElementById('lanzar-url-error');
    if (!input || !select) return;

    let url = input.value.trim();
    if (!url) {
        errorEl.textContent = 'Pega un enlace antes de enviar.';
        errorEl.classList.remove('hidden');
        return;
    }

    if (!/^https?:\/\//i.test(url)) {
        url = 'https://' + url;
    }

    try {
        new URL(url);
    } catch {
        errorEl.textContent = 'El enlace no parece válido (ej. https://forms.gle/...).';
        errorEl.classList.remove('hidden');
        return;
    }

    let idsObjetivo = [];
    if (select.value === 'en_uso') {
        idsObjetivo = pcs.filter(p => p.estado === 'ocupado').map(p => p.id);
    } else if (select.value === 'vinculados') {
        idsObjetivo = pcs.filter(p => p.etiqueta === 'Vinculado').map(p => p.id);
    } else {
        idsObjetivo = Array.from(document.querySelectorAll('.lanzar-pc-check:checked')).map(cb => cb.value);
    }

    if (idsObjetivo.length === 0) {
        errorEl.textContent = 'No hay equipos seleccionados o disponibles para recibir el enlace.';
        errorEl.classList.remove('hidden');
        return;
    }

    errorEl.classList.add('hidden');

    try {
        const { error } = await sb
            .from('equipos')
            .update({
                comando_remoto: `abrir_url:${url}`,
                ultima_actualizacion: new Date().toISOString()
            })
            .in('id_equipo', idsObjetivo);

        if (error) throw error;

        cerrarLanzadorModal();
        showToast(`Enlace enviado a ${idsObjetivo.length} ${idsObjetivo.length === 1 ? 'equipo' : 'equipos'}.`);
    } catch (err) {
        console.error('error al enviar enlace remoto:', err);
        errorEl.textContent = 'No se pudo enviar el enlace a Supabase.';
        errorEl.classList.remove('hidden');
    }
}

// --- TRANSMISIÓN DE PANTALLA CON PERMISO (WEBRTC + SUPABASE REALTIME) ---

let screenPeer = null;
let screenChannel = null;

async function solicitarPantallaModal() {
    if (!currentPC || !sb) return;

    const id = currentPC.id;
    const nombre = currentPC.nombre;

    closeModal();
    cerrarVisorPantalla(false);

    const modal = document.getElementById('screen-share-modal');
    const title = document.getElementById('screen-share-title');
    const status = document.getElementById('screen-share-status');
    const dot = document.getElementById('screen-share-dot');
    const video = document.getElementById('screen-share-video');
    const placeholder = document.getElementById('screen-share-placeholder');
    const placeholderText = document.getElementById('screen-share-placeholder-text');

    if (title) title.textContent = `Pantalla de ${nombre}`;
    if (status) status.textContent = 'Esperando permiso del usuario...';
    if (dot) dot.className = 'w-2.5 h-2.5 rounded-full bg-[#C6723B] animate-pulse shrink-0';
    if (video) {
        video.srcObject = null;
        video.classList.add('hidden');
    }
    if (placeholder) placeholder.classList.remove('hidden');
    if (placeholderText) placeholderText.textContent = `Solicitando permiso a ${nombre}...`;

    if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }
    if (window.lucide) lucide.createIcons();

    screenChannel = sb.channel('daiky-screen-' + id, {
        config: { broadcast: { self: false } }
    });

    screenChannel.on('broadcast', { event: 'signal' }, async ({ payload }) => {
        if (!payload) return;

        if (payload.type === 'rechazado') {
            cerrarVisorPantalla(false);
            showToast(`${nombre} rechazó compartir su pantalla.`);
            return;
        }

        if (payload.type === 'detenido') {
            cerrarVisorPantalla(false);
            showToast(`${nombre} detuvo la transmisión.`);
            return;
        }

        if (payload.type === 'offer' && payload.sdp) {
            try {
                screenPeer = new RTCPeerConnection({
                    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
                });

                screenPeer.ontrack = (event) => {
                    if (video && event.streams && event.streams[0]) {
                        video.srcObject = event.streams[0];
                        video.classList.remove('hidden');
                        if (placeholder) placeholder.classList.add('hidden');
                        if (status) status.textContent = 'En vivo';
                        if (dot) dot.className = 'w-2.5 h-2.5 rounded-full bg-[#2e7d32] shrink-0';
                    }
                };

                screenPeer.onicecandidate = (e) => {
                    if (e.candidate && screenChannel) {
                        screenChannel.send({
                            type: 'broadcast',
                            event: 'signal',
                            payload: { type: 'ice', candidate: e.candidate }
                        });
                    }
                };

                await screenPeer.setRemoteDescription(new RTCSessionDescription(payload.sdp));
                const answer = await screenPeer.createAnswer();
                await screenPeer.setLocalDescription(answer);

                await screenChannel.send({
                    type: 'broadcast',
                    event: 'signal',
                    payload: { type: 'answer', sdp: answer }
                });
            } catch (err) {
                console.error('error conectando pantalla remota:', err);
                cerrarVisorPantalla(true);
                showToast('No se pudo conectar la transmisión.');
            }
        } else if (payload.type === 'ice' && payload.candidate && screenPeer) {
            try {
                await screenPeer.addIceCandidate(new RTCIceCandidate(payload.candidate));
            } catch (e) { }
        }
    });

    screenChannel.subscribe(async (estadoSub) => {
        if (estadoSub === 'SUBSCRIBED') {
            try {
                const { error } = await sb
                    .from('equipos')
                    .update({
                        comando_remoto: 'solicitar_pantalla',
                        ultima_actualizacion: new Date().toISOString()
                    })
                    .eq('id_equipo', id);

                if (error) throw error;
            } catch (err) {
                console.error('error solicitando pantalla:', err);
                cerrarVisorPantalla(false);
                showToast('No se pudo enviar la solicitud.');
            }
        }
    });
}

function cerrarVisorPantalla(avisar = true) {
    if (avisar && screenChannel) {
        try {
            screenChannel.send({
                type: 'broadcast',
                event: 'signal',
                payload: { type: 'detener' }
            });
        } catch (e) { }
    }

    if (screenPeer) {
        try { screenPeer.close(); } catch (e) { }
        screenPeer = null;
    }

    if (screenChannel && sb) {
        try { sb.removeChannel(screenChannel); } catch (e) { }
        screenChannel = null;
    }

    const video = document.getElementById('screen-share-video');
    if (video) {
        video.srcObject = null;
        video.classList.add('hidden');
    }

    if (visorMinimizado) toggleMinimizarVisor(false);

    const modal = document.getElementById('screen-share-modal');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
}

let visorMinimizado = false;

function toggleMinimizarVisor(forzarEstado) {
    const modal = document.getElementById('screen-share-modal');
    const card = document.getElementById('screen-share-card');
    const body = document.getElementById('screen-share-body');
    const status = document.getElementById('screen-share-status');
    const btn = document.getElementById('btn-toggle-mini-screen');
    if (!modal || !card || !body) return;

    visorMinimizado = typeof forzarEstado === 'boolean' ? forzarEstado : !visorMinimizado;

    if (visorMinimizado) {
        modal.className = 'fixed bottom-4 right-4 z-40 w-80 sm:w-96 flex';
        card.className = 'bg-[#F3F1EC] border border-[#B6B8AB] rounded-2xl w-full flex flex-col shadow-2xl overflow-hidden';
        body.className = 'relative flex-1 bg-[#16181E] flex items-center justify-center h-44 sm:h-52 overflow-hidden';
        if (status) status.classList.add('hidden');
        if (btn) btn.innerHTML = '<i data-lucide="maximize-2" class="w-3.5 h-3.5"></i>';
    } else {
        modal.className = 'fixed inset-0 bg-[#3C3E4A]/70 backdrop-blur-xs z-50 flex items-center justify-center p-4';
        card.className = 'bg-[#F3F1EC] border border-[#B6B8AB] rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-[fadeIn_0.2s_ease-out]';
        body.className = 'relative flex-1 bg-[#16181E] flex items-center justify-center min-h-[320px] sm:min-h-[480px] overflow-hidden';
        if (status) status.classList.remove('hidden');
        if (btn) btn.innerHTML = '<i data-lucide="minimize-2" class="w-3.5 h-3.5"></i>';
    }

    if (window.lucide) lucide.createIcons();
}
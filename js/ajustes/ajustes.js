// js/ajustes/ajustes.js: modal de ajustes, pestañas y datos de cuenta

function abrirConfiguracion(tab = 'cuenta') {
    const modal = document.getElementById('config-modal');
    if (!modal) return;
    sincronizarDatosConfig();
    modal.classList.remove('hidden');

    localStorage.setItem('daiky_config_abierto', 'true');

    const btn = document.querySelector(`.cfg-nav-btn[data-tab="${tab}"]`);
    cambiarTabConfig(tab, btn);
    if (window.lucide) lucide.createIcons();
}

function cerrarConfiguracion() {
    const modal = document.getElementById('config-modal');
    if (modal) modal.classList.add('hidden');
    localStorage.setItem('daiky_config_abierto', 'false');
}

function cambiarTabConfig(tab, btn) {
    document.querySelectorAll('.cfg-nav-btn').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');

    document.querySelectorAll('.cfg-tab-panel').forEach(p => p.classList.add('hidden'));
    const panel = document.getElementById(`cfg-tab-${tab}`);
    if (panel) panel.classList.remove('hidden');

    localStorage.setItem('daiky_config_tab', tab);

    const titulos = {
        cuenta: 'Cuenta',
        seguridad: 'Seguridad',
        privacidad: 'Privacidad y panel',
        temas: 'Temas'
    };
    const titulo = document.getElementById('cfg-titulo');
    if (titulo) titulo.textContent = titulos[tab] || 'Ajustes';
}

function sincronizarDatosConfig() {
    const nombre = localStorage.getItem('perfilNombre') || 'Administrador';
    const correo = localStorage.getItem('perfilCorreo') || 'Sin correo vinculado';
    const espacio = localStorage.getItem('daiky_nombre_espacio') || 'Mi Espacio';
    const foto = localStorage.getItem('perfilFoto') || '';

    const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setTxt('cfg-mini-nombre', nombre);
    setTxt('cfg-val-nombre', nombre);
    setTxt('cfg-val-correo', correo);
    setTxt('cfg-val-espacio', espacio);

    const avatar = document.getElementById('cfg-mini-avatar');
    if (avatar) {
        avatar.innerHTML = foto
            ? `<img src="${foto}" class="w-full h-full object-cover" alt="Perfil">`
            : (typeof obtenerInicialesPerfil === 'function' ? obtenerInicialesPerfil(nombre) : 'AD');
    }

    if (typeof cargarAjustesPrivacidad === 'function') cargarAjustesPrivacidad();
}

function editarCampoConfig(campo) {
    const mapas = {
        nombre: { key: 'perfilNombre', label: 'Nuevo nombre:', def: 'Administrador' },
        correo: { key: 'perfilCorreo', label: 'Correo electrónico:', def: '' },
        espacio: { key: 'daiky_nombre_espacio', label: 'Nombre del espacio:', def: 'Mi Espacio' }
    };
    const cfg = mapas[campo];
    if (!cfg) return;

    const actual = localStorage.getItem(cfg.key) || cfg.def;
    const nuevo = prompt(cfg.label, actual);
    if (nuevo === null) return;

    localStorage.setItem(cfg.key, nuevo.trim() || cfg.def);
    if (campo === 'nombre' && typeof cargarPerfil === 'function') cargarPerfil();
    if (campo === 'espacio') {
        const el = document.getElementById('espacio-nombre-texto');
        if (el) el.textContent = nuevo.trim() || 'Mi Espacio';
    }
    sincronizarDatosConfig();
    showToast('Cambios guardados.');
}


function quitarFotoPerfil() {
    localStorage.removeItem('perfilFoto');
    if (typeof cargarPerfil === 'function') cargarPerfil();
    sincronizarDatosConfig();
    showToast('Foto de perfil eliminada.');
}

function cerrarSesionDemo() {
    cerrarConfiguracion();
    showToast('Cierre de sesión listo para conectar con Supabase Auth.');
}

document.addEventListener('keydown', e => {
    if (e.key === 'Escape') cerrarConfiguracion();
});

function alternarFormularioContrasena(mostrar) {
    const formEl = document.getElementById('seg-pass-form');
    const antEl = document.getElementById('seg-anterior-pass');
    const passEl = document.getElementById('seg-nueva-pass');
    const confEl = document.getElementById('seg-confirmar-pass');

    if (formEl) formEl.classList.toggle('hidden', !mostrar);
    if (!mostrar) {
        if (antEl) antEl.value = '';
        if (passEl) passEl.value = '';
        if (confEl) confEl.value = '';
    } else if (antEl) {
        setTimeout(() => antEl.focus(), 50);
    }
}

async function actualizarContrasenaUsuario() {
    const antEl = document.getElementById('seg-anterior-pass');
    const passEl = document.getElementById('seg-nueva-pass');
    const confEl = document.getElementById('seg-confirmar-pass');

    const anteriorPass = antEl ? antEl.value : '';
    const nuevaPass = passEl ? passEl.value.trim() : '';
    const confPass = confEl ? confEl.value.trim() : '';

    if (!anteriorPass) {
        if (typeof showToast === 'function') showToast('Ingresa tu contraseña anterior.');
        return;
    }
    if (nuevaPass.length < 6) {
        if (typeof showToast === 'function') showToast('La nueva contraseña debe tener al menos 6 caracteres.');
        return;
    }
    if (nuevaPass !== confPass) {
        if (typeof showToast === 'function') showToast('Las contraseñas no coinciden.');
        return;
    }
    if (!sb?.auth?.updateUser) {
        if (typeof showToast === 'function') showToast('Conecta Supabase Auth para cambiar la contraseña.');
        return;
    }

    const { data: userData } = await sb.auth.getUser();
    const correoSesion = userData?.user?.email || (localStorage.getItem('perfilCorreo') || '').trim();

    if (correoSesion && sb.auth.signInWithPassword) {
        const { error: errAuth } = await sb.auth.signInWithPassword({
            email: correoSesion,
            password: anteriorPass
        });
        if (errAuth) {
            if (typeof showToast === 'function') showToast('La contraseña anterior es incorrecta.');
            return;
        }
    }

    const { error } = await sb.auth.updateUser({ password: nuevaPass });
    if (error) {
        if (typeof showToast === 'function') showToast(error.message || 'No se pudo cambiar la contraseña.');
        return;
    }

    alternarFormularioContrasena(false);
    if (typeof showToast === 'function') showToast('Contraseña actualizada correctamente.');
}

async function enviarRecuperacionContrasena() {
    const { data: userData } = await sb?.auth?.getUser?.() || {};
    const correoActual = (userData?.user?.email || localStorage.getItem('perfilCorreo') || '').trim();

    if (!correoActual || correoActual === 'Sin correo vinculado') {
        if (typeof showToast === 'function') showToast('Primero vincula un correo electrónico en Cuenta.');
        return;
    }
    if (!sb?.auth?.resetPasswordForEmail) {
        if (typeof showToast === 'function') showToast('Conecta Supabase Auth para enviar el enlace.');
        return;
    }

    const { error } = await sb.auth.resetPasswordForEmail(correoActual, {
        redirectTo: window.location.origin + window.location.pathname
    });

    if (error) {
        if (typeof showToast === 'function') showToast(error.message || 'No se pudo enviar el correo.');
        return;
    }
    if (typeof showToast === 'function') showToast(`Enlace enviado a ${correoActual}.`);
}

async function cerrarOtrasSesionesUsuario() {
    if (!sb?.auth?.signOut) {
        if (typeof showToast === 'function') showToast('Conecta Supabase Auth para gestionar sesiones.');
        return;
    }

    const { error } = await sb.auth.signOut({ scope: 'others' });
    if (error) {
        if (typeof showToast === 'function') showToast(error.message || 'No se pudieron cerrar otras sesiones.');
        return;
    }
    if (typeof showToast === 'function') showToast('Se cerraron las demás sesiones activas.');
}

document.addEventListener('DOMContentLoaded', () => {
    if (localStorage.getItem('daiky_config_abierto') === 'true') {
        const tabGuardado = localStorage.getItem('daiky_config_tab') || 'cuenta';
        abrirConfiguracion(tabGuardado);
    }
});
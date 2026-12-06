// main.js: arranque: navegación, buscador global, utilidades y render general

// 2. NAVEGACIÓN ENTRE VISTAS
function navigateTo(viewId) {
    if (typeof closeAllPcMenus === 'function') closeAllPcMenus();

    const target = document.getElementById(`view-${viewId}`);
    if (!target) return;

    localStorage.setItem('daiky_vista_actual', viewId);

    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.target === viewId);
    });

    document.querySelectorAll('.view-panel').forEach(panel => {
        panel.classList.remove('active');
    });

    target.classList.add('active');

    // Inicializa la gráfica solo cuando la vista de Inicio está visible
    if (viewId === 'inicio' && typeof Chart !== 'undefined') {
        const chartPrevio = Chart.getChart('usoChart');
        if (chartPrevio) chartPrevio.destroy();
        initChart(true);
    }

    if (window.lucide) lucide.createIcons();
}

const mobileMenuBtn = document.getElementById('mobile-menu-btn');
if (mobileMenuBtn) {
    mobileMenuBtn.addEventListener('click', () => {
        const nav = document.getElementById('sidebar-nav');
        if (!nav) return;
        nav.classList.toggle('hidden');
        nav.classList.toggle('flex');
    });
}


//  BUSCADOR y UTILIDADES
function handleGlobalSearch(query) {
    currentSearchQuery = query.trim().toLowerCase();
    const clearBtn = document.getElementById('clear-search-btn');
    if (clearBtn) clearBtn.classList.toggle('hidden', currentSearchQuery.length === 0);

    renderHistorial();
}

function clearGlobalSearch() {
    const input = document.getElementById('global-search-input');
    input.value = '';
    handleGlobalSearch('');
}

function showToast(message) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = 'toast-in pointer-events-auto flex items-center gap-3 px-5 py-3.5 min-w-[260px] max-w-sm rounded-md bg-[#3C3E4A] text-[#F3F1EC] text-sm font-semibold shadow-xl border border-white/10';
    toast.innerHTML = `
        <i data-lucide="check-circle-2" class="w-5 h-5 text-[#F3F1EC] shrink-0"></i>
        <span class="leading-snug">${escapeHtml(message)}</span>
    `;

    container.appendChild(toast);
    if (window.lucide) lucide.createIcons();

    setTimeout(() => {
        toast.classList.remove('toast-in');
        toast.classList.add('toast-out');
        setTimeout(() => toast.remove(), 410);
    }, 3200);
}

function escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, m => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[m]);
}

function escapeAttr(str) {
    return String(str ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function renderAll() {
    updateKPIs();
    renderInicioAlertas();
    renderEquipos();
    renderHistorial();
    renderReportes();
    if (typeof actualizarModalAbierto === 'function') actualizarModalAbierto();
    // actualiza la grafica cuando llegan los datos reales
    const viewInicio = document.getElementById('view-inicio');
    if (viewInicio && viewInicio.classList.contains('active')) {
        initChart(false);
    }
}

// Cerrar modales con tecla Escape
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        closeAllPcMenus();
        closeModal();
        cerrarEditarEquipo();
        cerrarEliminarRapido();
    }
});

// Inicialización general
window.addEventListener('DOMContentLoaded', () => {
    try {
        if (typeof cargarPerfil === 'function') cargarPerfil();
        renderAll();
        const vistaGuardada = localStorage.getItem('daiky_vista_actual') || 'inicio';
        navigateTo(vistaGuardada);
    } catch (err) {
        console.error('Error al iniciar el panel:', err);
        const inicio = document.getElementById('view-inicio');
        if (inicio) inicio.classList.add('active');
    }

    if (window.lucide) lucide.createIcons();
});

// --- perfil editable (nombre y foto en barra lateral) ---
function obtenerInicialesPerfil(nombre) {
    const partes = nombre.trim().split(/\s+/).filter(Boolean);
    if (partes.length === 0) return 'AD';
    if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
    return (partes[0][0] + partes[1][0]).toUpperCase();
}

function cargarPerfil() {
    const nombre = localStorage.getItem('perfilNombre') || 'Administrador';
    const foto = localStorage.getItem('perfilFoto') || '';

    const texto = document.getElementById('perfil-nombre-texto');
    const iniciales = document.getElementById('perfil-iniciales');
    const img = document.getElementById('perfil-foto-img');

    if (texto) texto.textContent = nombre;
    if (iniciales) iniciales.textContent = obtenerInicialesPerfil(nombre);

    if (img && iniciales) {
        if (foto) {
            img.src = foto;
            img.classList.remove('hidden');
            iniciales.classList.add('hidden');
        } else {
            img.classList.add('hidden');
            iniciales.classList.remove('hidden');
        }
    }
}

function editarNombrePerfil() {
    const texto = document.getElementById('perfil-nombre-texto');
    const input = document.getElementById('perfil-nombre-input');
    if (!texto || !input) return;

    input.value = texto.textContent.trim();
    texto.classList.add('hidden');
    input.classList.remove('hidden');
    input.focus();
    input.select();
}

function guardarNombrePerfil() {
    const texto = document.getElementById('perfil-nombre-texto');
    const input = document.getElementById('perfil-nombre-input');
    if (!texto || !input || input.classList.contains('hidden')) return;

    const nuevo = input.value.trim() || 'Administrador';
    localStorage.setItem('perfilNombre', nuevo);
    texto.textContent = nuevo;

    const iniciales = document.getElementById('perfil-iniciales');
    if (iniciales) iniciales.textContent = obtenerInicialesPerfil(nuevo);

    input.classList.add('hidden');
    texto.classList.remove('hidden');
}

function cancelarNombrePerfil() {
    const texto = document.getElementById('perfil-nombre-texto');
    const input = document.getElementById('perfil-nombre-input');
    if (!texto || !input) return;

    input.classList.add('hidden');
    texto.classList.remove('hidden');
}

function cambiarFotoPerfil(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = e => {
        const imgTmp = new Image();
        imgTmp.onload = () => {
            const canvas = document.createElement('canvas');
            const size = 128;
            canvas.width = size;
            canvas.height = size;
            const ctx = canvas.getContext('2d');

            const min = Math.min(imgTmp.width, imgTmp.height);
            const sx = (imgTmp.width - min) / 2;
            const sy = (imgTmp.height - min) / 2;
            ctx.drawImage(imgTmp, sx, sy, min, min, 0, 0, size, size);

            const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
            localStorage.setItem('perfilFoto', dataUrl);
            cargarPerfil();
        };
        imgTmp.src = e.target.result;
    };
    reader.readAsDataURL(file);
    event.target.value = '';
    
    if (typeof sincronizarDatosConfig === 'function') sincronizarDatosConfig();
}

function toggleSidebar() {
    const sidebar = document.getElementById('app-sidebar');
    const overlay = document.getElementById('sidebar-overlay');
    if (!sidebar) return;

    if (window.innerWidth < 768) {
        // En celular: desliza desde la izquierda
        sidebar.classList.toggle('-translate-x-full');
        if (overlay) overlay.classList.toggle('hidden');
    } else {
        // En escritorio: oculta o muestra la barra lateral
        sidebar.classList.toggle('md:hidden');
    }
}

function cerrarSidebarMovil() {
    if (window.innerWidth >= 768) return;
    const sidebar = document.getElementById('app-sidebar');
    const overlay = document.getElementById('sidebar-overlay');
    if (sidebar) sidebar.classList.add('-translate-x-full');
    if (overlay) overlay.classList.add('hidden');
}
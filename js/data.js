// conexion a supabase y arreglos globales del panel
const SUPABASE_URL = 'https://qdmdfpqakcaijtqgvvln.supabase.co';
const SUPABASE_KEY = 'sb_publishable_WaVez1MdE9dh1drRlhsLlw_7c871Huo';
const CUENTA_ACTUAL = 'default';

const sb = (window.supabase && typeof window.supabase.createClient === 'function')
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
    : null;

let realtimeChannel = null;
let pcs = [];
let historialDatos = [];
let alertas = [];
let registrosCrudos = [];
let currentSearchQuery = '';
let vistosRegistrados = new Map();
let cargaInicialVistos = true;

// formatea fecha iso a dd/mm/yyyy
function formatearFechaCorta(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d)) return '—';
    return d.toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

// formatea fecha iso a hora legible
function formatearHora(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d)) return '—';
    return d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
}


// devuelve texto relativo para los reportes
function tiempoRelativo(iso) {
    if (!iso) return '';
    const diffMin = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
    if (diffMin < 1) return 'Hace un momento';
    if (diffMin < 60) return `Hace ${diffMin} min`;
    const diffHoras = Math.floor(diffMin / 60);
    if (diffHoras < 24) return `Hace ${diffHoras} h`;
    const diffDias = Math.floor(diffHoras / 24);
    return diffDias === 1 ? 'Ayer' : `Hace ${diffDias} días`;
}

function formatearTiempoRelativo(fechaIso) {
    if (!fechaIso) return 'Reciente';
    const diffMs = Date.now() - new Date(fechaIso).getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Hace un momento';
    if (mins < 60) return `Hace ${mins} min`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `Hace ${hrs} h`;
    const dias = Math.floor(hrs / 24);
    return `Hace ${dias} ${dias === 1 ? 'día' : 'días'}`;
}

function calcularSegundosSesion(isoInicio, isoFin, estaActivo) {
    if (!isoInicio) return 0;
    const inicio = new Date(isoInicio).getTime();
    const fin = estaActivo ? Date.now() : (isoFin ? new Date(isoFin).getTime() : NaN);
    if (isNaN(inicio) || isNaN(fin)) return 0;
    return Math.max(0, Math.floor((fin - inicio) / 1000));
}

// calcula y formatea la duración entre entrada y salida
function formatearDuracion(isoInicio, isoFin, estaActivo) {
    if (!isoInicio) return '—';
    const inicio = new Date(isoInicio).getTime();
    const fin = estaActivo ? Date.now() : (isoFin ? new Date(isoFin).getTime() : NaN);
    if (isNaN(inicio) || isNaN(fin)) return '—';

    const segs = Math.max(0, Math.floor((fin - inicio) / 1000));
    const horas = Math.floor(segs / 3600);
    const mins = Math.floor((segs % 3600) / 60);

    if (horas > 0) return `${horas} h ${mins} min`;
    if (mins > 0) return `${mins} min`;
    return `${segs} s`;
}

// descarga equipos, registros y reportes desde supabase
async function cargarDatosSupabase() {
    if (!sb) return;
    try {
        const [resEq, resReg, resRep] = await Promise.all([
            sb.from('equipos').select('*').eq('cuenta_id', CUENTA_ACTUAL),
            sb.from('registros').select('*').eq('cuenta_id', CUENTA_ACTUAL).order('created_at', { ascending: false }).limit(500),
            sb.from('reportes').select('*').eq('cuenta_id', CUENTA_ACTUAL).eq('estado', 'Pendiente').order('created_at', { ascending: false })
        ]);

        const equiposDb = resEq.data || [];
        const registrosDb = resReg.data || [];
        registrosCrudos = registrosDb;
        const reportesDb = resRep.data || [];

        const LIMITE_SIN_LATIDO_MS = 8500; // 8.5s sin latido = sesión cerrada
        const ahoraMs = Date.now();
        const idsParaCerrar = [];

        registrosDb.forEach(r => {
            if (r.estado === 'Activo') {
                const ultimoLatido = new Date(r.hora_salida || r.created_at).getTime();
                if (ahoraMs - ultimoLatido > LIMITE_SIN_LATIDO_MS) {
                    r.estado = 'Finalizado';
                    idsParaCerrar.push(r.id);
                }
            }
        });

        if (idsParaCerrar.length > 0) {
            sb.from('registros')
                .update({ estado: 'Finalizado' })
                .in('id', idsParaCerrar)
                .then(() => { });
        }
        const reportesPorPc = new Map();
        reportesDb.forEach(r => {
            if (!reportesPorPc.has(r.equipo)) reportesPorPc.set(r.equipo, r);
        });

        const activosPorPc = new Map();
        registrosDb.forEach(r => {
            if (r.estado === 'Activo' && !activosPorPc.has(r.equipo)) {
                activosPorPc.set(r.equipo, r);
            }
        });

        equiposDb.forEach(eq => {
            const nombreVisible = eq.nombre || eq.id_equipo;
            const vistoActual = eq.mensaje_visto_at || null;
            const vistoPrevio = vistosRegistrados.get(eq.id_equipo);

            if (!cargaInicialVistos && vistoActual && vistoActual !== vistoPrevio) {
                if (typeof showToast === 'function') {
                    showToast(`${nombreVisible} leyó tu mensaje.`);
                }
            }
            vistosRegistrados.set(eq.id_equipo, vistoActual);
        });
        cargaInicialVistos = false;

        pcs = equiposDb.map(eq => {
            const nombreVisible = eq.nombre || eq.id_equipo;
            const reporte = reportesPorPc.get(eq.id_equipo) || reportesPorPc.get(nombreVisible);
            const sesion = activosPorPc.get(eq.id_equipo) || activosPorPc.get(nombreVisible);
            const vinculacion = eq.estado_vinculacion || 'Sin vincular';
            const estaVinculada = vinculacion === 'Vinculado';

            const ultimaConexionMs = eq.ultima_conexion ? new Date(eq.ultima_conexion).getTime() : 0;
            const estaPrendida = estaVinculada && ultimaConexionMs > 0 && (Date.now() - ultimaConexionMs <= 6000);

            let estado = 'apagada';
            if (estaVinculada) {
                estado = (eq.usuario_actual || sesion) ? 'ocupado' : 'libre';
            }

            return {
                id: eq.id_equipo,
                nombre: nombreVisible,
                estado,
                estaPrendida,
                etiqueta: vinculacion,
                tieneReporte: Boolean(reporte),
                token: eq.token_vinculacion || null,
                usuario: eq.usuario_actual || (sesion ? `${sesion.nombre || ''} ${sesion.apellidos || ''}`.trim() : null),
                control: sesion ? sesion.no_control : null,
                carrera: sesion ? sesion.especialidad : null,
                inicioSesion: eq.inicio_sesion || (sesion ? sesion.created_at : null),
                detalleFalla: reporte ? reporte.descripcion : null,
                reporteId: reporte ? reporte.id : null
            };
        });

        pcs.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }));

        const ahora = new Date();
        const inicioHoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()).getTime();
        const hace7Dias = inicioHoy - (6 * 86400000);
        const inicioMes = new Date(ahora.getFullYear(), ahora.getMonth(), 1).getTime();

        historialDatos = registrosDb.map(r => {
            const ts = new Date(r.created_at).getTime();
            let rango = 'otro';
            if (ts >= inicioHoy) rango = 'hoy';
            else if (ts >= hace7Dias) rango = 'semana';
            else if (ts >= inicioMes) rango = 'mes';

            const eq = equiposDb.find(e => e.id_equipo === r.equipo || e.nombre === r.equipo);
            const nombrePc = eq ? (eq.nombre?.trim() || eq.id_equipo) : (r.equipo || '—');

            return {
                id: r.id,
                rango,
                fecha: formatearFechaCorta(r.created_at),
                pc: nombrePc,
                control: r.no_control || '—',
                usuario: `${r.nombre || ''} ${r.apellidos || ''}`.trim() || 'Sin nombre',
                entrada: formatearHora(r.created_at),
                salida: r.estado === 'Activo' ? 'En Uso' : formatearHora(r.hora_salida),
                duracion: formatearDuracion(r.created_at, r.hora_salida, r.estado === 'Activo'),
                segundos: calcularSegundosSesion(r.created_at, r.hora_salida, r.estado === 'Activo')
            };
        });

        alertas = reportesDb
            .filter(r => r.estado !== 'Resuelto')
            .map(r => {
                const eq = equiposDb.find(e =>
                    e.id_equipo === r.equipo ||
                    e.nombre === r.equipo
                );

                const nombreMostrar = eq
                    ? (eq.nombre?.trim() || eq.id_equipo)
                    : (r.equipo || 'Sin equipo');

                return {
                    id: r.id,
                    pc: nombreMostrar,
                    autor: (r.nombre && r.nombre.trim()) || 'Anónimo',
                    tiempo: tiempoRelativo(r.created_at),
                    desc: r.descripcion || 'Sin descripción'
                };
            });

        if (typeof renderAll === 'function') renderAll();
    } catch (err) {
        console.error('error al cargar datos de supabase:', err);
    }
}

// escucha cambios en tiempo real en las 3 tablas de supabase
function iniciarTiempoReal() {
    if (!sb || realtimeChannel) return;

    realtimeChannel = sb
        .channel('daiky-panel-realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'equipos' }, () => cargarDatosSupabase())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'registros' }, () => cargarDatosSupabase())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'reportes' }, () => cargarDatosSupabase())
        .subscribe((status, err) => {
            console.log('estado realtime:', status, err || '');
        });
}

// recarga cada 3 segundos para mostrar cambios rapido
window.addEventListener('DOMContentLoaded', () => {
    cargarDatosSupabase();
    iniciarTiempoReal();
    setInterval(() => cargarDatosSupabase(), 4000);
});

// carga el nombre del espacio guardado en el navegador
function inicializarNombreEspacio() {
    const textoEl = document.getElementById('espacio-nombre-texto');
    if (!textoEl) return;
    const guardado = localStorage.getItem('daiky_nombre_espacio');
    if (guardado && guardado.trim()) {
        textoEl.textContent = guardado.trim();
    }
}

// activa el modo edicion en linea
function editarNombreEspacio() {
    const textoEl = document.getElementById('espacio-nombre-texto');
    const inputEl = document.getElementById('espacio-nombre-input');
    if (!textoEl || !inputEl) return;

    inputEl.value = textoEl.textContent.trim();
    textoEl.classList.add('hidden');
    inputEl.classList.remove('hidden');
    inputEl.focus();
    inputEl.select();
}

// guarda el nuevo nombre al dar enter o salir del campo
function guardarNombreEspacio() {
    const textoEl = document.getElementById('espacio-nombre-texto');
    const inputEl = document.getElementById('espacio-nombre-input');
    if (!textoEl || !inputEl || inputEl.classList.contains('hidden')) return;

    const nuevo = inputEl.value.trim() || 'Mi Espacio';
    textoEl.textContent = nuevo;
    localStorage.setItem('daiky_nombre_espacio', nuevo);

    inputEl.classList.add('hidden');
    textoEl.classList.remove('hidden');
}

// cancela la edicion con escape
function cancelarNombreEspacio() {
    const textoEl = document.getElementById('espacio-nombre-texto');
    const inputEl = document.getElementById('espacio-nombre-input');
    if (!textoEl || !inputEl) return;

    inputEl.classList.add('hidden');
    textoEl.classList.remove('hidden');
}

document.addEventListener('DOMContentLoaded', inicializarNombreEspacio);
// js/ajustes/privacidad.js: preferencias de privacidad y comportamiento del panel

const DAIKY_PREFS = {
    privacidad: 'daiky_modo_privacidad',
    confirmar: 'daiky_confirmar_acciones',
    notificaciones: 'daiky_notificaciones',
    cobroActivo: 'daiky_cobro_activo',
    tarifaHora: 'daiky_tarifa_hora',
    modalidadCobro: 'daiky_modalidad_cobro',
    cobroMinimo: 'daiky_cobro_minimo',
    redondearCobro: 'daiky_cobro_redondear'
};

function obtenerConfigCobro() {
    return {
        activo: localStorage.getItem(DAIKY_PREFS.cobroActivo) === 'true',
        tarifaHora: Math.max(0, parseFloat(localStorage.getItem(DAIKY_PREFS.tarifaHora)) || 15),
        modalidad: localStorage.getItem(DAIKY_PREFS.modalidadCobro) || 'minuto',
        minimo: Math.max(0, parseFloat(localStorage.getItem(DAIKY_PREFS.cobroMinimo)) || 0),
        redondear: localStorage.getItem(DAIKY_PREFS.redondearCobro) === 'true'
    };
}

function actualizarEstiloRangoDefecto() {
    const box = document.getElementById('rango-defecto-moss');
    const selIni = document.getElementById('ajuste-hora-inicio');
    const selFin = document.getElementById('ajuste-hora-fin');
    if (!box || !selIni || !selFin) return;

    const esRango8a14 = parseInt(selIni.value, 10) === 8 && parseInt(selFin.value, 10) === 14;
    box.classList.toggle('rango-moss-activo', esRango8a14);
}

function cargarAjustesPrivacidad() {
    const modoPrivacidad = localStorage.getItem(DAIKY_PREFS.privacidad) === 'true';
    const confirmarAcciones = localStorage.getItem(DAIKY_PREFS.confirmar) !== 'false';
    const notificaciones = localStorage.getItem(DAIKY_PREFS.notificaciones) !== 'false';
    const horaInicio = localStorage.getItem('daiky_hora_inicio') || '7';
    const horaFin = localStorage.getItem('daiky_hora_fin') || '22';
    const cobro = obtenerConfigCobro();

    const chkPriv = document.getElementById('toggle-modo-privacidad');
    const chkConf = document.getElementById('toggle-confirmar-acciones');
    const chkNoti = document.getElementById('toggle-notificaciones');
    const selIni = document.getElementById('ajuste-hora-inicio');
    const selFin = document.getElementById('ajuste-hora-fin');

    const chkCobro = document.getElementById('toggle-cobro-tiempo');
    const panelCobro = document.getElementById('panel-config-cobro');
    const inpTarifa = document.getElementById('ajuste-tarifa-hora');
    const selMod = document.getElementById('ajuste-modalidad-cobro');
    const inpMin = document.getElementById('ajuste-cobro-minimo');
    const chkRedondear = document.getElementById('toggle-redondear-cobro');

    if (chkPriv) chkPriv.checked = modoPrivacidad;
    if (chkConf) chkConf.checked = confirmarAcciones;
    if (chkNoti) chkNoti.checked = notificaciones;
    if (selIni) selIni.value = String(parseInt(horaInicio, 10));
    if (selFin) selFin.value = String(parseInt(horaFin, 10));

    if (chkCobro) chkCobro.checked = cobro.activo;
    if (panelCobro) panelCobro.classList.toggle('hidden', !cobro.activo);
    if (inpTarifa) inpTarifa.value = cobro.tarifaHora;
    if (selMod) selMod.value = cobro.modalidad;
    if (inpMin) inpMin.value = cobro.minimo;
    if (chkRedondear) chkRedondear.checked = cobro.redondear;

    aplicarModoPrivacidad(modoPrivacidad);
    actualizarEstiloRangoDefecto();
}

function toggleCobroTiempo(activo) {
    localStorage.setItem(DAIKY_PREFS.cobroActivo, activo);
    const panelCobro = document.getElementById('panel-config-cobro');
    if (panelCobro) panelCobro.classList.toggle('hidden', !activo);
    if (typeof renderHistorial === 'function') renderHistorial();
}

function guardarConfigCobro() {
    const inpTarifa = document.getElementById('ajuste-tarifa-hora');
    const selMod = document.getElementById('ajuste-modalidad-cobro');
    const inpMin = document.getElementById('ajuste-cobro-minimo');
    const chkRedondear = document.getElementById('toggle-redondear-cobro');

    if (inpTarifa) localStorage.setItem(DAIKY_PREFS.tarifaHora, Math.max(0, parseFloat(inpTarifa.value) || 0));
    if (selMod) localStorage.setItem(DAIKY_PREFS.modalidadCobro, selMod.value);
    if (inpMin) localStorage.setItem(DAIKY_PREFS.cobroMinimo, Math.max(0, parseFloat(inpMin.value) || 0));
    if (chkRedondear) localStorage.setItem(DAIKY_PREFS.redondearCobro, chkRedondear.checked);

    if (typeof renderHistorial === 'function') renderHistorial();
}

function aplicarModoPrivacidad(activo) {
    document.body.classList.toggle('modo-privacidad-activo', activo);
}

function toggleModoPrivacidad(activo) {
    localStorage.setItem(DAIKY_PREFS.privacidad, activo);
    aplicarModoPrivacidad(activo);
}

function toggleConfirmarAcciones(activo) {
    localStorage.setItem(DAIKY_PREFS.confirmar, activo);
}

function toggleNotificaciones(activo) {
    localStorage.setItem(DAIKY_PREFS.notificaciones, activo);
}

function guardarHorarioDesdeAjustes() {
    const selIni = document.getElementById('ajuste-hora-inicio');
    const selFin = document.getElementById('ajuste-hora-fin');
    if (!selIni || !selFin) return;

    let inicio = parseInt(selIni.value, 10);
    let fin = parseInt(selFin.value, 10);
    if (fin <= inicio) {
        fin = Math.min(23, inicio + 1);
        selFin.value = String(fin);
    }

    localStorage.setItem('daiky_hora_inicio', inicio);
    localStorage.setItem('daiky_hora_fin', fin);

    const dashIni = document.getElementById('grafica-hora-inicio');
    const dashFin = document.getElementById('grafica-hora-fin');
    if (dashIni) dashIni.value = String(inicio);
    if (dashFin) dashFin.value = String(fin);
    if (typeof initChart === 'function') initChart(true);
    actualizarEstiloRangoDefecto();
}

function debeConfirmarAccion() {
    return localStorage.getItem(DAIKY_PREFS.confirmar) !== 'false';
}

function notificacionesActivas() {
    return localStorage.getItem(DAIKY_PREFS.notificaciones) !== 'false';
}

document.addEventListener('DOMContentLoaded', cargarAjustesPrivacidad);
// js/ajustes/temas.js: cambio y persistencia de tema claro/oscuro

function aplicarTema(tema, mostrarAviso = false) {
    const link = document.getElementById('tema-css');
    if (link) {
        link.href = tema === 'oscuro'
            ? 'css/temas/oscuro/oscuro.css'
            : 'css/temas/claro/claro.css';
    }
    localStorage.setItem('daiky_tema', tema);

    const btnClaro = document.getElementById('btn-tema-claro');
    const btnOscuro = document.getElementById('btn-tema-oscuro');

    if (btnClaro) {
        btnClaro.classList.toggle('is-active', tema === 'claro');
        btnClaro.style.borderColor = tema === 'claro' ? '#7F8372' : '';
    }
    if (btnOscuro) {
        btnOscuro.classList.toggle('is-active', tema === 'oscuro');
        btnOscuro.style.borderColor = tema === 'oscuro' ? '#B6B8AB' : '';
    }

    if (typeof initChart === 'function') initChart(true);

    if (mostrarAviso && typeof showToast === 'function') {
        showToast(`Tema ${tema === 'oscuro' ? 'oscuro' : 'claro'} activado.`);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const temaGuardado = localStorage.getItem('daiky_tema') || 'claro';
    aplicarTema(temaGuardado, false);
});
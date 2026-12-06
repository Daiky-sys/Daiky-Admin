// dashboard.js: vista inicio, kpis, grafica y alertas recientes

// actualiza los contadores de inicio con datos reales

let ultimoHashAlertas = '';

function updateKPIs() {
    const ocupados = pcs.filter(p => p.estado === 'ocupado').length;
    const total = pcs.length;
    const fallas = alertas.length;
    const accesosHoy = historialDatos.filter(h => h.rango === 'hoy').length;

    const elActivos = document.getElementById('kpi-equipos-activos');
    const elTotal = document.getElementById('kpi-equipos-total');
    const elAccesos = document.getElementById('kpi-accesos-hoy');
    const elFallas = document.getElementById('kpi-fallas-reportadas');

    if (elActivos) elActivos.textContent = ocupados;
    if (elTotal) elTotal.textContent = `/ ${total}`;
    if (elAccesos) elAccesos.textContent = accesosHoy;
    if (elFallas) elFallas.textContent = fallas;

    const badge = document.getElementById('sidebar-badge-reportes');
    if (badge) {
        if (fallas > 0) {
            badge.style.display = 'flex';
            badge.textContent = fallas;
        } else {
            badge.style.display = 'none';
        }
    }
}

// obtiene el horario configurado para la grafica (por defecto 7:00 a 22:00)
function obtenerHorarioGrafica() {
    let inicio = parseInt(localStorage.getItem('daiky_hora_inicio'), 10);
    let fin = parseInt(localStorage.getItem('daiky_hora_fin'), 10);
    if (isNaN(inicio)) inicio = 7;
    if (isNaN(fin)) fin = 22;
    if (fin <= inicio) fin = Math.min(23, inicio + 1);
    return { inicio, fin };
}

// llena los selectores de horario de 00:00 a 23:00
function inicializarSelectoresGrafica() {
    const selInicio = document.getElementById('grafica-hora-inicio');
    const selFin = document.getElementById('grafica-hora-fin');
    if (!selInicio || !selFin || selInicio.options.length > 0) return;

    const { inicio, fin } = obtenerHorarioGrafica();

    for (let h = 0; h <= 23; h++) {
        const label = `${String(h).padStart(2, '0')}:00`;
        selInicio.add(new Option(label, h, false, h === inicio));
        selFin.add(new Option(label, h, false, h === fin));
    }
}

// guarda el horario y redibuja la grafica
function guardarHorarioGrafica() {
    const selInicio = document.getElementById('grafica-hora-inicio');
    const selFin = document.getElementById('grafica-hora-fin');
    if (!selInicio || !selFin) return;

    let inicio = parseInt(selInicio.value, 10);
    let fin = parseInt(selFin.value, 10);

    if (fin <= inicio) {
        fin = Math.min(23, inicio + 1);
        selFin.value = fin;
    }

    localStorage.setItem('daiky_hora_inicio', inicio);
    localStorage.setItem('daiky_hora_fin', fin);

    initChart(true);
}

// agrupa los registros reales de hoy segun el horario configurado
function obtenerDatosGraficaHoy() {
    inicializarSelectoresGrafica();
    const { inicio, fin } = obtenerHorarioGrafica();

    const conteoPorHora = {};
    const hoyStr = new Date().toLocaleDateString();

    (typeof registrosCrudos !== 'undefined' ? registrosCrudos : []).forEach(reg => {
        if (!reg.created_at) return;
        const d = new Date(reg.created_at);
        if (!isNaN(d) && d.toLocaleDateString() === hoyStr) {
            const h = d.getHours();
            conteoPorHora[h] = (conteoPorHora[h] || 0) + 1;
        }
    });

    const labels = [];
    const dataPoints = [];

    for (let h = inicio; h <= fin; h++) {
        labels.push(`${String(h).padStart(2, '0')}:00`);
        dataPoints.push(conteoPorHora[h] || 0);
    }

    return { labels, dataPoints };
}

function initChart(animar = false) {
    try {
        const canvas = document.getElementById('usoChart');
        if (!canvas || typeof Chart === 'undefined') return;
        const ctx = canvas.getContext('2d');

        const { labels, dataPoints } = obtenerDatosGraficaHoy();
        const maxVal = Math.max(...dataPoints, 0);
        // escala dinámica para que la curva siempre luzca alta aunque haya pocos usuarios
        const yMax = maxVal <= 4 ? 5 : Math.ceil((maxVal * 1.25) / 5) * 5;

        const existingChart = Chart.getChart('usoChart');

        if (existingChart && !animar) {
            existingChart.data.labels = labels;
            existingChart.data.datasets[0].data = dataPoints;
            existingChart.options.scales.y.max = yMax;
            existingChart.update('none');
            return;
        }

        if (existingChart) existingChart.destroy();

        const esOscuro = localStorage.getItem('daiky_tema') === 'oscuro';

        // plugin para dibujar la línea vertical al pasar el cursor
        const lineaVerticalPlugin = {
            id: 'lineaVertical',
            afterDraw(chart) {
                const active = chart.tooltip?._active;
                if (active && active.length) {
                    const x = active[0].element.x;
                    const { top, bottom } = chart.chartArea;
                    const c = chart.ctx;
                    c.save();
                    c.beginPath();
                    c.moveTo(x, top);
                    c.lineTo(x, bottom);
                    c.lineWidth = 1.5;
                    c.strokeStyle = esOscuro ? 'rgba(232, 236, 224, 0.35)' : 'rgba(60, 62, 74, 0.25)';
                    c.stroke();
                    c.restore();
                }
            }
        };

        const createMossGradient = (chart) => {
            const { ctx: c, chartArea, scales } = chart;
            if (!chartArea) return 'rgba(154, 158, 138, 0.4)';

            const datosActuales = chart.data?.datasets?.[0]?.data || dataPoints;
            const maxDato = Math.max(...datosActuales, 1);
            const picoY = scales?.y ? scales.y.getPixelForValue(maxDato) : chartArea.top;
            const bottom = chartArea.bottom;
            const gradient = c.createLinearGradient(0, picoY, 0, bottom);

            if (esOscuro) {
                gradient.addColorStop(0, 'rgba(154, 158, 138, 0.72)');
                gradient.addColorStop(0.75, 'rgba(154, 158, 138, 0.40)');
                gradient.addColorStop(1, 'rgba(154, 158, 138, 0)');
            } else {
                gradient.addColorStop(0, 'rgba(154, 158, 138, 0.72)');
                gradient.addColorStop(0.75, 'rgba(154, 158, 138, 0.40)');
                gradient.addColorStop(1, 'rgba(154, 158, 138, 0)');
            }
            return gradient;
        };

        new Chart(ctx, {
            type: 'line',
            plugins: [lineaVerticalPlugin],
            data: {
                labels,
                datasets: [{
                    data: dataPoints,
                    borderColor: esOscuro ? '#E8ECE0' : '#7F8372',
                    borderWidth: 2,
                    backgroundColor: (context) => createMossGradient(context.chart),
                    fill: true,
                    tension: 0.4,
                    pointRadius: 0,
                    pointHoverRadius: 5,
                    pointHoverBackgroundColor: esOscuro ? '#FFFFFF' : '#F3F1EC',
                    pointHoverBorderColor: esOscuro ? 'rgba(232, 236, 224, 0.5)' : '#3C3E4A',
                    pointHoverBorderWidth: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: 'index', intersect: false },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: esOscuro ? '#2E3446' : '#3C3E4A',
                        titleColor: '#F3F1EC',
                        bodyColor: '#C5CAD6',
                        borderColor: esOscuro ? '#464E68' : 'transparent',
                        borderWidth: esOscuro ? 1 : 0,
                        padding: 10,
                        cornerRadius: 8,
                        displayColors: false,
                        callbacks: {
                            label: (context) => `usuarios : ${context.parsed.y}`
                        }
                    }
                },
                scales: {
                    x: {
                        grid: { display: false },
                        border: { color: esOscuro ? '#323644' : '#B6B8AB' },
                        ticks: { color: esOscuro ? '#9FA3AD' : '#64748b', font: { size: 11 } }
                    },
                    y: {
                        min: 0,
                        max: yMax,
                        ticks: {
                            maxTicksLimit: 6,
                            precision: 0,
                            color: esOscuro ? '#9FA3AD' : '#64748b',
                            font: { size: 11 }
                        },
                        border: { display: false },
                        grid: { color: esOscuro ? 'rgba(159, 163, 173, 0.12)' : 'rgba(182, 184, 171, 0.45)' }
                    }
                }
            }
        });
    } catch (err) {
        console.error('error inicializando la grafica:', err);
    }
}

function renderInicioAlertas() {
    const list = document.getElementById('inicio-alertas-list');
    if (!list) return;

    const actuales = alertas.slice(0, 3);
    const nuevoHash = JSON.stringify(actuales);
    if (nuevoHash === ultimoHashAlertas) return;
    ultimoHashAlertas = nuevoHash;

    if (actuales.length === 0) {
        list.innerHTML = `<div class="p-6 text-center text-xs text-[#64748b] bg-[#E0DFD2]/50 rounded-xl border border-[#B6B8AB]">Sin alertas pendientes</div>`;
        return;
    }

    list.innerHTML = actuales.map(a => `
        <div class="p-4 rounded-xl border border-[#9FA396] hover:border-[#3C3E4A] hover:shadow-xs hover:-translate-y-0.5 transition-all cursor-pointer" onclick="openModal('${escapeAttr(a.pc)}')">
            <div class="flex items-center gap-2 mb-1">
                <i data-lucide="shield-alert" class="w-4 h-4 text-[#7F8372] shrink-0"></i>
                <strong class="text-xs font-bold text-[#3C3E4A]">${escapeHtml(a.pc)}</strong>
                <span class="text-[11px] text-[#9FA3AD] font-medium">${escapeHtml(a.tiempo)}</span>
            </div>
            <p class="text-xs text-[#3C3E4A]/90 pl-6">${escapeHtml(a.desc)}</p>
            <p class="text-[11px] text-[#9FA3AD] pl-6 mt-1">Reportado por: <span class="font-semibold text-[#64748b]">${escapeHtml(a.autor)}</span></p>
         </div>
    `).join('');

    if (window.lucide) lucide.createIcons();
}
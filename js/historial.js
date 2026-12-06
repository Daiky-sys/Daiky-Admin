// historial.js: vista historial, filtros por fecha, horario y exportacion csv

let filtroHistorial = 'hoy';
let filtroFecha = '';
let filtroHora = '';

// llena el selector de horas de 00:00 a 23:00
function inicializarSelectorHoraHistorial() {
    const sel = document.getElementById('historial-hora-select');
    if (!sel || sel.options.length > 1) return;

    for (let h = 0; h <= 23; h++) {
        const label = `${String(h).padStart(2, '0')}:00`;
        sel.add(new Option(label, String(h)));
    }
}

// cambia entre hoy, esta semana y este mes (limpia el calendario)
function setHistorialFilter(filter, btn) {
    filtroHistorial = filter;
    filtroFecha = '';

    const fechaInput = document.getElementById('historial-fecha-input');
    if (fechaInput) fechaInput.value = '';

    document.querySelectorAll('.filter-tab').forEach(t => {
        t.classList.remove('bg-[#3C3E4A]', 'text-[#F3F1EC]');
        t.classList.add('bg-[#F3F1EC]', 'text-[#3C3E4A]', 'border', 'border-[#B6B8AB]', 'hover:bg-[#D8D6C8]');
    });
    if (btn) {
        btn.classList.remove('bg-[#F3F1EC]', 'text-[#3C3E4A]', 'border', 'border-[#B6B8AB]', 'hover:bg-[#D8D6C8]');
        btn.classList.add('bg-[#3C3E4A]', 'text-[#F3F1EC]');
    }
    renderHistorial();
}

// filtra por una fecha exacta desde el calendario
function setHistorialFecha(valor) {
    filtroFecha = valor || '';

    if (filtroFecha) {
        document.querySelectorAll('.filter-tab').forEach(t => {
            t.classList.remove('bg-[#3C3E4A]', 'text-[#F3F1EC]');
            t.classList.add('bg-[#F3F1EC]', 'text-[#3C3E4A]', 'border', 'border-[#B6B8AB]', 'hover:bg-[#D8D6C8]');
        });
    } else {
        const btnActivo = document.querySelector(`.filter-tab[data-filter="${filtroHistorial}"]`);
        if (btnActivo) setHistorialFilter(filtroHistorial, btnActivo);
        return;
    }

    renderHistorial();
}

// filtra por bloque de una hora (ej. 16 -> 16:00 a 16:59)
function setHistorialHora(valor) {
    filtroHora = valor;
    renderHistorial();
}

// saca la hora (0-23) directo de item.entrada (sirve con formato 24h y a.m./p.m.)
function obtenerHoraItem(item) {
    if (typeof item.horaEntrada === 'number' && item.horaEntrada >= 0) return item.horaEntrada;
    if (!item.entrada) return -1;
    const match = /(\d{1,2}):(\d{2})/.exec(item.entrada);
    if (!match) return -1;
    let h = parseInt(match[1], 10);
    const txt = item.entrada.toLowerCase();
    if (txt.includes('p') && h < 12) h += 12;
    if (txt.includes('a') && h === 12) h = 0;
    return h;
}

function getHistorialFiltrado() {
    let fechaCorta = '';
    if (filtroFecha && filtroFecha.includes('-')) {
        const [y, m, d] = filtroFecha.split('-');
        fechaCorta = `${d}/${m}/${y}`;
    }

    return historialDatos.filter(item => {
        const matchFecha = filtroFecha
            ? (item.fechaIso === filtroFecha || item.fecha === fechaCorta)
            : (filtroHistorial === 'mes' ? true :
                filtroHistorial === 'semana' ? (item.rango === 'hoy' || item.rango === 'semana') :
                    item.rango === 'hoy');

        const matchHora = filtroHora === '' ? true : obtenerHoraItem(item) === parseInt(filtroHora, 10);

        const q = currentSearchQuery;
        const matchSearch = !q ||
            item.usuario.toLowerCase().includes(q) ||
            item.pc.toLowerCase().includes(q) ||
            item.control.toLowerCase().includes(q);

        return matchFecha && matchHora && matchSearch;
    });
}

function calcularCostoSesion(segundos) {
    const cfg = typeof obtenerConfigCobro === 'function'
        ? obtenerConfigCobro()
        : { activo: false, tarifaHora: 15, modalidad: 'minuto', minimo: 0, redondear: false };

    if (!cfg.activo) return 0;
    const mins = Math.max(0, (segundos || 0) / 60);
    let monto = 0;

    if (mins > 0) {
        if (cfg.modalidad === 'hora') {
            monto = Math.ceil(mins / 60) * cfg.tarifaHora;
        } else if (cfg.modalidad === 'media_hora') {
            monto = Math.ceil(mins / 30) * (cfg.tarifaHora / 2);
        } else {
            monto = (mins / 60) * cfg.tarifaHora;
        }
    }

    const final = Math.max(monto, cfg.minimo);
    return cfg.redondear ? Math.round(final) : Math.round(final * 100) / 100;
}

function formatearMoneda(valor) {
    const redondear = typeof obtenerConfigCobro === 'function' && obtenerConfigCobro().redondear;
    return redondear ? `$${Math.round(valor || 0)}` : `$${Number(valor || 0).toFixed(2)}`;
}

function renderHistorial() {
    inicializarSelectorHoraHistorial();
    actualizarLimitesCalendarioHistorial();
    const tbody = document.getElementById('historial-tbody');
    if (!tbody) return;

    const cobroOn = typeof obtenerConfigCobro === 'function' && obtenerConfigCobro().activo;
    const thCosto = document.getElementById('th-historial-costo');
    if (thCosto) thCosto.classList.toggle('hidden', !cobroOn);

    const filtered = getHistorialFiltrado();
    if (filtered.length === 0) {
        const cols = cobroOn ? 8 : 7;
        tbody.innerHTML = `<tr><td colspan="${cols}" class="py-8 text-center text-[#64748b]">No hay registros en este periodo.</td></tr>`;
        return;
    }

    tbody.innerHTML = filtered.map(f => {
        const costoHtml = cobroOn
            ? `<td class="py-3 px-4 text-right font-bold text-[#3C3E4A]">${formatearMoneda(calcularCostoSesion(f.segundos))}</td>`
            : '';

        return `
        <tr class="hover:bg-[#E0DFD2]/50 transition-colors">
            <td class="py-3 px-4 font-medium">${escapeHtml(f.fecha)}</td>
            <td class="py-3 px-4"><span title="${escapeHtml(f.pc)}" class="inline-block max-w-[220px] truncate align-middle whitespace-nowrap px-2.5 py-0.5 rounded bg-[#E0DFD2] border border-[#B6B8AB] font-bold text-[11px]">${escapeHtml(f.pc)}</span></td>
            <td class="py-3 px-4 font-mono text-[#64748b]">${escapeHtml(f.control)}</td>
            <td class="py-3 px-4 font-semibold text-[#3C3E4A]">${escapeHtml(f.usuario)}</td>
            <td class="py-3 px-4">${escapeHtml(f.entrada)}</td>
            <td class="py-3 px-4">
                ${f.salida === 'En Uso'
                ? '<span class="text-[#2e7d32] font-semibold">● En Uso</span>'
                : `<span class="text-[#64748b]">${escapeHtml(f.salida)}</span>`}
            </td>
            <td class="py-3 px-4 text-xs font-medium text-[#3C3E4A]">${escapeHtml(f.duracion)}</td>
            ${costoHtml}
        </tr>`;
    }).join('');
}

async function exportarExcel() {
    const filtered = getHistorialFiltrado();
    if (typeof ExcelJS === 'undefined') {
        showToast('No se cargó la librería de Excel.');
        return;
    }

    const cfgCobro = typeof obtenerConfigCobro === 'function' ? obtenerConfigCobro() : { activo: false, redondear: false };
    const cobroOn = cfgCobro.activo;
    const formatoMoneda = cfgCobro.redondear ? '"$"#,##0' : '"$"#,##0.00';
    const ultimaCol = cobroOn ? 'H' : 'G';
    const totalCols = cobroOn ? 8 : 7;

    const nombreEspacio = (
        localStorage.getItem('daiky_nombre_espacio') ||
        document.getElementById('espacio-nombre-texto')?.textContent ||
        'Mi Espacio'
    ).trim();

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Historial Daiky', {
        views: [{ state: 'frozen', ySplit: 2, showGridLines: true }],
        pageSetup: {
            paperSize: 1,              // Tamaño Carta
            orientation: 'landscape',  // Horizontal (si la quieres vertical, cambia a 'portrait')
            fitToPage: true,           // Activa el ajuste automático
            fitToWidth: 1,             // Todas las columnas en 1 página de ancho
            fitToHeight: 0,            // Filas libres hacia abajo (las hojas que necesite)
            horizontalCentered: true,  // Centra la tabla en la hoja
            printTitlesRow: '1:2',     // Repite el título y encabezados en cada página del PDF
            margins: {
                left: 0.3, right: 0.3,
                top: 0.4, bottom: 0.4,
                header: 0.2, footer: 0.2
            }
        }
    });

    // Calcula el ancho automático de Equipo para que no se corte el nombre
    const anchoEquipo = Math.max(35, ...filtered.map(f => String(f.pc || '').length + 4));

    const cols = [
        { key: 'fecha', width: 14 },
        { key: 'pc', width: anchoEquipo },
        { key: 'control', width: 22 },
        { key: 'usuario', width: 30 },
        { key: 'entrada', width: 15 },
        { key: 'salida', width: 15 },
        { key: 'duracion', width: 14 }
    ];
    if (cobroOn) cols.push({ key: 'costo', width: 14 });
    ws.columns = cols;

    // Fila 1: Título limpio sobre fondo blanco
    ws.mergeCells(`A1:${ultimaCol}1`);
    const titleCell = ws.getCell('A1');
    titleCell.value = nombreEspacio;
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
    titleCell.font = { name: 'Segoe UI', bold: true, color: { argb: 'FF3C3E4A' }, size: 15 };
    titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
    ws.getRow(1).height = 38;

    // Fila 2: Encabezados suaves en Garden/Moss con texto Midnight
    const headers = ['Fecha', 'Equipo', 'Referencia / Folio', 'Usuario', 'Hora Entrada', 'Hora Salida', 'Duración'];
    if (cobroOn) headers.push('Costo');
    const headerRow = ws.addRow(headers);
    headerRow.height = 28;
    headerRow.eachCell((cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0DFD2' } };
        cell.font = { name: 'Segoe UI', bold: true, color: { argb: 'FF3C3E4A' }, size: 10.5 };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
        cell.border = {
            top: { style: 'thin', color: { argb: 'FFB6B8AB' } },
            bottom: { style: 'medium', color: { argb: 'FFB6B8AB' } }
        };
    });

    // Filas 3+: Datos
    filtered.forEach((f, idx) => {
        const filaDatos = {
            fecha: f.fecha,
            pc: f.pc,
            control: String(f.control),
            usuario: f.usuario,
            entrada: f.entrada,
            salida: f.salida,
            duracion: f.duracion
        };
        if (cobroOn) filaDatos.costo = calcularCostoSesion(f.segundos);

        const row = ws.addRow(filaDatos);
        row.height = 23;
        const esPar = idx % 2 === 0;
        const bgColor = esPar ? 'FFFFFFFF' : 'FFF3F1EC';
        const esUltima = idx === filtered.length - 1;

        row.eachCell((cell, colNumber) => {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgColor } };
            cell.alignment = {
                vertical: 'middle',
                horizontal: colNumber === 4 ? 'left' : (colNumber === 8 ? 'right' : 'center')
            };

            const esDestacado = colNumber === 2 || colNumber === 7 || colNumber === 8;
            cell.font = {
                name: 'Segoe UI',
                bold: esDestacado,
                color: { argb: colNumber === 3 ? 'FF5E6270' : 'FF3C3E4A' },
                size: 10
            };

            if (colNumber === 6 && f.salida === 'En Uso') {
                cell.font = { name: 'Segoe UI', bold: true, color: { argb: 'FF2E7D32' }, size: 10 };
            }
            if (colNumber === 8) {
                cell.numFmt = formatoMoneda;
            }

            cell.border = {
                bottom: {
                    style: (esUltima && !cobroOn) ? 'medium' : 'thin',
                    color: { argb: (esUltima && !cobroOn) ? 'FF3C3E4A' : 'FFE0DFD2' }
                },
                left: colNumber === 1 ? { style: 'thin', color: { argb: 'FFB6B8AB' } } : undefined,
                right: colNumber === totalCols ? { style: 'thin', color: { argb: 'FFB6B8AB' } } : undefined
            };
        });
    });

    // Fila final: Total (solo si el cobro por tiempo está activo)
    if (cobroOn && filtered.length > 0) {
        const filaTotalIdx = filtered.length + 3;
        const totalRow = ws.addRow({});
        totalRow.height = 28;

        ws.mergeCells(`A${filaTotalIdx}:G${filaTotalIdx}`);
        const labelTotal = ws.getCell(`A${filaTotalIdx}`);
        labelTotal.value = 'Total';
        labelTotal.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0DFD2' } };
        labelTotal.font = { name: 'Segoe UI', bold: true, color: { argb: 'FF3C3E4A' }, size: 11 };
        labelTotal.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };

        const valTotal = ws.getCell(`H${filaTotalIdx}`);
        valTotal.value = { formula: `SUM(H3:H${filaTotalIdx - 1})` };
        valTotal.numFmt = formatoMoneda;
        valTotal.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3C3E4A' } };
        valTotal.font = { name: 'Segoe UI', bold: true, color: { argb: 'FFF3F1EC' }, size: 11 };
        valTotal.alignment = { vertical: 'middle', horizontal: 'right' };

        for (let c = 1; c <= 8; c++) {
            const cell = totalRow.getCell(c);
            cell.border = {
                top: { style: 'medium', color: { argb: 'FF3C3E4A' } },
                bottom: { style: 'medium', color: { argb: 'FF3C3E4A' } },
                left: c === 1 ? { style: 'thin', color: { argb: 'FFB6B8AB' } } : undefined,
                right: c === 8 ? { style: 'thin', color: { argb: 'FFB6B8AB' } } : undefined
            };
        }
    }

    const sufijo = filtroFecha || filtroHistorial;
    const espacioArchivo = nombreEspacio.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ_-]+/g, '_');
    const buffer = await wb.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Historial_${espacioArchivo}_${sufijo}.xlsx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

// limita el calendario desde la fecha del primer registro hasta hoy
function actualizarLimitesCalendarioHistorial() {
    const input = document.getElementById('historial-fecha-input');
    if (!input) return;

    const hoy = new Date();
    const maxFecha = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
    input.max = maxFecha;

    let minFecha = '';
    historialDatos.forEach(item => {
        let iso = item.fechaIso || '';
        if (!iso && item.fecha && item.fecha.includes('/')) {
            const [d, m, y] = item.fecha.split('/');
            if (y && m && d) iso = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
        }
        if (iso && (!minFecha || iso < minFecha)) {
            minFecha = iso;
        }
    });

    input.min = minFecha || maxFecha;
}
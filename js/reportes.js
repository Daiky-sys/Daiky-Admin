// reportes.js: vista reportes conectada a supabase con paleta oficial

function renderReportes() {
    const list = document.getElementById('reportes-list');
    if (!list) return;

    if (alertas.length === 0) {
        list.innerHTML = `<div class="card-ivory p-8 text-center text-xs text-[#64748b]">No hay reportes pendientes en este momento.</div>`;
        return;
    }

    list.innerHTML = alertas.map(rep => `
        <div class="card-ivory p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div class="flex items-start gap-3.5">
                <div class="w-10 h-10 rounded-xl bg-[#F6E3D5] border border-[#C6723B]/40 text-[#C6723B] flex items-center justify-center shrink-0">
                    <i data-lucide="shield-alert" class="w-5 h-5"></i>
                </div>
                <div>
                    <div class="flex flex-wrap items-center gap-2 mb-1">
                        <strong class="text-sm font-bold text-[#3C3E4A]">${escapeHtml(rep.pc)}</strong>
                        <span class="text-xs text-[#64748b]">• ${escapeHtml(rep.tiempo)}</span>
                        <span class="reporte-autor-pill">Por: ${escapeHtml(rep.autor)}</span>
                    </div>
                    <p class="text-xs text-[#3C3E4A]">${escapeHtml(rep.desc)}</p>
                </div>
            </div>
            <div class="flex items-center self-end sm:self-center">
                <button type="button" onclick="resolverReporte('${escapeAttr(rep.id)}', '${escapeAttr(rep.pc)}')"
                    class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#3C3E4A] hover:bg-[#2a2c35] text-[#F3F1EC] text-xs font-semibold transition-colors cursor-pointer">
                    <i data-lucide="check" class="w-4 h-4"></i> Marcar resuelto
                </button>
            </div>
        </div>
    `).join('');

    if (window.lucide) lucide.createIcons();
}

// marca el reporte como resuelto en supabase (sin borrarlo) y recarga los datos
async function resolverReporte(id, pcNombre) {
    try {
        const { error } = await sb
            .from('reportes')
            .update({ estado: 'Resuelto' })
            .eq('id', id);

        if (error) throw error;

        await cargarDatosSupabase();
        showToast(`Reporte de ${pcNombre} resuelto.`);
    } catch (err) {
        console.error('error al resolver reporte:', err);
        showToast('No se pudo actualizar el reporte en Supabase.');
    }
}
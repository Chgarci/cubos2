/*
** File description:
** history.js
*/

import {
    obtenerNombreEvento,
    formatearTiempoWCA,
    aplicarColorResultado
} from "./format.js";
import { obtenerNombreTorneo } from "./api.js";
import { t } from "./i18n.js";

let historialGlobal = [];
let filtrosInicializados = false;

export async function construirHistorial(data) {
    if (!data.results || Object.keys(data.results).length === 0) {
        const tablaHistorial = document.getElementById("tablaHistorial");
        tablaHistorial.replaceChildren();
        mostrarSinResultados(tablaHistorial);
        return;
    }

    const idsUnicos = Object.keys(data.results);
    const mapaNombres = {};
    await Promise.all(
        idsUnicos.map(async id => {
            mapaNombres[id] = await obtenerNombreTorneo(id);
        })
    );

    historialGlobal = [];
    Object.entries(data.results).forEach(([idTorneo, categorias]) => {
        const nombreLegible = mapaNombres[idTorneo] || idTorneo;
        Object.entries(categorias).forEach(([idCategoria, rondas]) => {
            rondas.forEach(ronda => {
                const claveRonda = ronda.round || "ronda_vacia";
                historialGlobal.push({
                    idTorneo,
                    nombreLegible,
                    idCategoria,
                    ronda: t(`rondas.${claveRonda}`),
                    best: ronda.best,
                    average: ronda.average
                });
            });
        });
    });

    if (!filtrosInicializados) {
        document.getElementById("filtroTorneo").addEventListener("input", aplicarFiltros);
        document.getElementById("filtroCategoria").addEventListener("change", aplicarFiltros);
        filtrosInicializados = true;
    }

    aplicarFiltros();
}

function aplicarFiltros() {
    const tablaHistorial = document.getElementById("tablaHistorial");
    tablaHistorial.replaceChildren();

    const busquedaTorneo = document.getElementById("filtroTorneo").value.toLowerCase();
    const categoriaSeleccionada = document.getElementById("filtroCategoria").value;

    const fragmento = document.createDocumentFragment();
    let filasContadas = 0;

    historialGlobal.forEach(item => {
        const coincideTorneo = item.nombreLegible.toLowerCase().includes(busquedaTorneo);
        const coincideCategoria = categoriaSeleccionada === "" || item.idCategoria === categoriaSeleccionada;

        if (coincideTorneo && coincideCategoria) {
            filasContadas++;

            const fila = document.createElement("tr");

            const torneo = document.createElement("td");
            torneo.textContent = item.nombreLegible;

            const categoria = document.createElement("td");
            categoria.textContent = obtenerNombreEvento(item.idCategoria);

            const rondaElemento = document.createElement("td");
            rondaElemento.textContent = item.ronda;

            const mejor = document.createElement("td");
            mejor.textContent = formatearTiempoWCA(item.best, item.idCategoria, "single");
            aplicarColorResultado(mejor, item.best);

            const media = document.createElement("td");
            media.textContent = formatearTiempoWCA(item.average, item.idCategoria, "average");
            aplicarColorResultado(media, item.average);

            fila.appendChild(torneo);
            fila.appendChild(categoria);
            fila.appendChild(rondaElemento);
            fila.appendChild(mejor);
            fila.appendChild(media);

            fragmento.appendChild(fila);
        }
    });

    if (filasContadas === 0) {
        mostrarSinResultados(tablaHistorial);
    } else {
        tablaHistorial.appendChild(fragmento);
    }
}

function mostrarSinResultados(tablaHistorial) {
    const fila = document.createElement("tr");
    const celda = document.createElement("td");
    celda.colSpan = 5;
    celda.textContent = t("sin_resultados_historial");
    fila.appendChild(celda);
    tablaHistorial.appendChild(fila);
}

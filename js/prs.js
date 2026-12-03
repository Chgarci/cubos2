/*
** File description:
** prs.js
*/

import {
    obtenerNombreEvento,
    formatearTiempoWCA,
    aplicarColorResultado
} from "./format.js";
import { obtenerNombreTorneo } from "./api.js";

export async function construirPRs(data) {
    const tablaPRs = document.getElementById("tablaPRs");
    tablaPRs.replaceChildren();

    const mapaPRs = {};
    const singles = data.rank?.singles || [];
    const averages = data.rank?.averages || [];

    singles.forEach(item => {
        if (!mapaPRs[item.eventId]) {
            mapaPRs[item.eventId] = {
                eventId: item.eventId,
                single: 0,
                average: 0,
                torneoSingle: "",
                torneoAverage: ""
            };
        }
        mapaPRs[item.eventId].single = item.best;
    });

    averages.forEach(item => {
        if (!mapaPRs[item.eventId]) {
            mapaPRs[item.eventId] = {
                eventId: item.eventId,
                single: 0,
                average: 0,
                torneoSingle: "",
                torneoAverage: ""
            };
        }
        mapaPRs[item.eventId].average = item.best;
    });

    buscarTorneosPR(data, mapaPRs);

    const listaPRs = Object.values(mapaPRs);

    if (listaPRs.length === 0) {
        const fila = document.createElement("tr");
        const celda = document.createElement("td");
        celda.colSpan = 3;
        celda.textContent = "No hay récords registrados.";
        fila.appendChild(celda);
        tablaPRs.appendChild(fila);
        return;
    }

    const filasResueltas = await Promise.all(
        listaPRs.map(async pr => {
            const [nombreSingle, nombreAverage] = await Promise.all([
                pr.torneoSingle ? obtenerNombreTorneo(pr.torneoSingle) : Promise.resolve(""),
                pr.torneoAverage ? obtenerNombreTorneo(pr.torneoAverage) : Promise.resolve("")
            ]);
            return { pr, nombreSingle, nombreAverage };
        })
    );

    filasResueltas.forEach(({ pr, nombreSingle, nombreAverage }) => {
        const fila = document.createElement("tr");

        const categoria = document.createElement("td");
        categoria.textContent = obtenerNombreEvento(pr.eventId);

        const single = document.createElement("td");
        if (pr.single > 0 || pr.single === -1 || pr.single === -2) {
            const tiempoSingle = document.createElement("div");
            tiempoSingle.textContent = formatearTiempoWCA(pr.single, pr.eventId, "single");
            tiempoSingle.classList.add("tiempo-single");
            aplicarColorResultado(tiempoSingle, pr.single);

            const torneoSingle = document.createElement("div");
            torneoSingle.textContent = nombreSingle || "Competición no encontrada";
            torneoSingle.classList.add("torneo-pr");

            single.appendChild(tiempoSingle);
            single.appendChild(torneoSingle);
        } else {
            single.textContent = "-";
        }

        const average = document.createElement("td");
        if (pr.average > 0 || pr.average === -1 || pr.average === -2) {
            const tiempoAverage = document.createElement("div");
            tiempoAverage.textContent = formatearTiempoWCA(pr.average, pr.eventId, "average");
            tiempoAverage.classList.add("tiempo-average");
            aplicarColorResultado(tiempoAverage, pr.average);

            const torneoAverage = document.createElement("div");
            torneoAverage.textContent = nombreAverage || "Competición no encontrada";
            torneoAverage.classList.add("torneo-pr");

            average.appendChild(tiempoAverage);
            average.appendChild(torneoAverage);
        } else {
            average.textContent = "-";
        }

        fila.appendChild(categoria);
        fila.appendChild(single);
        fila.appendChild(average);
        tablaPRs.appendChild(fila);
    });
}

function actualizarPRDeRonda(ronda, pr, nombreTorneo) {
    if (pr.single !== 0 && ronda.best === pr.single && !pr.torneoSingle) {
        pr.torneoSingle = nombreTorneo;
    }
    if (pr.average !== 0 && ronda.average === pr.average && !pr.torneoAverage) {
        pr.torneoAverage = nombreTorneo;
    }
}

function buscarTorneosPR(data, mapaPRs) {
    if (!data?.results) return;

    for (const [nombreTorneo, categorias] of Object.entries(data.results)) {
        for (const [idCategoria, rondas] of Object.entries(categorias)) {
            const pr = mapaPRs[idCategoria];
            if (!pr) continue;
            rondas.forEach(ronda => actualizarPRDeRonda(ronda, pr, nombreTorneo));
        }
    }
}

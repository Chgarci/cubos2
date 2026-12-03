/*
** File description:
** app.js
*/

import { obtenerCompetidor } from "./api.js";
import { mostrarPerfil } from "./profile.js";
import { procesarBusqueda, guardarBusquedaReciente, mostrarRecientes } from "./search.js";
import { inicializarIdioma, aplicarMensajeI18n } from "./i18n.js";
import { inicializarCalculadora } from "./BPA_WPA.js";

inicializarIdioma();

const botonBuscar = document.getElementById("buscarBtn");
const campoWcaId = document.getElementById("wcaIdInput");

const mensaje = document.getElementById("mensaje");
const perfil = document.getElementById("perfil");
const sugerencias = document.getElementById("sugerencias");

if (botonBuscar) {
    botonBuscar.addEventListener("click", buscarCompetidor);
}

if (campoWcaId) {
    campoWcaId.addEventListener("focus", () => {
        if (!campoWcaId.value.trim()) {
            mostrarRecientes(sugerencias, cargarCompetidor);
        }
    });

    campoWcaId.addEventListener("input", () => {
        if (!campoWcaId.value.trim()) {
            mostrarRecientes(sugerencias, cargarCompetidor);
        }
    });

    campoWcaId.addEventListener("keydown", evento => {
        if (evento.key === "Enter") {
            buscarCompetidor();
        }
    });
}

document.addEventListener("click", evento => {
    if (sugerencias && !evento.target.closest(".buscador, .sugerencias")) {
        sugerencias.replaceChildren();
    }
});

async function buscarCompetidor() {
    const texto = campoWcaId.value.trim();

    sugerencias.replaceChildren();

    if (!texto) {
        mostrarMensaje("escribe_id_o_nombre");
        perfil.hidden = true;
        return;
    }

    perfil.hidden = true;

    await procesarBusqueda(texto, {
        lista: sugerencias,
        mostrarMensaje,
        cargar: cargarCompetidor
    });
}

async function cargarCompetidor(wcaId) {
    campoWcaId.value = wcaId;

    mostrarMensaje("buscando");
    perfil.hidden = true;

    try {
        const data = await obtenerCompetidor(wcaId);

        await mostrarPerfil(data);

        guardarBusquedaReciente({
            id: data.id || wcaId,
            nombre: data.name,
            pais: data.countryId || data.country
        });

        mostrarMensaje();
    } catch (error) {
        console.error(error);
        perfil.hidden = true;

        if (error.isI18n) {
            mostrarMensaje(error.message, error.context);
        } else {
            mostrarMensaje("error_cargar_competidor_fallback");
        }
    }
}

function mostrarMensaje(clave = "", variables = {}) {
    aplicarMensajeI18n(mensaje, clave, variables);
}

inicializarCalculadora();

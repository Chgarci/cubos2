/*
** File description:
** api.js
*/

import { API_BASE } from "./config.js";
import { ErrorI18n } from "./i18n.js";

const WCA_OFICIAL = "https://www.worldcubeassociation.org/api/v0";
const COMPETICIONES_BASE = API_BASE.replace("/persons/", "/competitions/");
const PETICIONES_SIMULTANEAS = 10;

// Caché en memoria para la sesión actual
const cacheCompeticiones = new Map();

export function esWcaId(texto) {
    return /^\d{4}[A-Z]{4}\d{2}$/.test(texto);
}

export async function buscarPersonas(nombre) {
    const respuesta = await fetch(
        `${WCA_OFICIAL}/search/persons?q=${encodeURIComponent(nombre)}`
    );

    if (!respuesta.ok) {
        throw new ErrorI18n("error_buscar_personas", { status: respuesta.status, nombre });
    }

    const datos = await respuesta.json();

    return (datos.result || [])
        .filter(persona => persona.wca_id)
        .map(persona => ({
            id: persona.wca_id,
            nombre: persona.name,
            pais: persona.country_iso2
        }));
}

export async function obtenerCompetidor(wcaId) {
    const respuesta = await fetch(`${API_BASE}${wcaId}.json`);

    if (!respuesta.ok) {
        throw new ErrorI18n("error_competidor_no_encontrado", { status: respuesta.status, wcaId });
    }

    return await respuesta.json();
}

// ============================================================
// DATOS DE UNA COMPETICIÓN (fecha + nombre oficial con caché)
// ============================================================

async function obtenerDatosCompeticion(idCompeticion) {
    if (cacheCompeticiones.has(idCompeticion)) {
        return cacheCompeticiones.get(idCompeticion);
    }

    const clave = `cubestats-comp-${idCompeticion}`;

    try {
        const guardada = localStorage.getItem(clave);
        if (guardada) {
            const datos = JSON.parse(guardada);
            if (datos && datos.nombre) {
                cacheCompeticiones.set(idCompeticion, datos);
                return datos;
            }
        }
    } catch {
        // localStorage no disponible o formato antiguo: seguimos a fetch
    }

    const respuesta = await fetch(`${COMPETICIONES_BASE}${idCompeticion}.json`);

    if (!respuesta.ok) {
        throw new ErrorI18n("error_competicion_no_encontrada", { status: respuesta.status, idCompeticion });
    }

    const competicion = await respuesta.json();
    const datos = {
        fecha: competicion.date?.from || "",
        nombre: competicion.name || formatearIdRespaldo(idCompeticion)
    };

    cacheCompeticiones.set(idCompeticion, datos);

    try {
        localStorage.setItem(clave, JSON.stringify(datos));
    } catch {
        // ignorar si localStorage está lleno
    }

    return datos;
}

export async function obtenerNombreTorneo(idCompeticion) {
    if (!idCompeticion || typeof idCompeticion !== "string") return "";

    try {
        const datos = await obtenerDatosCompeticion(idCompeticion);
        return datos.nombre || formatearIdRespaldo(idCompeticion);
    } catch {
        return formatearIdRespaldo(idCompeticion);
    }
}

function formatearIdRespaldo(idTorneo) {
    return idTorneo
        .replace(/([a-záéíóúñ])([A-ZÁÉÍÓÚÑ])/g, "$1 $2")
        .replace(/([A-ZÁÉÍÓÚÑ]+)([A-ZÁÉÍÓÚÑ][a-záéíóúñ])/g, "$1 $2")
        .replace(/([A-Za-zÁÉÍÓÚÑáéíóúñ])(\d)/g, "$1 $2")
        .replace(/(\d)([A-Za-zÁÉÍÓÚÑáéíóúñ])/g, "$1 $2")
        .replace(/\b([N\d]+)\s*x\s*([N\d]+)\b/gi, "$1x$2")
        .replace(/\s+/g, " ")
        .trim();
}



// ============================================================
// FECHAS DE VARIAS COMPETICIONES (y precarga de nombres en caché)
// ============================================================

export async function obtenerFechas(ids, alProgreso = () => {}) {
    const fechas = {};
    let siguiente = 0;
    let completadas = 0;

    async function trabajador() {
        while (siguiente < ids.length) {
            const id = ids[siguiente++];

            try {
                const datos = await obtenerDatosCompeticion(id);
                fechas[id] = datos.fecha;
            } catch {
                fechas[id] = "";
            }

            completadas++;
            alProgreso(completadas);
        }
    }

    const trabajadores = Array.from(
        { length: Math.min(PETICIONES_SIMULTANEAS, ids.length) },
        trabajador
    );

    await Promise.all(trabajadores);

    return fechas;
}

// Constante para representar valores no numéricos en los cálculos matemáticos
const DNF = Infinity;

/**
 * Formatea los dígitos introducidos añadiendo ':' y '.' automáticamente (ej: 13204 -> 1:32.04)
 */
function autoformatearTiempo(valor) {
    const limpio = valor.trim().toUpperCase();
    if (!limpio) return '';

    // Atajos para DNF y DNS
    if (limpio.startsWith('D')) {
        return limpio === 'DNS' || limpio === 'DN' ? limpio : 'DNF';
    }
    if (limpio.startsWith('S')) {
        return 'DNS';
    }

    // Extraer solo números
    let digitos = limpio.replace(/\D/g, '');
    if (!digitos) return '';

    // Limitar a 6 dígitos y eliminar ceros sobrantes a la izquierda
    digitos = digitos.slice(0, 6).replace(/^0+/, '');
    if (!digitos) return '0.00';

    const padded = digitos.padStart(3, '0');
    const centesimas = padded.slice(-2);
    const segundos = padded.slice(-4, -2);
    const minutos = padded.slice(0, -4);

    if (minutos) {
        return `${minutos}:${segundos.padStart(2, '0')}.${centesimas}`;
    }

    return `${parseInt(segundos, 10)}.${centesimas}`;
}

/**
 * Parsea el texto de entrada a un número flotante, retorna DNF, o null si está vacío/inválido.
 */
export function parsearTiempo(valor) {
    if (!valor) return null;
    const texto = valor.trim().toUpperCase().replace(',', '.'); // Normalizamos comas a puntos desde el inicio
    if (!texto) return null;
    
    if (texto === 'DNF' || texto === 'DNS') return DNF;
    
    // 1. Formato con minutos (ej: 1:05.30 o 02:14,15)
    if (texto.includes(':')) {
        const partes = texto.split(':');
        if (partes.length !== 2) return null; // Formato inválido si hay más de un ':'
        const minutos = parseInt(partes[0], 10);
        const segundos = parseFloat(partes[1]);
        
        if (isNaN(minutos) || isNaN(segundos)) return null;
        return minutos * 60 + segundos;
    }
    
    // 2. Formato solo segundos (ej: 8.50 o 12.3)
    const tiempoPuro = parseFloat(texto);
    return isNaN(tiempoPuro) ? null : tiempoPuro;
}

/**
 * Convierte un tiempo numérico en segundos a formato de texto WCA (ej: 101.77 -> 1:41.77)
 */
export function formatearTiempo(segundosTotales) {
    if (segundosTotales === '--' || segundosTotales === 'DNF') return segundosTotales;
    
    const tiempoNum = parseFloat(segundosTotales);
    if (isNaN(tiempoNum)) return '--';
    
    if (tiempoNum >= 60) {
        const minutos = Math.floor(tiempoNum / 60);
        const segundosRestantes = (tiempoNum % 60).toFixed(2);
        // Nos aseguramos de agregar un cero inicial si los segundos son menores a 10 (ej: 1:05.30)
        const segundosFormateados = segundosRestantes < 10 ? '0' + segundosRestantes : segundosRestantes;
        return `${minutos}:${segundosFormateados}`;
    }
    
    return tiempoNum.toFixed(2);
}

/**
 * Lógica pura del cálculo de promedio WCA aplicando truncamiento oficial (Regla 9f4).
 */
export function calcularPromedioWCA(tiempos, formato) {
    if (formato === 'mo3') {
        if (tiempos.includes(DNF)) return 'DNF';
        const suma = tiempos.reduce((a, b) => a + b, 0);
        // Truncamiento estricto de la WCA a dos decimales
        return (((suma / 3) * 100) / 100).toFixed(2);
    } else {
        // Ao5: Regla estricta de cortes por DNF
        const dnfs = tiempos.filter(t => t === DNF).length;
        if (dnfs >= 2) return 'DNF';
        
        const ordenados = [...tiempos].sort((a, b) => a - b);
        // Se descartan de forma segura los extremos reales
        const computables = ordenados.slice(1, 4);
        const suma = computables.reduce((a, b) => a + b, 0);
        // Truncamiento estricto de la WCA a dos decimales
        return (((suma / 3) * 100) / 100).toFixed(2);
    }
}

/**
 * Inicializa los listeners y la lógica de la calculadora BPA/WPA
 */
export function inicializarCalculadora() {
    const formatSelect = document.getElementById('formatSelect');
    if (!formatSelect) return;

    const inputs = Array.from({ length: 5 }, (_, i) => document.getElementById(`attempt${i + 1}`));
    const grupos = Array.from({ length: 5 }, (_, i) => document.getElementById(`group-attempt${i + 1}`));
    
    const bpaEl = document.getElementById('bpa-value');
    const wpaEl = document.getElementById('wpa-value');
    const actualEl = document.getElementById('current-avg-value');

    function procesarCalculos() {
        const formato = formatSelect.value;
        const maxTiempos = formato === 'mo3' ? 3 : 5;
        
        // Obtener los valores crudos escritos por el usuario (números, Infinity o null)
        const tiemposIngresados = inputs.slice(0, maxTiempos).map(input => parsearTiempo(input.value));
        
        // 1. Promedio Actual
        if (tiemposIngresados.every(t => t !== null)) {
            actualEl.textContent = formatearTiempo(calcularPromedioWCA(tiemposIngresados, formato));
        } else {
            actualEl.textContent = '--';
        }
        
        // 2. BPA (Mejor promedio posible: reemplaza vacíos por el escenario ideal puro de 0.01)
        const tiemposBPA = tiemposIngresados.map(t => t === null ? 0.01 : t);
        bpaEl.textContent = formatearTiempo(calcularPromedioWCA(tiemposBPA, formato));
        
        // 3. WPA (Peor promedio posible)
        const tiemposWPA = tiemposIngresados.map(t => t === null ? DNF : t);
        wpaEl.textContent = formatearTiempo(calcularPromedioWCA(tiemposWPA, formato));
    }

    function ajustarInterfazPorFormato() {
        const formato = formatSelect.value;
        
        // Limpiar todos los campos al cambiar de formato
        inputs.forEach(input => input.value = '');

        if (formato === 'mo3') {
            grupos[3].style.display = 'none';
            grupos[4].style.display = 'none';
        } else {
            grupos[3].style.display = 'flex';
            grupos[4].style.display = 'flex';
        }
        procesarCalculos();
    }

    // Eventos
    formatSelect.addEventListener('change', ajustarInterfazPorFormato);
    
    inputs.forEach((input, index) => {
        input.addEventListener('input', (e) => {
            if (e.inputType === 'deleteContentBackward' && (input.value === 'DN' || input.value === 'D')) {
                input.value = '';
            } else {
                input.value = autoformatearTiempo(input.value);
            }
            procesarCalculos();
        });
        
        // Pasar al siguiente campo al pulsar Enter
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault(); // Evita que se envíe el formulario si está dentro de un <form>
                const maxIndex = formatSelect.value === 'mo3' ? 2 : 4;
                
                if (index < maxIndex) {
                    inputs[index + 1].focus();
                } else {
                    input.blur(); // Quita el foco en el último intento (útil para cerrar el teclado en móviles)
                }
            }
        });
    });

    // Inicialización limpia
    ajustarInterfazPorFormato();
}

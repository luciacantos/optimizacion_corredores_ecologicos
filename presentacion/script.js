
/* =========================================
   CONFIGURACIÓN DE REVEAL.JS
   ========================================= */

Reveal.initialize({

    width: 1280,
    height: 720,

    margin: 0.04,

    controls: true,
    progress: true,
    slideNumber: "c/t",

    hash: true,
    center: true,

    transition: "fade",
    transitionSpeed: "slow",

    backgroundTransition: "fade",

    keyboard: true,
    overview: true,

    autoSlide: 0,

    // Notas del orador: tecla S

    plugins: typeof RevealNotes === "undefined"
        ? []
        : [RevealNotes]

}).then(() => {

    iniciarAnimacionRed();

    comprobarDiapositivaMapa();

    Reveal.on("slidechanged", comprobarDiapositivaMapa);

});


/* =========================================
   ANIMACIÓN DE LA RED DE LA PORTADA
   ========================================= */

function iniciarAnimacionRed() {

    const canvas = document.getElementById(
        "network-background"
    );

    if (!canvas) return;

    const ctx = canvas.getContext("2d");

    const WIDTH = 1280;
    const HEIGHT = 720;

    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    const nodos = [];

    const NUM_NODOS = 45;
    const DISTANCIA_MAXIMA = 175;

    let animationId = null;


    /* Crear los nodos */

    for (let i = 0; i < NUM_NODOS; i++) {

        nodos.push({

            x: Math.random() * 650 + 630,
            y: Math.random() * HEIGHT,

            vx: (Math.random() - 0.5) * 0.35,
            vy: (Math.random() - 0.5) * 0.35,

            radio: Math.random() * 3 + 2

        });

    }


    /* Dibujar y actualizar la red */

    function animar() {

        ctx.clearRect(0, 0, WIDTH, HEIGHT);


        // Actualizar posiciones

        nodos.forEach(nodo => {

            nodo.x += nodo.vx;
            nodo.y += nodo.vy;

            if (nodo.x < 590 || nodo.x > WIDTH) {
                nodo.vx *= -1;
            }

            if (nodo.y < 0 || nodo.y > HEIGHT) {
                nodo.vy *= -1;
            }

        });


        // Dibujar las aristas

        for (let i = 0; i < nodos.length; i++) {

            for (let j = i + 1; j < nodos.length; j++) {

                const dx = nodos[i].x - nodos[j].x;
                const dy = nodos[i].y - nodos[j].y;

                const distancia = Math.sqrt(
                    dx * dx + dy * dy
                );

                if (distancia < DISTANCIA_MAXIMA) {

                    const opacidad =
                        (1 - distancia / DISTANCIA_MAXIMA)
                        * 0.35;

                    ctx.beginPath();

                    ctx.moveTo(
                        nodos[i].x,
                        nodos[i].y
                    );

                    ctx.lineTo(
                        nodos[j].x,
                        nodos[j].y
                    );

                    ctx.strokeStyle =
                        `rgba(167, 188, 168, ${opacidad})`;

                    ctx.lineWidth = 1.2;

                    ctx.stroke();

                }

            }

        }


        // Dibujar los nodos

        nodos.forEach(nodo => {

            ctx.beginPath();

            ctx.arc(
                nodo.x,
                nodo.y,
                nodo.radio,
                0,
                Math.PI * 2
            );

            ctx.fillStyle = "rgba(167, 188, 168, 0.65)";

            ctx.fill();

        });


        // Continuar la animación

        animationId = requestAnimationFrame(animar);

    }


    /* Animar únicamente cuando se vea la portada */

    function actualizarAnimacion() {

        const diapositiva = Reveal.getCurrentSlide();

        const esPortada = diapositiva &&
            diapositiva.classList.contains("portada");

        if (esPortada && animationId === null) {

            animar();

        } else if (!esPortada && animationId !== null) {

            cancelAnimationFrame(animationId);

            animationId = null;

        }

    }

    Reveal.on("slidechanged", actualizarAnimacion);

    actualizarAnimacion();

}


/* =========================================
   MAPA REAL DEL TERRITORIO
   ========================================= */

let mapaNodos = null;

let mapaNodosInicializado = false;
let mapaNodosCargando = false;

let capaAmbito = null;
let capaPoligonos = null;
let capaPuntos = null;
let capaEtiquetas = null;

let limitesMapa = null;


/* =========================================
   CARGAR ARCHIVOS GEOJSON
   ========================================= */

async function cargarGeoJSON(ruta) {

    const respuesta = await fetch(ruta);

    if (!respuesta.ok) {

        throw new Error(
            `No se puede cargar ${ruta}. ` +
            `Error HTTP: ${respuesta.status}`
        );

    }

    return await respuesta.json();

}


/* =========================================
   INFORMACIÓN DE CADA NODO
   ========================================= */

function obtenerDatosNodo(feature) {

    const props = feature.properties || {};

    const nombre =
        props.ID_NODO ??
        props.id_nodo ??
        props.nombre ??
        props.name ??
        "Nodo";

    const zona =
        props.ZONA_ESTUDIO ??
        props.zona_estudio ??
        props.zona ??
        "Zona no disponible";

    const area =
        props.AREA_KM2 ??
        props.area_km2 ??
        props.area ??
        null;

    return {

        nombre,
        zona,
        area

    };

}


/* Crear ventana informativa */

function crearPopupNodo(feature) {

    const datos = obtenerDatosNodo(feature);

    const popup = document.createElement("div");

    popup.className = "custom-node-popup";

    const titulo = document.createElement("strong");

    titulo.style.color = "#193D30";
    titulo.style.fontSize = "17px";
    titulo.textContent = datos.nombre;

    popup.appendChild(titulo);

    const zona = document.createElement("p");

    zona.textContent = `Zona: ${datos.zona}`;

    popup.appendChild(zona);

    if (
        datos.area !== null &&
        Number.isFinite(Number(datos.area))
    ) {

        const superficie = document.createElement("p");

        superficie.textContent =
            `Superficie: ${Number(datos.area).toLocaleString(
                "es-ES",
                { maximumFractionDigits: 2 }
            )} km²`;

        popup.appendChild(superficie);

    }

    return popup;

}


/* =========================================
   INICIALIZACIÓN DEL MAPA
   ========================================= */

async function inicializarMapaNodos() {

    if (
        mapaNodosInicializado ||
        mapaNodosCargando
    ) return;

    const contenedor = document.getElementById(
        "mapa-nodos"
    );

    if (!contenedor) return;

    mapaNodosCargando = true;

    const btnPoligonos = document.getElementById(
        "btn-poligonos"
    );

    const btnPuntos = document.getElementById(
        "btn-puntos"
    );

    if (btnPoligonos) btnPoligonos.disabled = true;
    if (btnPuntos) btnPuntos.disabled = true;


    try {

        if (typeof L === "undefined") {

            throw new Error(
                "Leaflet no se ha cargado correctamente."
            );

        }

        contenedor.textContent = "";


        /* -----------------------------------------
           CONFIGURACIÓN DEL MAPA
           ----------------------------------------- */

        mapaNodos = L.map("mapa-nodos", {

            zoomControl: true,

            scrollWheelZoom: false,

            dragging: true,

            doubleClickZoom: true,

            keyboard: false,

            zoomSnap: 0.25,

            minZoom: 5,

            maxZoom: 16

        });

        mapaNodos.setView([38.3, -4.8], 7);


        /* -----------------------------------------
           MAPA BASE GEOGRÁFICO
           ----------------------------------------- */

        L.tileLayer(
            "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
            {
                attribution:
                    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',

                maxZoom: 19,

                opacity: 0.8
            }

        ).addTo(mapaNodos);


        /* -----------------------------------------
           ORDEN DE LAS CAPAS
           ----------------------------------------- */

        mapaNodos.createPane("ambitoPane");
        mapaNodos.getPane("ambitoPane").style.zIndex = 350;

        mapaNodos.createPane("poligonosPane");
        mapaNodos.getPane("poligonosPane").style.zIndex = 410;

        mapaNodos.createPane("puntosPane");
        mapaNodos.getPane("puntosPane").style.zIndex = 450;


        /* -----------------------------------------
           CARGAR LOS TRES ARCHIVOS REALES
           ----------------------------------------- */

        const [

            datosAmbito,
            datosPoligonos,
            datosPuntos

        ] = await Promise.all([

            cargarGeoJSON(
                "datos/territorio_lince.geojson"
            ),

            cargarGeoJSON(
                "datos/nodos_lince.geojson"
            ),

            cargarGeoJSON(
                "datos/puntos_nodos_lince.geojson"
            )

        ]);


        /* -----------------------------------------
           CAPA 1. ÁMBITO REAL DEL ESTUDIO
           ----------------------------------------- */

        capaAmbito = L.geoJSON(datosAmbito, {

            pane: "ambitoPane",

            interactive: false,

            style: {

                color: "#7C9A80",

                weight: 2,

                opacity: 0.9,

                dashArray: "6 5",

                fillColor: "#A7BCA8",

                fillOpacity: 0.10,

                smoothFactor: 0

            }

        }).addTo(mapaNodos);


        /* -----------------------------------------
           CAPA 2. POLÍGONOS REALES DE LOS NODOS
           ----------------------------------------- */

        capaPoligonos = L.geoJSON(datosPoligonos, {

            pane: "poligonosPane",

            style: {

                color: "#193D30",

                weight: 1.8,

                opacity: 1,

                fillColor: "#527B60",

                fillOpacity: 0.48,

                smoothFactor: 0

            },

            onEachFeature: function (feature, layer) {

                layer.bindPopup(
                    crearPopupNodo(feature)
                );


                // Resaltar al pasar el ratón

                layer.on({

                    mouseover: function () {

                        layer.setStyle({

                            fillColor: "#729477",

                            fillOpacity: 0.75,

                            weight: 3

                        });

                    },

                    mouseout: function () {

                        capaPoligonos.resetStyle(layer);

                    }

                });

            }

        }).addTo(mapaNodos);


        /* -----------------------------------------
           CAPA 3. REPRESENTACIÓN PUNTUAL
           ----------------------------------------- */

        capaPuntos = L.geoJSON(datosPuntos, {

            pointToLayer: function (feature, latlng) {

                return L.circleMarker(latlng, {

                    pane: "puntosPane",

                    radius: 8,

                    fillColor: "#193D30",

                    color: "#FFFFFF",

                    weight: 2.5,

                    opacity: 1,

                    fillOpacity: 1

                });

            },

            onEachFeature: function (feature, layer) {

                layer.bindPopup(
                    crearPopupNodo(feature)
                );

            }

        });


        /* -----------------------------------------
           CAPA 4. ETIQUETAS DE LOS NODOS
           ----------------------------------------- */

        capaEtiquetas = L.layerGroup();

        capaPuntos.eachLayer(layer => {

            const datos = obtenerDatosNodo(
                layer.feature
            );

            const etiqueta = document.createElement("span");

            etiqueta.textContent = datos.nombre;

            const icono = L.divIcon({

                className: "etiqueta-nodo-mapa",

                html: etiqueta,

                iconSize: [46, 22],

                iconAnchor: [23, 30]

            });

            L.marker(layer.getLatLng(), {

                icon: icono,

                interactive: false,

                keyboard: false

            }).addTo(capaEtiquetas);

        });

        capaEtiquetas.addTo(mapaNodos);


        /* -----------------------------------------
           ESCALA GEOGRÁFICA
           ----------------------------------------- */

        L.control.scale({

            position: "bottomleft",

            metric: true,

            imperial: false

        }).addTo(mapaNodos);


        /* -----------------------------------------
           AJUSTAR EL MAPA AL TERRITORIO REAL
           ----------------------------------------- */

        limitesMapa = L.latLngBounds([]);

        [

            capaAmbito,
            capaPoligonos,
            capaPuntos

        ].forEach(capa => {

            const limites = capa.getBounds();

            if (limites.isValid()) {

                limitesMapa.extend(limites);

            }

        });

        if (!limitesMapa.isValid()) {

            throw new Error(
                "Los archivos GeoJSON no contienen geometrías válidas."
            );

        }

        mapaNodos.invalidateSize();

        mapaNodos.fitBounds(limitesMapa, {

            padding: [25, 25],

            animate: false

        });


        /* -----------------------------------------
           CONFIGURAR LOS BOTONES
           ----------------------------------------- */

        configurarBotonesMapa();

        mapaNodosInicializado = true;

        if (btnPoligonos) btnPoligonos.disabled = false;
        if (btnPuntos) btnPuntos.disabled = false;


        /* Comprobaciones en la consola */

        console.log("Mapa geográfico cargado correctamente.");

        console.log(
            "Polígonos territoriales:",
            datosPoligonos.features.length
        );

        console.log(
            "Nodos puntuales:",
            datosPuntos.features.length
        );

        console.log(
            "Elementos del ámbito:",
            datosAmbito.features.length
        );


        /* Ajuste final después de la transición */

        setTimeout(() => {

            if (mapaNodos) {

                mapaNodos.invalidateSize();

                mapaNodos.fitBounds(limitesMapa, {

                    padding: [25, 25],

                    animate: false

                });

            }

        }, 600);


    } catch (error) {

        console.error(
            "Error al cargar el mapa:",
            error
        );

        if (mapaNodos) {

            mapaNodos.remove();

            mapaNodos = null;

        }

        mapaNodosInicializado = false;

        contenedor.textContent = "";

        const mensaje = document.createElement("div");

        mensaje.style.padding = "35px";
        mensaje.style.fontSize = "18px";
        mensaje.style.color = "#193D30";

        const titulo = document.createElement("strong");

        titulo.textContent = "No se ha podido cargar el mapa.";

        mensaje.appendChild(titulo);

        const detalle = document.createElement("p");

        detalle.textContent = error.message;

        mensaje.appendChild(detalle);

        const ayuda = document.createElement("p");

        ayuda.textContent =
            "Comprueba los archivos GeoJSON y la conexión a internet.";

        mensaje.appendChild(ayuda);

        contenedor.appendChild(mensaje);

    } finally {

        mapaNodosCargando = false;

    }

}


/* =========================================
   VISTA 1. GEOMETRÍAS REALES
   ========================================= */

function mostrarVistaPoligonos() {

    if (!mapaNodos || !capaPoligonos) return;

    mapaNodos.closePopup();


    // Mantener el ámbito territorial

    if (
        capaAmbito &&
        !mapaNodos.hasLayer(capaAmbito)
    ) {

        mapaNodos.addLayer(capaAmbito);

    }


    // Mostrar los polígonos reales

    if (!mapaNodos.hasLayer(capaPoligonos)) {

        mapaNodos.addLayer(capaPoligonos);

    }


    // Ocultar los puntos

    if (
        capaPuntos &&
        mapaNodos.hasLayer(capaPuntos)
    ) {

        mapaNodos.removeLayer(capaPuntos);

    }


    // Mantener las etiquetas

    if (
        capaEtiquetas &&
        !mapaNodos.hasLayer(capaEtiquetas)
    ) {

        mapaNodos.addLayer(capaEtiquetas);

    }

    activarBoton("btn-poligonos");

}


/* =========================================
   VISTA 2. NODOS DEL GRAFO
   ========================================= */

function mostrarVistaPuntos() {

    if (!mapaNodos || !capaPuntos) return;

    mapaNodos.closePopup();


    // Mantener el ámbito territorial

    if (
        capaAmbito &&
        !mapaNodos.hasLayer(capaAmbito)
    ) {

        mapaNodos.addLayer(capaAmbito);

    }


    // Ocultar los polígonos reales

    if (
        capaPoligonos &&
        mapaNodos.hasLayer(capaPoligonos)
    ) {

        mapaNodos.removeLayer(capaPoligonos);

    }


    // Mostrar los puntos representativos

    if (!mapaNodos.hasLayer(capaPuntos)) {

        mapaNodos.addLayer(capaPuntos);

    }


    // Mantener las etiquetas

    if (
        capaEtiquetas &&
        !mapaNodos.hasLayer(capaEtiquetas)
    ) {

        mapaNodos.addLayer(capaEtiquetas);

    }

    activarBoton("btn-puntos");

}


/* =========================================
   ESTADO VISUAL DE LOS BOTONES
   ========================================= */

function activarBoton(idActivo) {

    const botones = document.querySelectorAll(
        ".boton-vista"
    );

    botones.forEach(btn => {

        const activo = btn.id === idActivo;

        btn.classList.toggle("activo", activo);

        btn.setAttribute(
            "aria-pressed",
            String(activo)
        );

    });

}


/* =========================================
   CONECTAR LOS BOTONES CON EL MAPA
   ========================================= */

function configurarBotonesMapa() {

    const btnPoligonos = document.getElementById(
        "btn-poligonos"
    );

    const btnPuntos = document.getElementById(
        "btn-puntos"
    );

    if (btnPoligonos) {

        btnPoligonos.onclick = mostrarVistaPoligonos;

    }

    if (btnPuntos) {

        btnPuntos.onclick = mostrarVistaPuntos;

    }


    // Vista inicial: polígonos reales

    mostrarVistaPoligonos();

}


/* =========================================
   DETECTAR LA DIAPOSITIVA DEL MAPA
   ========================================= */

function comprobarDiapositivaMapa() {

    const diapositiva = Reveal.getCurrentSlide();

    if (!diapositiva) return;

    if (diapositiva.querySelector("#mapa-nodos")) {

        if (!mapaNodosInicializado) {

            inicializarMapaNodos();

        } else {

            setTimeout(() => {

                if (mapaNodos) {

                    mapaNodos.invalidateSize();

                }

            }, 600);

        }

    }

}


/* =========================================
   AJUSTAR EL MAPA EN PANTALLA COMPLETA
   ========================================= */

window.addEventListener("resize", () => {

    if (mapaNodos) {

        mapaNodos.invalidateSize();

    }

});

document.addEventListener("fullscreenchange", () => {

    setTimeout(() => {

        if (mapaNodos) {

            mapaNodos.invalidateSize();

        }

    }, 300);

});


/* =========================================
   FÓRMULAS MATEMÁTICAS
   ========================================= */

function dibujarFormulas() {

    document.querySelectorAll("[data-tex]").forEach(el => {

        // Sin conexión se muestra la fórmula en texto

        if (typeof katex === "undefined") {

            el.textContent = el.dataset.tex;

            return;

        }

        katex.render(el.dataset.tex, el, {

            displayMode: true,

            throwOnError: false

        });

    });

}


/* =========================================
   FUNCIONES DE DIBUJO
   ========================================= */

const COLOR = {

    corredor: "#527B60",
    oscuro: "#193D30",
    suave: "#C3CFC2",
    lavanda: "#8A72B8",
    autovia: "#B4571B",
    fallo: "#B84F46",
    crema: "#F5F2E9"

};


/* Posiciones de los hábitats en el grafo */

const POSICION = {

    ...DATOS.nodos,

    N05: [330, 615],
    N06: [520, 600],
    N08: [440, 735]

};

function camino(puntos) {

    return "M" + puntos.map(p => p.join(" ")).join(" L");

}

function trazo(d, color, grosor, extra = "") {

    return `<path d="${d}" fill="none" stroke="${color}" ` +
        `stroke-width="${grosor}" stroke-linecap="round" ` +
        `stroke-linejoin="round" ${extra}/>`;

}


/* Recorridos reales de un conjunto de corredores */

function recorridos(ids, color, grosor, extra = "") {

    return ids.map(id => trazo(

        camino(DATOS.corredores[id].trazado),
        color,
        grosor,
        extra

    )).join("");

}


/* Aristas rectas entre hábitats */

function aristas(ids, color, grosor, extra = "") {

    return ids.map(id => trazo(

        camino(DATOS.corredores[id].nodos.map(
            n => POSICION[n]
        )),
        color,
        grosor,
        extra

    )).join("");

}


/* Círculos con el nombre de cada hábitat */

function nodosGrafo(posiciones, relleno, texto, radio = 33) {

    return Object.entries(posiciones).map(([id, [x, y]]) =>

        `<circle cx="${x}" cy="${y}" r="${radio}" ` +
        `fill="${relleno}" stroke="${COLOR.crema}" stroke-width="4"/>` +
        `<text x="${x}" y="${y + 8}" fill="${texto}" ` +
        `class="texto-nodo">${id}</text>`

    ).join("");

}


/* Etiquetas de los hábitats sobre el mapa */

function etiquetasMapa() {

    return Object.entries(DATOS.nodos).map(([id, [x, y]]) =>

        `<text x="${x}" y="${y}" class="texto-mapa">${id}</text>`

    ).join("");

}


/* Línea de la leyenda, en la esquina del mapa */

function leyendaMapa(y, color, texto) {

    return trazo(`M0 ${y} L42 ${y}`, color, 7) +
        `<text x="56" y="${y + 8}" class="texto-leyenda">${texto}</text>`;

}


/* Punto que recorre un camino */

function puntoMovil(
    puntos, segundos, inicio, radio, color,
    borde = COLOR.crema
) {

    return `<circle r="${radio}" fill="${color}" ` +
        `stroke="${borde}" stroke-width="3">` +
        `<animateMotion path="${camino(puntos)}" ` +
        `dur="${segundos}s" begin="-${inicio}s" ` +
        `repeatCount="indefinite"/></circle>`;

}

function longitud(puntos) {

    let total = 0;

    for (let i = 1; i < puntos.length; i++) {

        total += Math.hypot(
            puntos[i][0] - puntos[i - 1][0],
            puntos[i][1] - puntos[i - 1][1]
        );

    }

    return total;

}

function pintar(id, contenido) {

    const svg = document.getElementById(id);

    if (svg) svg.innerHTML = contenido;

}


/* =========================================
   04. CORREDORES Y CARRETERAS
   ========================================= */

function dibujarCorredores() {

    // Se dibujan solos, del más corto al más largo

    const ids = Object.keys(DATOS.corredores).sort(
        (a, b) => DATOS.corredores[a].km - DATOS.corredores[b].km
    );

    pintar("svg-corredores", ids.map((id, i) => trazo(

        camino(DATOS.corredores[id].trazado),
        COLOR.lavanda,
        5,
        `pathLength="1" class="trazo-animado" ` +
        `style="animation-delay:${(i * 0.14).toFixed(2)}s"`

    )).join(""));


    // Puntos que circulan por las autovías

    let trafico = "";

    DATOS.rutas.forEach(ruta => {

        const idaVuelta = ruta.concat(
            ruta.slice(0, -1).reverse()
        );

        const segundos = Math.max(
            14, Math.round(longitud(ruta) / 22)
        );

        [0.1, 0.45, 0.8].forEach(parte => {

            trafico += puntoMovil(
                idaVuelta,
                segundos,
                (segundos * parte).toFixed(1),
                4,
                "#FFFFFF",
                "none"
            );

        });

    });

    // Nombre de cada autovía, para no confundirlas con corredores

    const nombres = [
        ["A-4", 515, 440],
        ["A-43", 425, 290],
        ["A-41", 335, 375],
        ["A-44", 407, 742],
        ["A-32", 590, 655]
    ].map(([nombre, x, y]) =>

        `<rect x="${x - 27}" y="${y - 14}" width="54" height="28" ` +
        `rx="5" fill="${COLOR.autovia}"/>` +
        `<text x="${x}" y="${y + 7}" fill="#FFFFFF" ` +
        `class="texto-via">${nombre}</text>`

    ).join("");

    pintar("svg-trafico", trafico + nombres +
        leyendaMapa(62, COLOR.autovia, "Autovía"));


    // Nombres de los hábitats

    pintar("svg-habitats", etiquetasMapa() +
        leyendaMapa(24, COLOR.lavanda, "Corredor"));


    // Cruces con autovía

    pintar("svg-autovias", DATOS.autovias.map(([x, y]) =>

        `<circle cx="${x}" cy="${y}" r="16" fill="none" ` +
        `stroke="${COLOR.autovia}" stroke-width="4">` +
        `<animate attributeName="r" values="14;36;14" ` +
        `dur="2.4s" repeatCount="indefinite"/></circle>` +
        `<circle cx="${x}" cy="${y}" r="12" ` +
        `fill="${COLOR.autovia}" stroke="${COLOR.crema}" ` +
        `stroke-width="3"/>`

    ).join(""));

}


/* =========================================
   05 y 06. GRAFO Y GRADO MÍNIMO
   ========================================= */

function dibujarGrafos() {

    const todos = Object.keys(DATOS.corredores);

    pintar("svg-trazados", recorridos(todos, "#A7BCA8", 5));

    pintar("svg-aristas", aristas(todos, "#A7BCA8", 4));

    pintar("svg-nodos", nodosGrafo(
        POSICION, "#B3A1D4", COLOR.oscuro
    ));


    // Red óptima con L = 3 y conexiones de N08

    const red = DATOS.redes.L3_MIN.corredores;

    const deN08 = red.filter(
        id => DATOS.corredores[id].nodos.includes("N08")
    );

    pintar("svg-candidatos",
        aristas(todos, COLOR.suave, 4) +
        nodosGrafo(POSICION, COLOR.oscuro, COLOR.crema)
    );

    pintar("svg-elegidos",
        aristas(red, COLOR.corredor, 9) +
        aristas(deN08, COLOR.autovia, 11) +
        nodosGrafo(POSICION, COLOR.oscuro, COLOR.crema)
    );


    // Reserva: conexiones posibles de N08

    const posibles = todos.filter(
        id => DATOS.corredores[id].nodos.includes("N08")
    );

    const cerradas = ["CE19", "CE25", "CE26"];

    pintar("svg-estrella",
        aristas(posibles, COLOR.corredor, 9) +
        nodosGrafo(POSICION, COLOR.oscuro, COLOR.crema)
    );

    pintar("svg-estrella-corte",
        aristas(cerradas, COLOR.crema, 13) +
        aristas(cerradas, COLOR.fallo, 6, 'stroke-dasharray="4 18"') +
        nodosGrafo(POSICION, COLOR.oscuro, COLOR.crema)
    );

}


/* =========================================
   07. CONECTIVIDAD MEDIANTE FLUJO
   ========================================= */

function dibujarConectividad() {

    const P = {

        N01: [400, 70],
        N02: [120, 210],
        N03: [400, 270],
        N04: [680, 210],
        N05: [120, 560],
        N06: [400, 500],
        N07: [680, 560],
        N08: [400, 710]

    };

    const linea = ([a, b], color, grosor) => trazo(
        camino([P[a], P[b]]), color, grosor
    );

    const parejas = grupo => grupo.flatMap(
        (a, i) => grupo.slice(i + 1).map(b => [a, b])
    );


    // Dos grupos de cuatro: grado 3, pero sin unión

    const norte = parejas(["N01", "N02", "N03", "N04"]);
    const sur = parejas(["N05", "N06", "N07", "N08"]);

    pintar("svg-separados",
        [...norte, ...sur].map(
            p => linea(p, COLOR.corredor, 8)
        ).join("") +
        nodosGrafo(P, COLOR.oscuro, COLOR.crema, 38)
    );

    pintar("svg-corte",
        trazo("M40 385 H760", COLOR.fallo, 7,
            'stroke-dasharray="20 18"')
    );


    // Red conectada con una unidad para cada hábitat

    const rutas = {

        N02: ["N01", "N02"],
        N03: ["N01", "N03"],
        N04: ["N01", "N04"],
        N05: ["N01", "N02", "N05"],
        N06: ["N01", "N03", "N06"],
        N07: ["N01", "N04", "N07"],
        N08: ["N01", "N03", "N06", "N08"]

    };

    const red = [
        ["N01", "N02"], ["N01", "N03"], ["N01", "N04"],
        ["N02", "N03"], ["N03", "N04"],
        ["N02", "N05"], ["N03", "N06"], ["N04", "N07"],
        ["N05", "N06"], ["N06", "N07"],
        ["N05", "N08"], ["N06", "N08"], ["N07", "N08"]
    ];

    const unidades = Object.values(rutas).map((ruta, i) => {

        const puntos = ruta.map(n => P[n]);

        const segundos = (longitud(puntos) / 130).toFixed(1);

        return puntoMovil(
            puntos,
            segundos,
            (segundos * i / 7).toFixed(1),
            15,
            COLOR.autovia
        );

    }).join("");

    pintar("svg-flujo",
        red.map(p => linea(p, COLOR.corredor, 8)).join("") +
        unidades +
        nodosGrafo(P, COLOR.oscuro, COLOR.crema, 38)
    );

}


/* =========================================
   08. EJEMPLO DE COSTES COMPARTIDOS
   ========================================= */

function dibujarCompartido() {

    const A = COLOR.lavanda;
    const B = COLOR.autovia;

    const punto = (x, y, nombre) =>

        `<circle cx="${x}" cy="${y}" r="27" ` +
        `fill="${COLOR.oscuro}"/>` +
        `<text x="${x}" y="${y + 8}" fill="${COLOR.crema}" ` +
        `class="texto-nodo">${nombre}</text>`;

    const cifra = (x, y, valor, color) =>

        `<text x="${x}" y="${y}" fill="${color}" ` +
        `class="texto-cifra">${valor}</text>`;

    pintar("svg-compartido",

        trazo("M90 50 C220 50 260 117 400 117 H850", A, 12) +
        trazo("M90 200 C220 200 260 133 400 133 H850", B, 12) +

        punto(90, 50, "1") +
        punto(90, 200, "2") +
        punto(877, 125, "3") +

        cifra(255, 50, "10", A) +
        cifra(255, 222, "15", B) +
        cifra(625, 92, "30", COLOR.oscuro) +

        `<text x="625" y="182" class="texto-apoyo">` +
        `tramo común</text>`

    );

}


/* =========================================
   10 y 12. REDES ÓPTIMAS Y FRAGILIDAD
   ========================================= */

function dibujarRedes() {

    const { L3_MIN, L4_MIN, L4_INDEPENDIENTE } = DATOS.redes;

    pintar("svg-red-l3",
        recorridos(L3_MIN.corredores, COLOR.lavanda, 7) +
        etiquetasMapa()
    );

    pintar("svg-red-l4",
        recorridos(L4_MIN.corredores, COLOR.lavanda, 7) +
        etiquetasMapa()
    );

    [
        ["ind", L4_INDEPENDIENTE],
        ["com", L4_MIN]

    ].forEach(([nombre, red]) => {

        const { perdidos, punto } = red.peorFallo;

        pintar(`svg-fragil-${nombre}`,
            recorridos(red.corredores, COLOR.lavanda, 7) +
            etiquetasMapa()
        );

        pintar(`svg-fallo-${nombre}`,
            recorridos(perdidos, COLOR.fallo, 8) +
            `<circle cx="${punto[0]}" cy="${punto[1]}" r="24" ` +
            `fill="none" stroke="${COLOR.oscuro}" stroke-width="6">` +
            `<animate attributeName="r" values="18;34;18" ` +
            `dur="2s" repeatCount="indefinite"/></circle>`
        );

    });

}


/* =========================================
   11. SELECTOR DE ESCENARIOS
   ========================================= */

let gradoElegido = 4;

function actualizarEscenario() {

    const control = document.getElementById("presupuesto");

    const presupuesto = Number(control.value);

    const escenario = DATOS.escenarios.find(e =>
        e.L === gradoElegido &&
        e.presupuesto === presupuesto
    );

    document.getElementById("valor-presupuesto").textContent =
        presupuesto;

    const cifra = document.getElementById("valor-beneficio");
    const texto = document.getElementById("texto-beneficio");

    cifra.classList.toggle("sin-solucion", !escenario);

    if (escenario) {

        cifra.textContent =
            `${Math.round(escenario.beneficio)} %`;

        texto.textContent =
            `del beneficio · ${escenario.corredores.length} corredores`;

    } else {

        const minimo = gradoElegido === 3
            ? DATOS.redes.L3_MIN.coste
            : DATOS.redes.L4_MIN.coste;

        cifra.textContent = "Sin solución";

        texto.textContent =
            `Con L = ${gradoElegido} hacen falta ` +
            `al menos ${Math.ceil(minimo)}`;

    }

    pintar("svg-escenario",
        (escenario
            ? recorridos(escenario.corredores, COLOR.lavanda, 7)
            : "") +
        etiquetasMapa()
    );

    dibujarCurva(presupuesto, escenario);

}


/* Curva de beneficio según el presupuesto */

function dibujarCurva(presupuesto, escenario) {

    const x = v => 15 + (v - 350) / 600 * 430;
    const y = v => 140 - (v - 40) / 60 * 120;

    let dibujo = trazo("M15 140 H445", "#A7BCA8", 2);

    [3, 4].forEach(L => {

        const puntos = DATOS.escenarios
            .filter(e => e.L === L && e.presupuesto <= 950)
            .map(e => [x(e.presupuesto), y(e.beneficio)]);

        const activo = L === gradoElegido;

        dibujo += trazo(
            camino(puntos),
            activo ? COLOR.lavanda : COLOR.suave,
            activo ? 5 : 3
        );

    });

    if (escenario) {

        dibujo +=
            `<circle cx="${x(presupuesto)}" ` +
            `cy="${y(escenario.beneficio)}" r="10" ` +
            `fill="${COLOR.oscuro}" stroke="${COLOR.crema}" ` +
            `stroke-width="3"/>`;

    }

    dibujo +=
        `<text x="15" y="164" class="texto-eje">350</text>` +
        `<text x="445" y="164" class="texto-eje" ` +
        `style="text-anchor:end">950</text>` +
        `<text x="230" y="164" class="texto-eje" ` +
        `style="text-anchor:middle">presupuesto</text>`;

    pintar("svg-curva", dibujo);

}

function iniciarSelector() {

    const control = document.getElementById("presupuesto");

    if (!control) return;

    control.addEventListener("input", actualizarEscenario);


    // Devolver las flechas del teclado a la presentación

    control.addEventListener("change", () => control.blur());

    const botones = document.querySelectorAll(".boton-grado");

    botones.forEach(boton => {

        boton.addEventListener("click", () => {

            gradoElegido = Number(boton.dataset.grado);

            botones.forEach(b => b.classList.toggle(
                "activo", b === boton
            ));

            boton.blur();

            actualizarEscenario();

        });

    });

    actualizarEscenario();

}


/* =========================================
   PREPARAR TODAS LAS DIAPOSITIVAS
   ========================================= */

dibujarFormulas();
dibujarCorredores();
dibujarGrafos();
dibujarConectividad();
dibujarCompartido();
dibujarRedes();
iniciarSelector();

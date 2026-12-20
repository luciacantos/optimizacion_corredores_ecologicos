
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

        `<text x="${x}" y="${y}"
            class="texto-mapa"
            data-nodo="${id}">${id}</text>`

    ).join("");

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

    const datos = DATOS5_BASE;

    const ids = Object.keys(datos.corredores).sort(
        (a, b) =>
            datos.corredores[a].km -
            datos.corredores[b].km
    );

    // CORREDORES CANDIDATOS

    pintar(
        "svg-corredores",

        ids.map((id, i) =>

            datos.corredores[id].trazados.map(ruta =>

                trazo(
                    camino(ruta),
                    "#64449A",
                    4.5,
                    `pathLength="1"
                     class="trazo-animado"
                     style="animation-delay:${(i * 0.12).toFixed(2)}s"`
                )

            ).join("")

        ).join("")
    );

    // Sin puntos en movimiento

    pintar("svg-movimiento", "");

    // ETIQUETAS DE LOS HÁBITATS

    pintar(
        "svg-habitats",

        Object.entries(datos.nodos).map(
            ([id, [x, y]]) =>

                `<text x="${x}"
                       y="${y}"
                       class="texto-mapa">${id}</text>`

        ).join("")
    );

    // CRUCES CON AUTOVÍAS

    // CRUCES CON AUTOVÍAS

pintar(

    "svg-autovias",

    datos.autovias.map(([x, y], i) =>

        `<circle cx="${x}"
                 cy="${y}"
                 r="13"
                 fill="none"
                 stroke="#AC4048"
                 stroke-width="2.5">

            <animate attributeName="r"
                     values="13;23"
                     dur="1.8s"
                     begin="${i * 0.25}s"
                     repeatCount="indefinite"/>

            <animate attributeName="opacity"
                     values="0.9;0"
                     dur="1.8s"
                     begin="${i * 0.25}s"
                     repeatCount="indefinite"/>

         </circle>

         <circle cx="${x}"
                 cy="${y}"
                 r="9"
                 fill="#AC4048"
                 stroke="white"
                 stroke-width="2.5"/>`

    ).join("")

);


// NOMBRES DE LAS AUTOVÍAS

pintar(

    "svg-trafico",

    datos.autovias.map(([x, y], i) => {

        const nombre =
            datos.autovias_nombres?.[i] || "";

        const desplazamiento =
            i % 2 === 0 ? 33 : -33;

        return nombre
            ? `<text x="${x + desplazamiento}"
                     y="${y - 17}"
                     class="texto-via">
                    ${nombre}
               </text>`
            : "";

    }).join("")

);
    // CONTADORES ACTUALIZADOS

    document.getElementById("diapo5-num-conv").textContent =
        datos.num_convencionales;

    document.getElementById("diapo5-num-auto").textContent =
        datos.num_autovias;

    console.log("Corredores dibujados:", ids.length);

}


   
/* =========================================
   05 y 06. GRAFO Y GRADO MÍNIMO
   ========================================= */

function dibujarGrafos() {

    const todos = Object.keys(DATOS.corredores);

    pintar("svg-aristas", aristas(
        todos, "#A7BCA8", 4,
        `pathLength="1" class="trazo-animado"`
    ));

    pintar("svg-nodos", nodosGrafo(
        POSICION, "#B3A1D4", COLOR.oscuro
    ));


    // Red óptima con L = 3 y conexiones de N08

    const red = DATOS.redes.L3_MIN.corredores;

    pintar("svg-candidatos",
        aristas(todos, COLOR.suave, 4) +
        nodosGrafo(POSICION, COLOR.oscuro, COLOR.crema)
    );

    pintar("svg-elegidos",
        aristas(red, COLOR.corredor, 9) +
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
   12. SELECTOR DE ESCENARIOS
   ========================================= */

let gradoElegido = 4;


/* FORMATEAR NÚMEROS */

function formatoPB(valor, decimales = 1) {

    return Number(valor).toLocaleString("es-ES", {
        minimumFractionDigits: decimales,
        maximumFractionDigits: decimales
    });

}


/* ACTUALIZAR LOS INDICADORES Y EL MAPA */

function actualizarEscenario() {

    const control = document.getElementById("presupuesto");

    if (!control) return;

    const presupuesto = Number(control.value);

    const escenario = DATOS.escenarios.find(e =>
        e.L === gradoElegido &&
        e.presupuesto === presupuesto
    );

    const minimo = gradoElegido === 3
        ? DATOS.redes.L3_MIN.coste
        : DATOS.redes.L4_MIN.coste;

    /* ELEMENTOS DEL HTML */

    const cifra = document.getElementById("valor-beneficio");
    const texto = document.getElementById("texto-beneficio");

    const minimoElemento = document.getElementById("pb-minimo");
    const corredoresElemento = document.getElementById("pb-corredores");
    const longitudElemento = document.getElementById("pb-longitud");

    const costeElemento = document.getElementById("pb-coste");
    const restanteElemento = document.getElementById("pb-restante");

    const mensaje = document.getElementById("pb-mensaje");

    /* PRESUPUESTO SELECCIONADO */

    document.getElementById("valor-presupuesto").textContent =
        formatoPB(presupuesto, 0);

    minimoElemento.textContent =
        formatoPB(Math.round(minimo), 0);

    cifra.classList.toggle("sin-solucion", !escenario);

    mensaje.classList.toggle(
        "pb-aviso",
        !escenario && presupuesto < minimo
    );

    /* ESCENARIO FACTIBLE */

    if (escenario) {

        cifra.textContent =
            `${formatoPB(escenario.beneficio)} %`;

        texto.textContent =
            "Respecto al beneficio máximo";

        corredoresElemento.textContent =
            escenario.corredores.length;

        longitudElemento.textContent =
            `${formatoPB(escenario.km, 0)} km de longitud física`;

        costeElemento.textContent =
            formatoPB(escenario.coste);

        const restante = Math.max(
            0,
            presupuesto - escenario.coste
        );

        restanteElemento.textContent =
            `${formatoPB(restante)} unidades disponibles`;

        /* MENSAJE SEGÚN EL RESULTADO */

        if (escenario.beneficio >= 100) {

            mensaje.textContent =
                "Se alcanza el beneficio máximo: " +
                "aumentar el presupuesto no mejora el objetivo.";

        } else {

            mensaje.textContent =
                "Con un presupuesto de " +
                formatoPB(presupuesto, 0) +
                " se alcanza el " +
                formatoPB(escenario.beneficio) +
                " % del beneficio máximo.";

        }

    } else {

        /* ESCENARIO NO FACTIBLE O NO EVALUADO */

        const infactible = presupuesto < minimo;

        cifra.textContent = infactible
            ? "Sin solución"
            : "No evaluado";

        texto.textContent = infactible
            ? "Presupuesto insuficiente"
            : "Escenario no disponible";

        corredoresElemento.textContent = "—";

        longitudElemento.textContent =
            infactible
                ? "No existe red factible"
                : "Sin datos";

        costeElemento.textContent = "—";

        restanteElemento.textContent =
            "Sin solución calculada";

        mensaje.textContent = infactible
            ? `Con L = ${gradoElegido} se necesita ` +
              `un presupuesto mínimo de aproximadamente ` +
              `${formatoPB(minimo, 1)} unidades.`
            : "No se dispone de una solución calculada " +
              "para este presupuesto.";

    }

    /* ACTUALIZAR MAPA */

    pintar(
        "svg-escenario",
        (
            escenario
                ? recorridos(
                    escenario.corredores,
                    COLOR.lavanda,
                    7
                )
                : ""
        ) + etiquetasMapa()
    );

    /* ACTUALIZAR GRÁFICA */

    dibujarCurva(presupuesto, escenario);

}


/* =========================================
   CURVA PRESUPUESTO - BENEFICIO
   ========================================= */

function dibujarCurva(presupuesto, escenario) {

    const ancho = 650;
    const alto = 350;

    const margen = {
        izquierda: 68,
        derecha: 25,
        arriba: 23,
        abajo: 60
    };

    const xInicio = margen.izquierda;
    const xFin = ancho - margen.derecha;

    const yInicio = margen.arriba;
    const yFin = alto - margen.abajo;

    const presupuestoMin = 350;
    const presupuestoMax = 950;

    /* ESCALA HORIZONTAL */

    const x = valor =>
        xInicio +
        (valor - presupuestoMin) /
        (presupuestoMax - presupuestoMin) *
        (xFin - xInicio);

    /* ESCALA VERTICAL: 0 A 100 % */

    const y = valor =>
        yFin -
        valor / 100 *
        (yFin - yInicio);

    let dibujo = "";

    /* PRESUPUESTO MÍNIMO FACTIBLE */

    const minimo = gradoElegido === 3
        ? DATOS.redes.L3_MIN.coste
        : DATOS.redes.L4_MIN.coste;

    const xMinimo = Math.max(
        xInicio,
        Math.min(xFin, x(minimo))
    );

    /* ZONA NO FACTIBLE */

    if (xMinimo > xInicio) {

        dibujo += `
            <rect
                x="${xInicio}"
                y="${yInicio}"
                width="${xMinimo - xInicio}"
                height="${yFin - yInicio}"
                fill="#F3E9E4"
                opacity="0.85"
            />
        `;

    }

    /* LÍNEAS HORIZONTALES Y EJE Y */

    [0, 25, 50, 75, 100].forEach(valor => {

        dibujo += `
            <line
                x1="${xInicio}"
                y1="${y(valor)}"
                x2="${xFin}"
                y2="${y(valor)}"
                stroke="#DCE4D9"
                stroke-width="1"
                stroke-dasharray="4 4"
            />

            <text
                x="${xInicio - 12}"
                y="${y(valor) + 4}"
                font-size="12"
                font-family="Arial"
                text-anchor="end"
                fill="#64736B"
            >
                ${valor} %
            </text>
        `;

    });

    /* LÍNEAS VERTICALES Y EJE X */

    [350, 450, 550, 650, 750, 850, 950]
        .forEach(valor => {

        dibujo += `
            <line
                x1="${x(valor)}"
                y1="${yInicio}"
                x2="${x(valor)}"
                y2="${yFin}"
                stroke="#E8ECE5"
                stroke-width="1"
            />

            <text
                x="${x(valor)}"
                y="${yFin + 20}"
                font-family="Arial"
                font-size="12"
                text-anchor="middle"
                fill="#64736B"
            >
                ${valor}
            </text>
        `;

    });

    /* EJES PRINCIPALES */

    dibujo += `
        <path
            d="M${xInicio} ${yInicio}
               V${yFin}
               H${xFin}"
            fill="none"
            stroke="#64736B"
            stroke-width="1.5"
        />
    `;

    /* LÍNEA DEL BENEFICIO MÁXIMO */

    dibujo += `
        <line
            x1="${xInicio}"
            y1="${y(100)}"
            x2="${xFin}"
            y2="${y(100)}"
            stroke="#527B60"
            stroke-width="1.5"
            stroke-dasharray="6 5"
        />
    `;

    /* UMBRAL DE FACTIBILIDAD */

    dibujo += `
        <line
            x1="${xMinimo}"
            y1="${yInicio}"
            x2="${xMinimo}"
            y2="${yFin}"
            stroke="#AD602B"
            stroke-width="1.8"
            stroke-dasharray="6 5"
        />

        <text
            x="${xMinimo + 7}"
            y="${yFin - 12}"
            font-family="Arial"
            font-size="11"
            fill="#914D40"
        >
            Mín. ${Math.round(minimo)}
        </text>
    `;

    /* ETIQUETA DE ZONA NO FACTIBLE */

    if (xMinimo - xInicio > 110) {

        const centro = (xInicio + xMinimo) / 2;

        dibujo += `
            <text
                x="${centro}"
                y="${y(18)}"
                text-anchor="middle"
                font-family="Arial"
                font-size="13"
                font-weight="bold"
                fill="#914D40"
            >
                No factible
            </text>

            <text
                x="${centro}"
                y="${y(18) + 17}"
                text-anchor="middle"
                font-family="Arial"
                font-size="12"
                fill="#914D40"
            >
                para L = ${gradoElegido}
            </text>
        `;

    }

    /* DIBUJAR LAS DOS CURVAS */

    const orden = gradoElegido === 3
        ? [4, 3]
        : [3, 4];

    orden.forEach(L => {

        const datos = DATOS.escenarios
            .filter(e =>
                e.L === L &&
                e.presupuesto >= presupuestoMin &&
                e.presupuesto <= presupuestoMax
            )
            .sort((a, b) =>
                a.presupuesto - b.presupuesto
            );

        if (!datos.length) return;

        const activo = L === gradoElegido;

        const color = L === 3
            ? "#527B60"
            : "#8A72B8";

        const opacidad = activo ? 1 : 0.40;

        const puntos = datos.map(e =>
            [x(e.presupuesto), y(e.beneficio)]
        );

        const ruta = puntos.map((p, i) =>
            `${i === 0 ? "M" : "L"}${p[0]} ${p[1]}`
        ).join(" ");

        /* CURVA */

        dibujo += `
            <path
                d="${ruta}"
                fill="none"
                stroke="${color}"
                stroke-width="${activo ? 3.8 : 2}"
                stroke-opacity="${opacidad}"
                stroke-linejoin="round"
                stroke-linecap="round"
                stroke-dasharray="${activo ? "none" : "5 4"}"
            />
        `;

        /* RESULTADOS EVALUADOS */

        puntos.forEach(p => {

            dibujo += `
                <circle
                    cx="${p[0]}"
                    cy="${p[1]}"
                    r="${activo ? 3.5 : 2.5}"
                    fill="${color}"
                    opacity="${opacidad}"
                />
            `;

        });

    });

    /* PRESUPUESTO ACTUAL */

    dibujo += `
        <line
            x1="${x(presupuesto)}"
            y1="${yInicio}"
            x2="${x(presupuesto)}"
            y2="${yFin}"
            stroke="#233C30"
            stroke-width="1.4"
            stroke-dasharray="3 5"
            opacity="0.65"
        />
    `;

    /* PUNTO SELECCIONADO */

    if (escenario) {

        const px = x(presupuesto);
        const py = y(escenario.beneficio);

        const etiqueta =
            `${formatoPB(escenario.beneficio)} %`;

        const etiquetaX =
            Math.min(
                xFin - 34,
                Math.max(xInicio + 34, px)
            );

        const etiquetaY = py < yInicio + 30
            ? py + 30
            : py - 17;

        dibujo += `
            <circle
                cx="${px}"
                cy="${py}"
                r="7"
                fill="#233C30"
                stroke="#FFFFFF"
                stroke-width="2.5"
            />

            <rect
                x="${etiquetaX - 33}"
                y="${etiquetaY - 15}"
                width="66"
                height="22"
                rx="5"
                fill="#233C30"
            />

            <text
                x="${etiquetaX}"
                y="${etiquetaY}"
                text-anchor="middle"
                font-family="Arial"
                font-size="12"
                font-weight="bold"
                fill="#FFFFFF"
            >
                ${etiqueta}
            </text>
        `;

    }

    /* TÍTULO DEL EJE X */

    dibujo += `
        <text
            x="${(xInicio + xFin) / 2}"
            y="${alto - 12}"
            text-anchor="middle"
            font-family="Arial"
            font-size="13"
            fill="#233C30"
        >
            Presupuesto (unidades de coste)
        </text>
    `;

    /* TÍTULO DEL EJE Y */

    const centroY = (yInicio + yFin) / 2;

    dibujo += `
        <text
            x="17"
            y="${centroY}"
            transform="rotate(-90 17 ${centroY})"
            text-anchor="middle"
            font-family="Arial"
            font-size="13"
            fill="#233C30"
        >
            Beneficio ecológico relativo (%)
        </text>
    `;

    pintar("svg-curva", dibujo);

}


/* =========================================
   INICIAR SELECTOR INTERACTIVO
   ========================================= */

function iniciarSelector() {

    const control =
        document.getElementById("presupuesto");

    if (!control) return;

    control.addEventListener(
        "input",
        actualizarEscenario
    );

    /* DEVOLVER EL CONTROL A REVEAL.JS */

    control.addEventListener(
        "change",
        () => control.blur()
    );

    const botones =
        document.querySelectorAll(
            "#escenarios .boton-grado"
        );

    botones.forEach(boton => {

        boton.addEventListener("click", () => {

            gradoElegido =
                Number(boton.dataset.grado);

            botones.forEach(b => {

                b.classList.toggle(
                    "activo",
                    b === boton
                );

            });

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



/* =========================================
   11. COMPARACIÓN INTERACTIVA DE MODELOS
   ========================================= */

/* RESULTADOS DE LOS MODELOS I Y II */

const RC3_BASE = {
    3: [
        {
            red: "L3_MIN",
            objetivo: 596.5462,
            coste: 387.8221,
            beneficio: 918.1954
        },
        {
            red: "L3_MIN",
            objetivo: 387.8221,
            coste: 387.8221,
            beneficio: 918.1954
        }
    ],

    4: [
        {
            red: "L4_INDEPENDIENTE",
            objetivo: 1261.9938,
            coste: 801.6889,
            beneficio: 1225.4368
        },
        {
            red: "L4_MIN",
            objetivo: 650.2227,
            coste: 650.2227,
            beneficio: 1238.8877
        }
    ]
};

/* RESULTADOS DEL MODELO III */

const RC3_EXACT = {

    "3-400": { coste: 390.6328, beneficio: 1018.1954 },
    "3-450": { coste: 390.6328, beneficio: 1018.1954 },
    "3-500": { coste: 491.6198, beneficio: 1204.3900 },
    "3-550": { coste: 549.0003, beneficio: 1288.7961 },
    "3-600": { coste: 593.2962, beneficio: 1488.7962 },
    "3-650": { coste: 646.4488, beneficio: 1582.4774 },
    "3-700": { coste: 688.1503, beneficio: 1709.8194 },
    "3-750": { coste: 737.7496, beneficio: 1834.2340 },
    "3-800": { coste: 790.9021, beneficio: 1927.9152 },
    "3-850": { coste: 836.1981, beneficio: 1932.2049 },
    "3-900": { coste: 889.3506, beneficio: 2025.8861 },
    "3-950": { coste: 889.3506, beneficio: 2025.8861 },

    "4-700": { coste: 692.8574, beneficio: 1709.8194 },
    "4-750": { coste: 741.8531, beneficio: 1834.2340 },
    "4-800": { coste: 795.0057, beneficio: 1927.9152 },
    "4-850": { coste: 840.3016, beneficio: 1932.2049 },
    "4-900": { coste: 893.4541, beneficio: 2025.8861 },
    "4-950": { coste: 893.4541, beneficio: 2025.8861 }

};

const RC3_REFERENCIA = 2025.8861;

let rc3Grado = 3;
let rc3Vista = "map";

/* FORMATO NUMÉRICO */

function rc3Num(valor, decimales = 2) {

    return new Intl.NumberFormat("es-ES", {
        minimumFractionDigits: decimales,
        maximumFractionDigits: decimales
    }).format(valor);

}

/* ACTUALIZAR COMPARACIÓN */

function actualizarComparacionModelos() {

    const root = document.getElementById("resultados-costes");

    if (!root || !root.querySelector("#rc3-budget")) return;

    const presupuesto = Number(
        root.querySelector("#rc3-budget").value
    );

    const base = RC3_BASE[rc3Grado].map(m => ({
        ...m,
        corredores: DATOS.redes[m.red].corredores
    }));

    const escenario = DATOS.escenarios.find(e =>
        e.L === rc3Grado &&
        e.presupuesto === presupuesto
    );

    const exacto = RC3_EXACT[rc3Grado + "-" + presupuesto];

    const tercero = escenario && exacto
        ? {
            ...escenario,
            ...exacto,
            objetivo: exacto.beneficio
        }
        : null;

    const colores = [
        "#527B60",
        "#8A72B8",
        "#193D30"
    ];

    [...base, tercero].forEach((m, k) => {

        const i = k + 1;

        const tarjeta = root.querySelector(".rc3-m" + i);

        const img = tarjeta.querySelector("img");

        const aviso = tarjeta.querySelector(".rc3-no-solution");

        img.hidden = rc3Vista === "graph" || !m;
        aviso.hidden = !!m;

        tarjeta.classList.toggle("rc3-infactible", !m);

        const labels = {

            obj: m ? rc3Num(m.objetivo) : "—",

            n: m ? m.corredores.length + " / 26" : "—",

            cost: m ? rc3Num(m.coste) : "—",

            benefit: m
                ? rc3Num(
                    m.beneficio / RC3_REFERENCIA * 100, 1
                ) + " %"
                : "—"

        };

        for (const [id, val] of Object.entries(labels)) {

            root.querySelector(
                "#rc3-" + id + "-" + i
            ).textContent = val;

        }

        pintar(

            "rc3-svg-" + i,

            m
                ? (
                    rc3Vista === "map"

                    ? recorridos(m.corredores, colores[k], 8)
                      + etiquetasMapa()

                    : aristas(m.corredores, colores[k], 7)
                      + nodosGrafo(
                          POSICION,
                          "#193D30",
                          "#FFFFFF",
                          29
                      )
                )
                : ""

        );

    });

    /* COMPARACIÓN MODELO I Y MODELO II */

    const a = base[0];
    const b = base[1];

    const comunes = a.corredores.filter(c =>
        b.corredores.includes(c)
    ).length;

    const ahorro = (a.coste - b.coste) / a.coste * 100;

    root.querySelector("#rc3-summary12").innerHTML =

        rc3Grado === 3

        ? `<strong>I y II: misma red</strong>
           <span>13 corredores en común, mismo coste físico.</span>`

        : `<strong>I y II: redes distintas</strong>
           <span>
               ${comunes} corredores en común.
               II reduce el coste físico un
               ${rc3Num(ahorro, 1)} %.
           </span>`;

    /* COMPARACIÓN MODELO II Y MODELO III */

    if (tercero) {

        const ncomun = b.corredores.filter(c =>
            tercero.corredores.includes(c)
        ).length;

        const beneficioII = rc3Num(
            b.beneficio / RC3_REFERENCIA * 100, 1
        );

        const beneficioIII = rc3Num(
            tercero.beneficio / RC3_REFERENCIA * 100, 1
        );

        root.querySelector("#rc3-summary23").innerHTML =

            `<strong>
                II y III: ${ncomun} corredores en común
             </strong>

             <span>
                Beneficio: ${beneficioII} %
                a ${beneficioIII} %
                con B = ${presupuesto}.
             </span>`;

    } else {

        root.querySelector("#rc3-summary23").innerHTML =

            `<strong>Modelo III: infactible</strong>

             <span>
                Presupuesto mínimo para L = ${rc3Grado}:
                ${rc3Num(b.coste)} ud.
             </span>`;

    }

}

/* INICIALIZAR CONTROLES */

function iniciarComparacionModelos() {

    const root = document.getElementById("resultados-costes");

    const select = root?.querySelector("#rc3-budget");

    if (!select) return;

    select.addEventListener("change", () => {

        actualizarComparacionModelos();
        select.blur();

    });

    root.querySelectorAll(
        "[data-rc3-l], [data-rc3-view]"
    ).forEach(b => {

        b.addEventListener("click", () => {

            const key = b.dataset.rc3L !== undefined
                ? "rc3L"
                : "rc3View";

            if (key === "rc3L") {

                rc3Grado = Number(b.dataset[key]);

            } else {

                rc3Vista = b.dataset[key];

            }

            root.querySelectorAll(

                key === "rc3L"
                    ? "[data-rc3-l]"
                    : "[data-rc3-view]"

            ).forEach(x => {

                x.classList.toggle("activo", x === b);

                x.setAttribute(
                    "aria-pressed",
                    String(x === b)
                );

            });

            actualizarComparacionModelos();

            b.blur();

        });

    });

    actualizarComparacionModelos();

}

iniciarComparacionModelos();



/* =========================================
   12. GRÁFICA PRESUPUESTO - BENEFICIO
   ========================================= */

function dibujarCompromisoCosteBeneficio() {

    const svg = document.getElementById("svg-compromiso");

    if (!svg) return;

    /* RESULTADOS DEL MODELO III */

    const series = {
        3: [{
            presupuesto: 387.8222,
            beneficio: 918.1954
        }],

        4: [{
            presupuesto: 650.2227,
            beneficio: 1335.5101
        }]
    };

    Object.entries(RC3_EXACT).forEach(([clave, datos]) => {

        const [L, presupuesto] = clave.split("-").map(Number);

        series[L].push({
            presupuesto: presupuesto,
            beneficio: datos.beneficio
        });

    });

    series[3].sort((a, b) => a.presupuesto - b.presupuesto);
    series[4].sort((a, b) => a.presupuesto - b.presupuesto);

    /* DIMENSIONES DE LA GRÁFICA */

    const xInicio = 80;
    const xFin = 1070;

    const yInicio = 24;
    const yFin = 235;

    const presupuestoMin = 375;
    const presupuestoMax = 975;

    const beneficioMin = 40;
    const beneficioMax = 100;

    const colorL3 = "#527B60";
    const colorL4 = "#8A72B8";

    function x(valor) {

        return xInicio +
            (valor - presupuestoMin) /
            (presupuestoMax - presupuestoMin) *
            (xFin - xInicio);

    }

    function y(valor) {

        return yFin -
            (valor - beneficioMin) /
            (beneficioMax - beneficioMin) *
            (yFin - yInicio);

    }

    function beneficioRelativo(valor) {

        return valor / RC3_REFERENCIA * 100;

    }

    let dibujo = "";

    /* ZONA DE SATURACIÓN */

    dibujo += `
        <rect
            x="${x(900)}"
            y="${yInicio}"
            width="${xFin - x(900)}"
            height="${yFin - yInicio}"
            fill="#EDF1EB"
        />
    `;

    /* CUADRÍCULA HORIZONTAL Y EJE Y */

    for (let valor = 40; valor <= 100; valor += 10) {

        const py = y(valor);

        dibujo += `
            <line
                x1="${xInicio}"
                y1="${py}"
                x2="${xFin}"
                y2="${py}"
                stroke="#D8DED3"
                stroke-width="1"
                stroke-dasharray="4 4"
            />

            <text
                x="${xInicio - 12}"
                y="${py + 4}"
                text-anchor="end"
                font-size="13"
                fill="#64736B"
            >
                ${valor} %
            </text>
        `;

    }

    /* CUADRÍCULA VERTICAL Y EJE X */

    for (let valor = 400; valor <= 950; valor += 50) {

        const px = x(valor);

        dibujo += `
            <line
                x1="${px}"
                y1="${yInicio}"
                x2="${px}"
                y2="${yFin}"
                stroke="#EEF0EA"
                stroke-width="1"
            />

            <text
                x="${px}"
                y="${yFin + 20}"
                font-size="12"
                text-anchor="middle"
                fill="#64736B"
            >
                ${valor}
            </text>
        `;

    }

    /* EJES PRINCIPALES */

    dibujo += `
        <line
            x1="${xInicio}"
            y1="${yInicio}"
            x2="${xInicio}"
            y2="${yFin}"
            stroke="#64736B"
            stroke-width="1.5"
        />

        <line
            x1="${xInicio}"
            y1="${yFin}"
            x2="${xFin}"
            y2="${yFin}"
            stroke="#64736B"
            stroke-width="1.5"
        />
    `;

    /* UMBRAL DE FACTIBILIDAD: L = 3 */

    dibujo += `
        <line
            x1="${x(387.8222)}"
            y1="${yInicio}"
            x2="${x(387.8222)}"
            y2="${yFin}"
            stroke="${colorL3}"
            stroke-width="1.8"
            stroke-dasharray="5 6"
            opacity="0.5"
        />
    `;

    /* UMBRAL DE FACTIBILIDAD: L = 4 */

    dibujo += `
        <line
            x1="${x(650.2227)}"
            y1="${yInicio}"
            x2="${x(650.2227)}"
            y2="${yFin}"
            stroke="${colorL4}"
            stroke-width="1.8"
            stroke-dasharray="5 6"
            opacity="0.5"
        />

        <text
            x="${x(650.2227) - 9}"
            y="${yFin - 12}"
            font-size="12"
            font-weight="600"
            text-anchor="end"
            fill="${colorL4}"
        >
            L = 4: no factible
        </text>
    `;

    /* REPRESENTACIÓN DE LOS ESCENARIOS */

    [3, 4].forEach(L => {

        const color = L === 3 ? colorL3 : colorL4;

        const puntos = series[L].map(d => [

            x(d.presupuesto),

            y(beneficioRelativo(d.beneficio))

        ]);

        const caminoSvg = puntos.map((p, i) =>

            `${i === 0 ? "M" : "L"} ${p[0]} ${p[1]}`

        ).join(" ");

        dibujo += `
            <path
                d="${caminoSvg}"
                fill="none"
                stroke="${color}"
                stroke-width="${L === 3 ? 3.5 : 2.5}"
                stroke-dasharray="${L === 4 ? "7 5" : "none"}"
                stroke-linejoin="round"
                opacity="0.9"
            />
        `;

        puntos.forEach(p => {

            dibujo += `
                <circle
                    cx="${p[0]}"
                    cy="${p[1]}"
                    r="${L === 3 ? 5 : 3}"
                    fill="${L === 3 ? "#FFFFFF" : color}"
                    stroke="${color}"
                    stroke-width="2"
                />
            `;

        });

    });

    /* RESULTADO DESTACADO: B = 800 */

    dibujo += `
        <text
            x="${x(800) - 12}"
            y="${y(95.164) - 13}"
            text-anchor="end"
            font-size="15"
            font-weight="bold"
            fill="#233C30"
        >
            95,2 %
        </text>
    `;

    /* RESULTADO DESTACADO: B = 900 */

    dibujo += `
        <text
            x="${x(900) - 10}"
            y="${y(100) - 9}"
            text-anchor="end"
            font-size="15"
            font-weight="bold"
            fill="#233C30"
        >
            100 %
        </text>

        <text
            x="${(x(900) + xFin) / 2}"
            y="${yInicio + 34}"
            text-anchor="middle"
            font-size="11"
            font-weight="bold"
            fill="#527B60"
        >
            SATURACIÓN
        </text>
    `;

    /* ETIQUETAS DE LOS EJES */

    dibujo += `
        <text
            x="${(xInicio + xFin) / 2}"
            y="280"
            text-anchor="middle"
            font-size="14"
            fill="#233C30"
        >
            Presupuesto disponible (unidades de coste)
        </text>

        <text
            x="17"
            y="${(yInicio + yFin) / 2}"
            transform="rotate(-90 17 ${(yInicio + yFin) / 2})"
            text-anchor="middle"
            font-size="14"
            fill="#233C30"
        >
            Beneficio ecológico relativo (%)
        </text>
    `;

    svg.innerHTML = dibujo;

}

dibujarCompromisoCosteBeneficio();


/* =========================================
   ANIMACIÓN DE LA GRÁFICA PRESUPUESTO-BENEFICIO
   ========================================= */

function animarGraficaCompromiso() {

    const svg = document.getElementById("svg-compromiso");

    if (!svg) return;

    const ns = "http://www.w3.org/2000/svg";

    /* DURACIÓN DE LA ANIMACIÓN */

    const DURACION = 12000;

    /* CREAR MÁSCARA PARA REVELAR LA GRÁFICA */

    const defs = document.createElementNS(ns, "defs");

    const clip = document.createElementNS(ns, "clipPath");

    clip.setAttribute("id", "cb-animacion-clip");

    const rect = document.createElementNS(ns, "rect");

    rect.setAttribute("x", "0");
    rect.setAttribute("y", "0");
    rect.setAttribute("width", "1100");
    rect.setAttribute("height", "290");

    clip.appendChild(rect);
    defs.appendChild(clip);
    svg.appendChild(defs);

    /* AGRUPAR LAS CURVAS, PUNTOS Y RESULTADOS */

    const grupo = document.createElementNS(ns, "g");

    grupo.setAttribute(
        "clip-path",
        "url(#cb-animacion-clip)"
    );

    const elementos = Array.from(

        svg.querySelectorAll(
            'path, circle, text[font-weight="bold"]'
        )

    );

    elementos.forEach(elemento => {

        grupo.appendChild(elemento);

    });

    svg.appendChild(grupo);

    let fotograma = null;

    /* INICIAR ANIMACIÓN */

    function iniciar() {

        if (fotograma !== null) {

            cancelAnimationFrame(fotograma);

        }

        if (window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches) {

            rect.setAttribute("width", "1100");
            return;

        }

        rect.setAttribute("width", "80");

        let inicio = null;

        function animar(tiempo) {

            if (inicio === null) inicio = tiempo;

            const transcurrido = tiempo - inicio;

            const progreso = Math.min(
                transcurrido / DURACION,
                1
            );

            const anchura = 80 + progreso * 1020;

            rect.setAttribute("width", anchura);

            if (progreso < 1) {

                fotograma = requestAnimationFrame(animar);

            } else {

                fotograma = null;

            }

        }

        fotograma = requestAnimationFrame(animar);

    }

    /* ACTIVAR AL ENTRAR EN LA DIAPOSITIVA */

    function comprobarDiapositiva(diapositiva) {

        if (diapositiva?.id === "escenarios") {

            iniciar();

        } else {

            if (fotograma !== null) {

                cancelAnimationFrame(fotograma);
                fotograma = null;

            }

            rect.setAttribute("width", "1100");

        }

    }

    Reveal.on("slidechanged", evento => {

        comprobarDiapositiva(evento.currentSlide);

    });

    Reveal.on("ready", evento => {

        comprobarDiapositiva(evento.currentSlide);

    });

    if (Reveal.isReady()) {

        comprobarDiapositiva(Reveal.getCurrentSlide());

    }

}

animarGraficaCompromiso();



/* =========================================
   13. ROBUSTEZ DEL MODELO III
   L = 4 · B = 900
   ========================================= */

const ROBUSTEZ_MODELO_III = {

    L: 4,

    presupuesto: 900,

    coste: 893.4541481883506,

    beneficio: 2025.886109833818,

    peorFallo: {

        segmento: "S000217",

        punto: [87.1, 444.7],

        perdidos: [

            "CE12",
            "CE13",
            "CE15",
            "CE16",
            "CE20",
            "CE22",
            "CE23",
            "CE24",
            "CE25",
            "CE26"

        ],

        porc: 43.699651985451155,

        conectado: true,

        gradoMinimoRestante: 2

    },

    falloDesconexion: {

        segmento: "S000015",

        punto: [434.0, 663.6],

        perdidos: [

            "CE08",
            "CE19",
            "CE25",
            "CE26"

        ],

        porc: 7.355721598263363,

        conectado: false,

        nodoAislado: "N08"

    }

};

/* DIBUJAR RED ÓPTIMA DEL MODELO III */

function dibujarRobustezModeloIII() {

    const escenario = DATOS.escenarios.find(e =>

        e.L === 4 &&
        e.presupuesto === 900

    );

    if (!escenario) return;

    pintar(

        "svg-fragil-beneficio",

        recorridos(
            escenario.corredores,
            COLOR.lavanda,
            7
        )

        + etiquetasMapa()

    );

    /* DIBUJAR CORREDORES AFECTADOS POR EL PEOR FALLO */

    const fallo = ROBUSTEZ_MODELO_III.peorFallo;

    pintar(

        "svg-fallo-beneficio",

        recorridos(
            fallo.perdidos,
            COLOR.fallo,
            8
        )

        + `
            <circle
                cx="${fallo.punto[0]}"
                cy="${fallo.punto[1]}"
                r="24"
                fill="none"
                stroke="${COLOR.oscuro}"
                stroke-width="6"
            >

                <animate
                    attributeName="r"
                    values="18;34;18"
                    dur="2s"
                    repeatCount="indefinite"
                />

            </circle>
        `

    );

}

dibujarRobustezModeloIII();


const RB4_DATOS = {"750": {"coste": 741.8531201147041, "beneficio": 1834.234041427795, "corredores": ["CE01", "CE02", "CE03", "CE04", "CE05", "CE07", "CE08", "CE09", "CE11", "CE12", "CE13", "CE15", "CE16", "CE17", "CE18", "CE19", "CE20", "CE22", "CE23", "CE24", "CE25", "CE26"], "numero_criticos": 1, "max_corredores_perdidos": 10, "peor": {"segmento": "S000217", "perdidos": ["CE12", "CE13", "CE15", "CE16", "CE20", "CE22", "CE23", "CE24", "CE25", "CE26"], "numero_perdidos": 10, "porc": 48.26566074031852, "conectado": true, "grado": 2, "aislados": "", "punto": [87.1, 444.6]}, "desconexion": {"segmento": "S000015", "perdidos": ["CE08", "CE19", "CE25", "CE26"], "numero_perdidos": 4, "porc": 8.124292689566776, "conectado": false, "grado": 0, "aislados": "N08", "punto": [434.0, 663.6]}}, "800": {"coste": 795.0056633785175, "beneficio": 1927.9152442944398, "corredores": ["CE01", "CE02", "CE03", "CE04", "CE05", "CE07", "CE08", "CE09", "CE10", "CE11", "CE12", "CE13", "CE15", "CE16", "CE17", "CE18", "CE19", "CE20", "CE22", "CE23", "CE24", "CE25", "CE26"], "numero_criticos": 1, "max_corredores_perdidos": 10, "peor": {"segmento": "S000217", "perdidos": ["CE12", "CE13", "CE15", "CE16", "CE20", "CE22", "CE23", "CE24", "CE25", "CE26"], "numero_perdidos": 10, "porc": 45.92033712265026, "conectado": true, "grado": 2, "aislados": "", "punto": [87.1, 444.6]}, "desconexion": {"segmento": "S000015", "perdidos": ["CE08", "CE19", "CE25", "CE26"], "numero_perdidos": 4, "porc": 7.729517289635831, "conectado": false, "grado": 0, "aislados": "N08", "punto": [434.0, 663.6]}}, "900": {"coste": 893.4541481883506, "beneficio": 2025.886109833818, "corredores": ["CE01", "CE02", "CE03", "CE04", "CE05", "CE07", "CE08", "CE09", "CE10", "CE11", "CE12", "CE13", "CE14", "CE15", "CE16", "CE17", "CE18", "CE19", "CE20", "CE22", "CE23", "CE24", "CE25", "CE26"], "numero_criticos": 1, "max_corredores_perdidos": 10, "peor": {"segmento": "S000217", "perdidos": ["CE12", "CE13", "CE15", "CE16", "CE20", "CE22", "CE23", "CE24", "CE25", "CE26"], "numero_perdidos": 10, "porc": 43.699651985451155, "conectado": true, "grado": 2, "aislados": "", "punto": [87.1, 444.6]}, "desconexion": {"segmento": "S000015", "perdidos": ["CE08", "CE19", "CE25", "CE26"], "numero_perdidos": 4, "porc": 7.355721598263363, "conectado": false, "grado": 0, "aislados": "N08", "punto": [434.0, 663.6]}}};


/* =========================================
   EVALUACIÓN INTERACTIVA DE ROBUSTEZ
   ========================================= */

let rb4Modo = "inicial";

function rb4Formato(valor, decimales = 2) {

    return Number(valor).toLocaleString("es-ES", {
        minimumFractionDigits: decimales,
        maximumFractionDigits: decimales
    });

}

function rb4Actualizar() {

    const root = document.getElementById("fragilidad");

    const control = root?.querySelector("#rb4-presupuesto");

    if (!control) return;

    const presupuesto = control.value;

    const datos = RB4_DATOS[presupuesto];

    if (!datos) return;

    const total = datos.corredores.length;

    const fallo = rb4Modo === "inicial"
        ? null
        : datos[rb4Modo];

    function escribir(id, texto) {

        document.getElementById(id).textContent = texto;

    }

    /* RESULTADOS DE LA RED INICIAL */

    escribir(
        "rb4-coste",
        rb4Formato(datos.coste)
    );

    escribir(
        "rb4-beneficio",
        rb4Formato(
            datos.beneficio / RC3_REFERENCIA * 100,
            1
        ) + " %"
    );

    escribir(
        "rb4-corredores",
        total + " / 26"
    );

    escribir(
        "rb4-criticos",
        datos.numero_criticos
    );

    /* RESULTADOS DE VULNERABILIDAD */

    const perdida = fallo
        ? fallo.porc
        : datos.peor.porc;

    const afectados = fallo
        ? fallo.numero_perdidos
        : datos.max_corredores_perdidos;

    escribir(
        "rb4-perdida-titulo",
        fallo
            ? "Pérdida de beneficio"
            : "Pérdida máxima de beneficio"
    );

    escribir(
        "rb4-afectados-titulo",
        fallo
            ? "Corredores inutilizados"
            : "Máximo de corredores inutilizados"
    );

    escribir(
        "rb4-perdida",
        "−" + rb4Formato(perdida, 1) + " %"
    );

    escribir(
        "rb4-afectados",
        afectados + " / " + total
    );

    /* DIBUJAR RED ÓPTIMA */

    let dibujo = recorridos(

        datos.corredores,

        COLOR.lavanda,

        7

    );

    /* REPRESENTAR FALLO SELECCIONADO */

    if (fallo) {

        dibujo += recorridos(

            fallo.perdidos,

            COLOR.fallo,

            9

        );

        dibujo += `
            <circle
                cx="${fallo.punto[0]}"
                cy="${fallo.punto[1]}"
                r="24"
                fill="none"
                stroke="#233C30"
                stroke-width="6"
            >

                <animate
                    attributeName="r"
                    values="18;34;18"
                    dur="2s"
                    repeatCount="indefinite"
                />

            </circle>
        `;

        /* RESALTAR LOS HÁBITATS AISLADOS */

        if (fallo.aislados) {

            const aislados = fallo.aislados
                .split(",")
                .map(n => n.trim());

            aislados.forEach(n => {

                const punto = DATOS.nodos[n];

                if (!punto) return;

                dibujo += `
                    <circle
                        cx="${punto[0]}"
                        cy="${punto[1]}"
                        r="32"
                        fill="#B25849"
                        fill-opacity="0.15"
                        stroke="#B25849"
                        stroke-width="5"
                        stroke-dasharray="7 5"
                    />
                `;

            });

        }

    }

    dibujo += etiquetasMapa();

    pintar("rb4-svg", dibujo);

    /* BARRA DE BENEFICIO */

    const perdido = fallo ? fallo.porc : 0;

    const conservado = 100 - perdido;

    document.getElementById(
        "rb4-conservado"
    ).style.width = conservado + "%";

    document.getElementById(
        "rb4-perdido"
    ).style.width = perdido + "%";

    escribir(
        "rb4-conservado",
        rb4Formato(conservado, 1) + " %"
    );

    escribir(
        "rb4-perdido",
        perdido > 0
            ? rb4Formato(perdido, 1) + " %"
            : ""
    );

    escribir(
        "rb4-barra-titulo",
        fallo
            ? "BENEFICIO CONSERVADO Y PERDIDO TRAS EL FALLO"
            : "BENEFICIO INICIAL DE LA SOLUCIÓN"
    );

    /* ESTADO DE LA RED */

    const panelEstado = document.querySelector(".rb4-estado");

    panelEstado.classList.toggle(
        "desconectada",
        !!fallo && !fallo.conectado
    );

    if (!fallo) {

        escribir(
            "rb4-estado-titulo",
            "Red óptima inicial"
        );

        escribir(
            "rb4-estado-texto",
            "Los ocho hábitats están conectados y se cumple "
            + "el grado mínimo L = 4."
        );

    } else if (fallo.conectado) {

        escribir(
            "rb4-estado-titulo",
            "Conectividad conservada"
        );

        escribir(
            "rb4-estado-texto",
            "Fallo del segmento " + fallo.segmento
            + ". La red permanece conectada. Grado mínimo restante: "
            + fallo.grado + "."
        );

    } else {

        escribir(
            "rb4-estado-titulo",
            "Red desconectada"
        );

        escribir(
            "rb4-estado-texto",
            "Fallo del segmento " + fallo.segmento
            + ". Hábitats aislados: "
            + (fallo.aislados || "ninguno")
            + ". Grado mínimo restante: "
            + fallo.grado + "."
        );

    }

    /* DESACTIVAR OPCIÓN SI NO EXISTE DESCONEXIÓN */

    const botonDesconexion = root.querySelector(

        '[data-rb4-fallo="desconexion"]'

    );

    botonDesconexion.disabled = !datos.desconexion;

    /* ACTUALIZAR BOTONES */

    root.querySelectorAll(
        "[data-rb4-fallo]"
    ).forEach(boton => {

        const activo = boton.dataset.rb4Fallo === rb4Modo;

        boton.classList.toggle("activo", activo);

        boton.setAttribute(
            "aria-pressed",
            String(activo)
        );

    });

}

/* INICIALIZAR SELECTORES */

function iniciarRobustezInteractiva() {

    const selector = document.getElementById(
        "rb4-presupuesto"
    );

    if (!selector) return;

    selector.addEventListener("change", () => {

        rb4Actualizar();

        selector.blur();

    });

    document.querySelectorAll(

        "#fragilidad [data-rb4-fallo]"

    ).forEach(boton => {

        boton.addEventListener("click", () => {

            rb4Modo = boton.dataset.rb4Fallo;

            rb4Actualizar();

            boton.blur();

        });

    });

    rb4Actualizar();

}

iniciarRobustezInteractiva();



/* =========================================
   CONTROL DE FALLOS MEDIANTE EL MANDO
   ========================================= */

function sincronizarRobustezConFragmentos() {

    const diapositiva = Reveal.getCurrentSlide();

    if (diapositiva?.id !== "fragilidad") return;

    const pasoEcologico = document.getElementById(
        "rb4-paso-ecologico"
    );

    const pasoConectividad = document.getElementById(
        "rb4-paso-conectividad"
    );

    if (!pasoEcologico || !pasoConectividad) return;

    if (pasoConectividad.classList.contains("visible")) {

        rb4Modo = "desconexion";

    } else if (pasoEcologico.classList.contains("visible")) {

        rb4Modo = "peor";

    } else {

        rb4Modo = "inicial";

    }

    rb4Actualizar();

}

/* AVANZAR EN LA SIMULACIÓN */

Reveal.on("fragmentshown", () => {

    sincronizarRobustezConFragmentos();

});

/* RETROCEDER EN LA SIMULACIÓN */

Reveal.on("fragmenthidden", () => {

    sincronizarRobustezConFragmentos();

});

/* ENTRAR EN LA DIAPOSITIVA */

Reveal.on("slidechanged", () => {

    sincronizarRobustezConFragmentos();

});

Reveal.on("ready", () => {

    sincronizarRobustezConFragmentos();

});

if (Reveal.isReady()) {

    sincronizarRobustezConFragmentos();

}

/* =========================================
   MOSTRAR DIRECTAMENTE EL PEOR FALLO
   ========================================= */

function mostrarPeorFalloFijo() {

    const diapositiva = document.getElementById("fragilidad");

    if (!diapositiva) return;

    const presupuesto = document.getElementById(
        "rb4-presupuesto"
    );

    if (presupuesto) {
        presupuesto.value = "900";
    }

    const botonPeorFallo = diapositiva.querySelector(
        '[data-rb4-fallo="peor"]'
    );

    if (botonPeorFallo) {
        botonPeorFallo.click();
    }

}

Reveal.on("slidechanged", function (event) {

    if (event.currentSlide.id === "fragilidad") {

        requestAnimationFrame(mostrarPeorFalloFijo);

    }

});

Reveal.on("ready", function (event) {

    if (event.currentSlide.id === "fragilidad") {

        requestAnimationFrame(mostrarPeorFalloFijo);

    }

});

if (Reveal.isReady()) {

    const diapositivaActual = Reveal.getCurrentSlide();

    if (diapositivaActual?.id === "fragilidad") {

        requestAnimationFrame(mostrarPeorFalloFijo);

    }

}

/* =========================================
   CORREDOR ORIENTAL DE RESERVA
   ========================================= */

/* =========================================
   CORREDOR ORIENTAL DE RESERVA
   ========================================= */

const rb4TextosOriginales = new Map();

function rb4CambiarTexto(elemento, texto) {

    if (!elemento) return;

    if (!rb4TextosOriginales.has(elemento)) {
        rb4TextosOriginales.set(
            elemento,
            elemento.textContent
        );
    }

    elemento.textContent = texto;
}


function rb4RestaurarTextos() {

    rb4TextosOriginales.forEach(
        (texto, elemento) => {
            elemento.textContent = texto;
        }
    );

    rb4TextosOriginales.clear();
}


/* ESTILOS DEL ESCENARIO DE RESERVA */

const estilosReserva = document.createElement("style");

estilosReserva.textContent = `

    #fragilidad #rb4-info-reserva {
        display: none;
    }

    #fragilidad.rb4-reserva-activa #rb4-info-reserva {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 12px;
        margin: 10px 0;
    }

    #fragilidad.rb4-reserva-activa .rb4-panel-barra {
        display: none !important;
    }

    #fragilidad.rb4-reserva-activa .rb4-segmento-fallo {
        display: none !important;
    }

    #fragilidad.rb4-reserva-activa
    .rb4-leyenda > span:nth-child(2) {
        display: none !important;
    }

    #fragilidad.rb4-reserva-activa .rb4-vulnerabilidad {
        background: #EDF1E9 !important;
        border-color: #A7BCA8 !important;
    }

    #fragilidad.rb4-reserva-activa
    .rb4-vulnerabilidad .rb4-etiqueta,
    #fragilidad.rb4-reserva-activa
    .rb4-vulnerabilidad strong {
        color: #527B60 !important;
    }

    #fragilidad.rb4-reserva-activa #rb4-perdida {
        font-size: 0.95em !important;
        white-space: nowrap;
    }

    #fragilidad.rb4-reserva-activa .rb4-escenario-fijo {
        color: #A47C3F !important;
    }

    #rb4-info-reserva .reserva-indicador {

        background: #EEF1EB;
        border: 1px solid #D8DED3;
        border-radius: 8px;
        padding: 10px 14px;
        text-align: center;

    }

    #rb4-info-reserva .reserva-indicador span {

        display: block;
        color: #64736B;
        font-size: 0.42em;
        margin-bottom: 4px;

    }

    #rb4-info-reserva .reserva-indicador strong {

        display: block;
        font-family: Georgia, serif;
        font-weight: normal;
        color: #193D30;
        font-size: 0.95em;

    }

`;

document.head.appendChild(estilosReserva);


/* CAMBIO DE ESCENARIO MEDIANTE CLIC */

function mostrarReservaOriental() {

    const slide = document.getElementById("fragilidad");

    if (!slide) return;

    if (Reveal.getCurrentSlide()?.id !== "fragilidad") {

        slide.classList.remove("rb4-reserva-activa");
        rb4RestaurarTextos();
        return;

    }

    const paso = document.getElementById("rb4-paso-reserva");

    if (!paso) return;

    const q = selector => slide.querySelector(selector);

    // Recuperar siempre el escenario original
    rb4RestaurarTextos();

    slide.classList.remove("rb4-reserva-activa");

    rb4Modo = "peor";
    rb4Actualizar();

    // Si todavía no se ha dado el clic, mostrar el fallo
    if (!paso.classList.contains("visible")) {
        return;
    }

    if (typeof DATOS5_BASE === "undefined") return;

    const reserva = DATOS5_BASE.corredores.CE27;
    const referencia = DATOS5_BASE.corredores.CE18;
    const original = DATOS.corredores.CE18;

    if (!reserva || !referencia || !original) return;


    /* =====================================
       ALINEACIÓN CARTOGRÁFICA
       ===================================== */

    const a = referencia.trazados[0];
    const b = original.trazado;

    const inicioA = a[0];
    const finalA = a[a.length - 1];

    const inicioB = b[0];
    const finalB = b[b.length - 1];

    const escalaX =
        (finalB[0] - inicioB[0]) /
        (finalA[0] - inicioA[0]);

    const escalaY =
        (finalB[1] - inicioB[1]) /
        (finalA[1] - inicioA[1]);

    function transformar([x, y]) {

        return [
            inicioB[0] + (x - inicioA[0]) * escalaX,
            inicioB[1] + (y - inicioA[1]) * escalaY
        ];

    }


    /* =====================================
       MOSTRAR RED ORIGINAL SIN FALLO
       ===================================== */

    const datos = RB4_DATOS["900"];

    let dibujo = recorridos(

        datos.corredores,
        "#A7BCA8",
        5

    );


    /* =====================================
       DIBUJAR CE27 EN DORADO
       ===================================== */

    dibujo += reserva.trazados.map(ruta => {

        const puntos = ruta.map(transformar);

        return `

            <path
                d="${camino(puntos)}"
                fill="none"
                stroke="#C58C45"
                stroke-width="10"
                stroke-linecap="round"
                stroke-linejoin="round"
                pathLength="1"
                stroke-dasharray="1"
                stroke-dashoffset="1">

                <animate
                    attributeName="stroke-dashoffset"
                    from="1"
                    to="0"
                    dur="2s"
                    fill="freeze"
                />

            </path>

        `;

    }).join("");

    pintar("rb4-svg", dibujo);


    /* =====================================
       ACTUALIZAR TÍTULOS
       ===================================== */

    slide.classList.add("rb4-reserva-activa");

    rb4CambiarTexto(
        q(".rb4-escenario-fijo"),
        "ESTUDIO COMPLEMENTARIO · CE27"
    );

    rb4CambiarTexto(
        q(".rb4-titulo-mapa"),
        "Red inicial con corredor de reserva"
    );

    rb4CambiarTexto(
        q(".rb4-vulnerabilidad .rb4-etiqueta"),
        "RESULTADOS DEL REFUERZO"
    );

    // Presupuesto restante de la red original

const indicadoresIniciales = q(".rb4-inicial")
    .querySelectorAll(".rb4-indicador");

rb4CambiarTexto(
    indicadoresIniciales[2].querySelector("span"),
    "Presupuesto restante"
);

rb4CambiarTexto(
    indicadoresIniciales[2].querySelector("strong"),
    "6,55"
);

rb4CambiarTexto(
    indicadoresIniciales[2].querySelector("small"),
    "De las 900 unidades disponibles"
);


    /* =====================================
       RESULTADOS DEL FALLO S000026
       ===================================== */

    const indicadores = q(".rb4-vulnerabilidad")
        .querySelectorAll(".rb4-indicador");


    // Pérdida de beneficio

    rb4CambiarTexto(
        indicadores[0].querySelector("span"),
        "Pérdida de beneficio ecológico"
    );

    rb4CambiarTexto(
        indicadores[0].querySelector("strong"),
        "21,37 → 20,17 %"
    );

    rb4CambiarTexto(
        indicadores[0].querySelector("small"),
        "Sin reserva → con reserva"
    );


    // Grado mínimo restante

rb4CambiarTexto(
    indicadores[1].querySelector("span"),
    "Grado mínimo tras el fallo"
);

rb4CambiarTexto(
    indicadores[1].querySelector("strong"),
    "1 → 2"
);

rb4CambiarTexto(
    indicadores[1].querySelector("small"),
    "Conexiones mínimas por hábitat"
);


// Pérdida máxima de beneficio

rb4CambiarTexto(
    indicadores[2].querySelector("span"),
    "Pérdida en el peor fallo"
);

rb4CambiarTexto(
    indicadores[2].querySelector("strong"),
    "43,70 %"
);

rb4CambiarTexto(
    indicadores[2].querySelector("small"),
    "Sin mejora con el corredor de reserva"
);


    /* =====================================
       INFORMACIÓN INFERIOR DE CE27
       ===================================== */

    if (!document.getElementById("rb4-info-reserva")) {

        q(".rb4-panel-barra").insertAdjacentHTML(

            "afterend",

            `
            <div id="rb4-info-reserva">

                <div class="reserva-indicador">
                    <span>Longitud de CE27</span>
                    <strong>123,69 km</strong>
                </div>

                <div class="reserva-indicador">
                    <span>Coste individual de CE27 (ud.)</span>
                    <strong>205,69</strong>
                </div>

                <div class="reserva-indicador">
                    <span>Terreno favorable de CE27</span>
                    <strong>66,49 %</strong>
                </div>

            </div>
            `

        );

    }


    /* =====================================
       INTERPRETACIÓN Y CONCLUSIÓN
       ===================================== */

    rb4CambiarTexto(
        q("#rb4-estado-titulo"),
        "Reserva N01–N04"
    );

    rb4CambiarTexto(
        q("#rb4-estado-texto"),
        "Trayectoria oriental alternativa que reduce la dependencia de las conexiones occidentales, aunque no resuelve el peor fallo ecológico."
    );

    rb4CambiarTexto(
        q(".rb-mensaje"),
        "El corredor oriental aporta redundancia espacial, " +
        "pero requiere evaluar recursos adicionales."
    );

}


/* CONTROL MEDIANTE CLIC O MANDO */

Reveal.on("fragmentshown", mostrarReservaOriental);

Reveal.on("fragmenthidden", mostrarReservaOriental);

Reveal.on("slidechanged", () => {

    requestAnimationFrame(mostrarReservaOriental);

});

Reveal.on("ready", () => {

    requestAnimationFrame(mostrarReservaOriental);

});

/* =========================================
   BOTÓN DE CAMBIO DE ESCENARIO DE ROBUSTEZ
   ========================================= */

function iniciarBotonReserva() {

    const central = document.querySelector(
        "#fragilidad .rb4-central"
    );

    const fragmento = document.getElementById(
        "rb4-paso-reserva"
    );

    if (!central || !fragmento) return;

    if (central.querySelector(".rb4-boton-reserva")) return;

    const boton = document.createElement("button");

    boton.type = "button";
    boton.className = "rb4-boton-reserva";

    central.appendChild(boton);

    function actualizarBoton() {

        const reservaVisible =
            fragmento.classList.contains("visible");

        boton.textContent = reservaVisible
            ? "← Volver al análisis del fallo"
            : "Evaluar corredor de reserva →";

    }

    boton.addEventListener("click", function () {

        if (fragmento.classList.contains("visible")) {

            Reveal.prevFragment();

        } else {

            Reveal.nextFragment();

        }

    });

    Reveal.on("fragmentshown", actualizarBoton);
    Reveal.on("fragmenthidden", actualizarBoton);
    Reveal.on("slidechanged", actualizarBoton);

    actualizarBoton();

}

Reveal.on("ready", iniciarBotonReserva);

if (Reveal.isReady()) {
    iniciarBotonReserva();
}

/* Zoom interactivo de los cruces con autovías */

function iniciarZoomAutovias() {

    const mapa = document.querySelector(
        "#corredores .lienzo-mapa"
    );

    const cruces = document.getElementById(
        "svg-autovias"
    );

    if (!mapa || !cruces) return;

    if (mapa.querySelector(".boton-zoom-autovias")) return;

    const boton = document.createElement("button");

    boton.type = "button";
    boton.className = "boton-zoom-autovias";
    boton.textContent = "+ Ampliar zona sur";

    mapa.appendChild(boton);

    boton.addEventListener("click", function () {

        const ampliado =
            mapa.classList.toggle("zoom-sur");

        boton.textContent = ampliado
            ? "− Ver mapa completo"
            : "+ Ampliar zona sur";

    });

    function actualizarZoom() {

        boton.hidden =
            !cruces.classList.contains("visible");

        if (boton.hidden) {

            mapa.classList.remove("zoom-sur");

            boton.textContent = "+ Ampliar zona sur";

        }

    }

    Reveal.on("fragmentshown", actualizarZoom);
    Reveal.on("fragmenthidden", actualizarZoom);
    Reveal.on("slidechanged", actualizarZoom);

    actualizarZoom();

}

Reveal.on("ready", iniciarZoomAutovias);

if (Reveal.isReady()) {
    iniciarZoomAutovias();
}
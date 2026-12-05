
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

    autoSlide: 0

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

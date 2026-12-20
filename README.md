# Optimización de corredores ecológicos para el lince ibérico

Trabajo final de la asignatura Optimización en Redes (Grado en Ingeniería Matemática, Universidad Alfonso X el Sabio, 2026), de Lucía Cantos Burgos.

El proyecto busca qué corredores conviene construir para conectar ocho zonas de hábitat del lince ibérico entre Montes de Toledo y Sierra Morena. Los corredores candidatos se calculan a partir de cartografía oficial y la red se elige con programación lineal entera mixta (MILP). El punto de partida es el modelo de Wang, Qin, Li y Önal (2023), "Optimal configuration of a wildlife corridor system", publicado en Global Ecology and Conservation.

El trabajo tiene tres partes: los cuadernos de Python con todo el análisis, un informe escrito en PDF y una presentación web.

## Pasos del trabajo

1. Se exploran las capas de conectividad del MITECO para el lince y la cartografía de áreas críticas de REDIAM y de Castilla-La Mancha.
2. De 27 áreas críticas se eligen 13 entre Montes de Toledo y Sierra Morena. Las que se tocan se unen y quedan 8 nodos, con 5.378 km² en total. El ámbito de estudio es la envolvente convexa de esas áreas con 10 km de margen (33.609 km²).
3. Con el Mapa Forestal de España (MFE25) se hace una malla de celdas de 250 m y a cada celda se le da una resistencia según el uso del suelo: 1 el arbolado, 2 el arbolado ralo, 2,5 el disperso, 4 el desarbolado, 7 los cultivos, 25 las zonas artificiales y 40 el agua.
4. Con el algoritmo de Dijkstra, moviéndose a las 8 celdas vecinas, se calcula el camino de menor resistencia entre cada pareja de nodos. De las 28 parejas salen 26 corredores, que se dividen en 1.520 segmentos para saber qué tramos comparten.
5. Los corredores se cruzan con la red viaria del IGN. Agrupando los cruces que están a menos de 150 m quedan 71 ubicaciones de cruce con carreteras convencionales y 3 con autovías.
6. Cada corredor tiene un coste de 1 unidad por km, 3 por cruce convencional y 20 por cruce con autovía, y un beneficio ecológico igual a su porcentaje de terreno favorable dividido entre su resistencia media.
7. Se resuelven los tres modelos y se estudia cómo cambian las soluciones con el grado mínimo, el presupuesto, los costes, la prohibición de cruces de autovía y el fallo de tramos.
8. Se calcula un corredor alternativo entre N01 y N04 por el este (CE27) y se comprueba si sirve como reserva cuando falla el corredor occidental (CE18).

## Modelos

Los tres modelos obligan a que la red esté conectada, con un flujo auxiliar desde un nodo raíz, y a que cada hábitat tenga al menos L corredores.

| Modelo | Objetivo |
|---|---|
| I | Coste mínimo, contando cada corredor por separado |
| II | Coste mínimo, contando una sola vez los segmentos y cruces que comparten varios corredores |
| III | Beneficio ecológico máximo con un presupuesto, usando el coste del modelo II |

Coste mínimo según el grado exigido:

| L | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Modelo I | 92,93 | 276,53 | 596,55 | 1.261,99 | 2.026,59 |
| Modelo II | 92,93 | 229,65 | 387,82 | 650,22 | 729,67 |

## Resultados

Modelos I y II:

- Con L = 3 los dos modelos eligen los mismos 13 corredores. Con L = 4 eligen redes distintas y la del modelo II tiene un coste físico un 18,9 % menor, porque aprovecha más tramos comunes.

Modelo III y presupuesto:

- No hay solución por debajo de 387,82 con L = 3 ni por debajo de 650,22 con L = 4.
- Se han resuelto presupuestos de 400 a 950. Desde 700 el beneficio máximo es el mismo con L = 3 y con L = 4, y pasar de 900 a 950 no lo mejora.
- A veces hay varias redes con el mismo beneficio. En una segunda etapa se elige la más barata de ellas (optimización lexicográfica).

Cruces de autovía:

- Prohibir los cruces P01 y P02 deja al hábitat N08 con solo 3 corredores posibles, así que L = 4 es imposible con cualquier presupuesto.
- Prohibir P03 hace infactible el escenario con L = 3 y presupuesto 450. Con 550 hay solución, pero con un 4,53 % menos de beneficio.

Sensibilidad a los costes:

- Se han probado seis variaciones de los coeficientes de coste para L = 3, 4 y 5.
- Con L = 3 y L = 5 la red elegida no cambia.
- Con L = 4 aparecen redes distintas con el mismo coste.

Fallos de tramos:

- Se simula el fallo de cada segmento de la red y se quitan todos los corredores que pasan por él.
- Con L = 4 y presupuesto 900, el peor fallo deja sin servicio 10 de los 24 corredores y quita el 43,7 % del beneficio.
- En esa red hay un segmento que, si falla, deja aislado N08.

Corredor de reserva CE27:

- Mide 123,69 km, frente a 110,24 del CE18. Tiene más resistencia (2,73 frente a 1,18) y menos terreno favorable (66,49 % frente a 97,22 %). No comparte ningún tramo con el CE18.
- Su coste individual es 205,69. A la red con presupuesto 900 solo le sobran 6,55 unidades, así que no cabe sin más presupuesto.
- En los 361 fallos que dejan sin servicio el CE18, el CE27 mantiene la conexión N01–N04. En el peor de ellos, la pérdida de beneficio baja del 21,37 % al 20,17 % y el grado mínimo sube de 1 a 2.
- El peor fallo de toda la red no afecta al CE18, así que el CE27 no lo mejora.

## Contenido del repositorio

```text
notebooks/       Cuadernos con todo el análisis
informes/        Informe del trabajo y artículo de Wang et al. (2023)
presentacion/    Presentación web (reveal.js)
resultados/      Tablas, figuras, mapas y redes de los modelos
  escenario_oriental/   Salidas de una prueba anterior con 28 corredores
requirements.txt Dependencias de Python
```

Los cuadernos van numerados en el orden en que se ejecutan:

| Cuaderno | Qué hace |
|---|---|
| `01_exploracion_miteco_rediam` | Explora la cartografía del MITECO y de REDIAM y prueba varias formas de pasar el territorio a un grafo |
| `02_ampliacion_territorial_lince` | Elige las áreas críticas y define los 8 nodos, el ámbito, la superficie de resistencia, los 26 corredores y el CE27 |
| `03_analisis_carreteras` | Localiza los cruces con carreteras, calcula los costes, prueba tres juegos de coeficientes y exporta los mapas de la presentación |
| `04_optimizacion_corredores` | Resuelve los tres modelos, limita los corredores de resistencia alta, revisa los posibles pasos de fauna en las autovías, prueba la prohibición de cruces y compara el CE27 con el CE18 |
| `05_analisis_sensibilidad` | Estudia L de 1 a 5, el presupuesto, los puentes y nodos de articulación, la sensibilidad a los costes, los fallos de segmentos, los corredores y tramos prioritarios, la optimización lexicográfica y el CE27 como reserva |

El informe, en la carpeta `informes/`, tiene la revisión de la literatura, la formulación matemática de los tres modelos, los resultados y las conclusiones. El artículo de Wang et al. se distribuye con licencia CC BY-NC-ND 4.0.

## Instalación

Hace falta Python 3.10. En Windows:

```powershell
git clone https://github.com/luciacantos/optimizacion_corredores_ecologicos.git
cd optimizacion_corredores_ecologicos
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

Los cuadernos se pueden abrir con VS Code eligiendo el entorno `.venv`. Los modelos se resuelven con CBC, que se instala con PuLP.

## Datos

La carpeta `datos/` no está en el repositorio porque ocupa unos 8 GB. Para ejecutar los cuadernos hay que descargar la cartografía y guardarla con estos nombres en `datos/originales/`:

| Archivo | Contenido | Fuente |
|---|---|---|
| `area_critica_lince2024.gpkg` | Áreas críticas del lince en Andalucía, 2024 | REDIAM |
| `areas_criticas_fauna_clm.gpkg` | Áreas críticas de fauna en Castilla-La Mancha | Junta de Comunidades de Castilla-La Mancha |
| `corredores-prioritarios-dpc.zip` | Corredores ecológicos prioritarios | MITECO |
| `mfe_andalucia.zip` | Mapa Forestal de España, Andalucía | MITECO |
| `mfe_castillalamancha.zip` | Mapa Forestal de España, Castilla-La Mancha | MITECO |
| `carreteras/<provincia>/red_viaria.gpkg` | Red viaria de `ciudad real`, `cordoba`, `jaen` y `toledo` | IGN |

Para ejecutar los cuadernos 03, 04 y 05 hacen falta además `nodos_lince.gpkg`, `corredores_lince.gpkg` y `ambito_lince.gpkg` en `datos/procesados/`. El cuaderno 02 no los genera.

Las celdas del CE27 en los cuadernos 03 y 05 leen también dos archivos de `datos/procesados/escenario_oriental/`: `corredores_candidatos.gpkg` y `corredores_con_barreras.gpkg`. El segundo lo generaba un cuaderno que ya no está en el repositorio.

Las salidas están guardadas en los cuadernos y en `resultados/`, así que se pueden consultar sin ejecutar nada.

## Ver la presentación

La presentación carga mapas desde archivos, por lo que necesita un servidor local y conexión a internet:

```powershell
python -m http.server 8000 --directory presentacion
```

Después se abre <http://localhost:8000>. Con la tecla `S` aparecen las notas.

## Limitaciones

- Los costes son unidades hipotéticas, no euros.
- Las resistencias y el beneficio ecológico son aproximaciones hechas a partir del uso del suelo. No están validadas con datos de movimiento del lince.
- Los cruces con carreteras salen de la cartografía. En las tres ubicaciones de autovía parece haber estructuras que podrían servir de paso, pero no consta que los linces las usen.
- Las redes son óptimas entre los corredores candidatos calculados, no entre todos los trazados posibles.

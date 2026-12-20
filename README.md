# Optimización de corredores ecológicos para el lince ibérico

Trabajo final de la asignatura Optimización en Redes (Universidad Alfonso X el Sabio, 2026), de Lucía Cantos Burgos.

El proyecto busca qué corredores conviene construir para conectar ocho zonas de hábitat del lince ibérico entre Montes de Toledo y Sierra Morena. Los corredores candidatos salen de cartografía oficial y la red se elige con programación lineal entera mixta (MILP). El punto de partida es el modelo de Wang, Qin, Li y Önal (2023), "Optimal configuration of a wildlife corridor system", publicado en Global Ecology and Conservation.

## Cómo funciona

1. Se agrupan 13 áreas críticas oficiales del lince en 8 nodos.
2. Se divide el territorio en celdas de 250 m y a cada una se le da una resistencia según el uso del suelo: 1 si es bosque, 7 si es cultivo, 25 si es zona artificial y 40 si es agua, entre otros valores.
3. Con el algoritmo de Dijkstra se calcula el corredor de menor resistencia entre cada pareja de nodos.
4. Se cruzan los corredores con la red de carreteras y se les asigna un coste: 1 unidad por km, 3 por cruce con carretera convencional y 20 por cruce con autovía.
5. Se resuelven tres modelos de optimización y se estudia qué pasa si cambian los costes, el presupuesto o si falla algún tramo.

Los tres modelos obligan a que la red esté conectada y a que cada hábitat tenga al menos L corredores:

| Modelo | Objetivo |
|---|---|
| I | Coste mínimo, contando cada corredor por separado |
| II | Coste mínimo, contando una sola vez los tramos y cruces que comparten varios corredores |
| III | Beneficio ecológico máximo con un presupuesto limitado |

El beneficio de un corredor es su porcentaje de terreno favorable dividido entre su resistencia media.

## Dos escenarios

El escenario original tiene 26 corredores candidatos. En el escenario oriental se recortaron los nodos N02 y N04, se recalcularon las 28 parejas posibles y la conexión N01–N04 se llevó por el este, a través de una mancha de vegetación. Ese corredor es el CE27.

| | Original | Oriental |
|---|---|---|
| Corredores candidatos | 26 | 28 |
| Ubicaciones de cruce con autovía | 3 | 8 |
| Ubicaciones de cruce con carretera convencional | 71 | 148 |
| Coste mínimo con L = 3 (modelo II) | 387,82 | 761,61 |
| Coste mínimo con L = 4 (modelo II) | 650,22 | 1.195,99 |

## Resultados

- Contar una sola vez los tramos compartidos cambia la red elegida. Con L = 4, la red del modelo II tiene un coste físico un 18,9 % menor que la del modelo I en el escenario original y un 5,5 % menor en el oriental.
- El hábitat N08 es el más delicado. Si no se pueden usar los dos cruces de autovía que comparten más corredores, L = 4 es imposible con cualquier presupuesto en los dos escenarios.
- Tener muchas conexiones no hace que la red resista los fallos. En el escenario original, con L = 4 y presupuesto 900, perder un solo tramo deja sin servicio 10 de los 24 corredores y quita el 43,7 % del beneficio.
- El corredor oriental CE27 solo lo elige el modelo I. Obligar a usarlo en el modelo III reduce el beneficio entre un 8 % y un 23 %, según el presupuesto.
- En el escenario oriental, con L = 4, se puede exigir que la red siga conectada tras el fallo de cualquier tramo perdiendo entre un 0,07 % y un 2,6 % del beneficio.

## Contenido del repositorio

```text
notebooks/       Cuadernos con todo el análisis
presentacion/    Presentación web (reveal.js)
resultados/      Tablas, figuras, mapas y redes del escenario original
  escenario_oriental/   Lo mismo para el escenario oriental
requirements.txt Dependencias de Python
```

Los cuadernos van numerados en el orden en que se ejecutan:

| Cuaderno | Qué hace |
|---|---|
| `01_exploracion_miteco_rediam` | Explora la cartografía y prueba varias formas de pasar el territorio a un grafo |
| `02_ampliacion_territorial_lince` | Define los 8 nodos, el mapa de resistencia y los corredores candidatos |
| `03_analisis_carreteras` | Localiza los cruces con carreteras y calcula los costes |
| `04_optimizacion_corredores` | Resuelve los tres modelos |
| `05_analisis_sensibilidad` | Estudia el grado mínimo, el presupuesto, los costes y los fallos de tramos |

Los cuadernos 03, 04 y 05 tienen otra versión terminada en `_escenario_oriental`.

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

El cuaderno 02 solo exporta los datos del escenario oriental. Para volver a ejecutar los cuadernos 03, 04 y 05 del escenario original hacen falta además `nodos_lince.gpkg`, `corredores_lince.gpkg` y `ambito_lince.gpkg` en `datos/procesados/`. Las salidas de los dos escenarios están guardadas en los cuadernos y en `resultados/`, así que se pueden consultar sin ejecutar nada.

## Ver la presentación

La presentación carga mapas desde archivos, por lo que necesita un servidor local y conexión a internet:

```powershell
python -m http.server 8000 --directory presentacion
```

Después se abre <http://localhost:8000>. Con la tecla `S` aparecen las notas.

## Limitaciones

- Los costes son unidades hipotéticas, no euros.
- Las resistencias y el beneficio ecológico son aproximaciones hechas a partir del uso del suelo. No están validadas con datos de movimiento del lince.
- Los cruces con carreteras salen de la cartografía. No se ha comprobado sobre el terreno si hay pasos de fauna.
- Las redes son óptimas entre los corredores candidatos calculados, no entre todos los trazados posibles.

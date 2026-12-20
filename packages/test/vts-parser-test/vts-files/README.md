# Fixtures YAML del parser VTS

`plan-vts-parser-e2e.yaml` es el punto de entrada. Sus referencias llevan a tres tests (CLI, HTTP y Playwright), un contexto, grupos de pasos, expectativas y dos configuraciones de plugin. Los pasos cubren todas las acciones CLI, HTTP y Playwright declaradas por el parser, incluidos grupos anidados y las dos variantes de `scroll`.

Cada archivo YAML de esta carpeta contiene un único recurso: `VTSParser` lee los ficheros del directorio (no documentos múltiples ni subdirectorios) y clasifica cada recurso por su campo `type`.

## Compatibilidad con el esquema actual

Las definiciones de TypeScript y los esquemas de validación del parser difieren en algunos nombres/formatos. Para que este ejemplo pase el esquema actual y conserve las propiedades tipadas, los YAML incluyen:

- `testRefs` además de `testsRefs` en el plan.
- `constextRef` además de `contextRef` en cada test.
- `command` como una lista de argumentos en la acción `run-command`.
- `values` como lista en la acción `select`.

`dockerComposeFilePath` apunta a `../docker-compose.e2e.yaml` como referencia ilustrativa. El parser solo conserva esa ruta; no carga ni valida el Compose ni ejecuta los pasos o plugins.

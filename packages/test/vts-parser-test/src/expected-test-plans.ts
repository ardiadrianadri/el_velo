import {
    CLI_ACTIONS,
    EXECUTOR_TYPE,
    HTTP_ACTIONS,
    OPERATORS,
    PLAYWRIGHT_ACTIONS,
    type TestPlan,
    type StepGroupCli,
    type StepGroupHttp,
    type StepGroupPlaywright
} from '@el_velo/common';

const context = {
    id: 'context-local-e2e',
    description: 'Contexto local de ejemplo para los tests del plan.',
    dockerComposeFilePath: '../docker-compose.e2e.yaml'
};

const cliFilesGroup: StepGroupCli = {
    id: 'group-cli-files',
    description: 'Grupo CLI para operaciones de archivos.',
    executor: EXECUTOR_TYPE.CLI,
    steps: [
        {
            id: 'step-cli-write-file',
            description: 'Escribe un archivo temporal de ejemplo.',
            action: {
                type: CLI_ACTIONS.WRITE_FILE,
                filePath: '/tmp/vts-parser-e2e.txt',
                content: 'VTS parser e2e fixture'
            }
        },
        {
            id: 'step-cli-read-file',
            description: 'Lee el archivo temporal de ejemplo.',
            action: {
                type: CLI_ACTIONS.READ_FILE,
                filePath: '/tmp/vts-parser-e2e.txt'
            }
        }
    ]
};

const cliProcessGroup: StepGroupCli = {
    id: 'group-cli-process',
    description: 'Grupo CLI para comandos y procesos.',
    executor: EXECUTOR_TYPE.CLI,
    steps: [
        {
            id: 'step-cli-run-command',
            description: 'Consulta la versión de Node.js.',
            action: {
                type: CLI_ACTIONS.RUN_COMMAND,
                command: ['node', '--version']
            }
        },
        {
            id: 'step-cli-check-process',
            description: 'Comprueba el proceso de Node.js.',
            action: {
                type: CLI_ACTIONS.CHECK_PROCESS,
                processName: 'node'
            }
        }
    ]
};

const cliGroup: StepGroupCli = {
    id: 'group-cli-suite',
    description: 'Grupo CLI completo con subgrupos.',
    executor: EXECUTOR_TYPE.CLI,
    steps: [cliProcessGroup, cliFilesGroup]
};

const httpGroup: StepGroupHttp = {
    id: 'group-http-suite',
    description: 'Grupo HTTP con operaciones CRUD.',
    executor: EXECUTOR_TYPE.HTTP,
    steps: [
        {
            id: 'step-http-get',
            description: 'Obtiene el estado del servicio.',
            action: {
                type: HTTP_ACTIONS.GET,
                url: 'http://localhost:3000/api/health',
                headers: { accept: 'application/json' }
            }
        },
        {
            id: 'step-http-post',
            description: 'Crea un elemento de ejemplo.',
            action: {
                type: HTTP_ACTIONS.POST,
                url: 'http://localhost:3000/api/items',
                headers: { 'content-type': 'application/json' },
                body: { name: 'item de ejemplo', enabled: true }
            }
        },
        {
            id: 'step-http-put',
            description: 'Actualiza un elemento de ejemplo.',
            action: {
                type: HTTP_ACTIONS.PUT,
                url: 'http://localhost:3000/api/items/42',
                headers: { 'content-type': 'application/json' },
                body: { name: 'item actualizado', enabled: true }
            }
        },
        {
            id: 'step-http-delete',
            description: 'Elimina un elemento de ejemplo.',
            action: {
                type: HTTP_ACTIONS.DELETE,
                url: 'http://localhost:3000/api/items/42',
                headers: { accept: 'application/json' }
            }
        }
    ]
};

const browserNavigationGroup: StepGroupPlaywright = {
    id: 'group-browser-navigation',
    description: 'Grupo Playwright para navegación y espera.',
    executor: EXECUTOR_TYPE.PLAYWRIGHT,
    steps: [
        {
            id: 'step-browser-navigate',
            description: 'Abre la aplicación local.',
            action: {
                type: PLAYWRIGHT_ACTIONS.NAVIGATE,
                url: 'http://localhost:8080/'
            }
        },
        {
            id: 'step-browser-wait',
            description: 'Espera a que aparezca el mensaje de confirmación.',
            action: {
                type: PLAYWRIGHT_ACTIONS.WAIT,
                selector: '#success-message',
                timeout: 3000
            }
        }
    ]
};

const browserFormGroup: StepGroupPlaywright = {
    id: 'group-browser-form',
    description: 'Grupo Playwright para campos y controles.',
    executor: EXECUTOR_TYPE.PLAYWRIGHT,
    steps: [
        {
            id: 'step-browser-fill',
            description: 'Rellena el nombre del formulario.',
            action: {
                type: PLAYWRIGHT_ACTIONS.FILL,
                selector: '#name',
                value: 'El Velo'
            }
        },
        {
            id: 'step-browser-focus',
            description: 'Enfoca el campo del nombre.',
            action: {
                type: PLAYWRIGHT_ACTIONS.FOCUS,
                selector: '#name'
            }
        },
        {
            id: 'step-browser-press',
            description: 'Confirma el campo con Enter.',
            action: {
                type: PLAYWRIGHT_ACTIONS.PRESS,
                selector: '#name',
                key: 'Enter'
            }
        },
        {
            id: 'step-browser-click',
            description: 'Envía el formulario.',
            action: {
                type: PLAYWRIGHT_ACTIONS.CLICK,
                selector: 'button[type="submit"]'
            }
        },
        {
            id: 'step-browser-check',
            description: 'Marca la casilla de aceptación.',
            action: {
                type: PLAYWRIGHT_ACTIONS.CHECK,
                selector: '#accept-terms'
            }
        },
        {
            id: 'step-browser-uncheck',
            description: 'Desmarca la casilla opcional.',
            action: {
                type: PLAYWRIGHT_ACTIONS.UNCHECK,
                selector: '#newsletter'
            }
        },
        {
            id: 'step-browser-select',
            description: 'Selecciona los países de ejemplo.',
            action: {
                type: PLAYWRIGHT_ACTIONS.SELECT,
                selector: '#country',
                values: ['ES', 'FR']
            }
        }
    ]
};

const browserInteractionsGroup: StepGroupPlaywright = {
    id: 'group-browser-interactions',
    description: 'Grupo Playwright para interacciones avanzadas.',
    executor: EXECUTOR_TYPE.PLAYWRIGHT,
    steps: [
        {
            id: 'step-browser-hover',
            description: 'Pasa el cursor por el menú.',
            action: {
                type: PLAYWRIGHT_ACTIONS.HOVER,
                selector: 'nav a'
            }
        },
        {
            id: 'step-browser-upload',
            description: 'Adjunta un archivo de ejemplo.',
            action: {
                type: PLAYWRIGHT_ACTIONS.UPLOAD,
                selector: 'input[type="file"]',
                filePaths: ['/tmp/vts-parser-upload.txt']
            }
        },
        {
            id: 'step-browser-drag-and-drop',
            description: 'Arrastra una tarjeta a la columna de destino.',
            action: {
                type: PLAYWRIGHT_ACTIONS.DRAG_AND_DROP,
                sourceSelector: '#card-1',
                targetSelector: '#column-done'
            }
        },
        {
            id: 'step-browser-scroll-selector',
            description: 'Desplaza hasta la lista de resultados.',
            action: {
                type: PLAYWRIGHT_ACTIONS.SCROLL,
                selector: '#results'
            }
        },
        {
            id: 'step-browser-scroll-coordinates',
            description: 'Desplaza la página a unas coordenadas.',
            action: {
                type: PLAYWRIGHT_ACTIONS.SCROLL,
                x: 0,
                y: 640
            }
        }
    ]
};

const browserGroup: StepGroupPlaywright = {
    id: 'group-browser-suite',
    description: 'Grupo Playwright completo con subgrupos.',
    executor: EXECUTOR_TYPE.PLAYWRIGHT,
    steps: [browserNavigationGroup, browserFormGroup, browserInteractionsGroup]
};

export const expectedTestPlans: TestPlan[] = [
    {
        id: 'plan-vts-parser-e2e',
        description: 'Plan completo de ejemplo para recorrer el parser VTS de extremo a extremo.',
        tags: ['e2e', 'parser', 'example'],
        tests: [
            {
                id: 'test-cli',
                description: 'Smoke test de acciones CLI.',
                tags: ['cli', 'smoke'],
                steps: cliGroup,
                context,
                expectations: [
                    {
                        id: 'expectation-cli-exists',
                        description: 'El proceso informa de un código de salida.',
                        property: 'payload.exitCode',
                        operator: OPERATORS.EXISTS
                    },
                    {
                        id: 'expectation-cli-output-not-empty',
                        description: 'La salida estándar contiene texto.',
                        property: 'payload.stdout',
                        operator: OPERATORS.IS_NOT_EMPTY
                    }
                ]
            },
            {
                id: 'test-http',
                description: 'Smoke test de acciones HTTP.',
                tags: ['http', 'smoke'],
                steps: httpGroup,
                context,
                expectations: [
                    {
                        id: 'expectation-http-status-equals',
                        description: 'La respuesta HTTP es correcta.',
                        property: 'payload.status',
                        operator: OPERATORS.EQUALS,
                        expected: 200
                    },
                    {
                        id: 'expectation-http-status-not-equals',
                        description: 'La respuesta no es un error de cliente conocido.',
                        property: 'payload.status',
                        operator: OPERATORS.NOT_EQUALS,
                        expected: 404
                    },
                    {
                        id: 'expectation-http-status-greater-than',
                        description: 'El código de estado es positivo.',
                        property: 'payload.status',
                        operator: OPERATORS.GREATER_THAN,
                        expected: 0
                    },
                    {
                        id: 'expectation-http-status-less-than',
                        description: 'El código de estado es menor que 500.',
                        property: 'payload.status',
                        operator: OPERATORS.LESS_THAN,
                        expected: 500
                    },
                    {
                        id: 'expectation-http-content-type-matches',
                        description: 'La respuesta usa JSON.',
                        property: 'payload.headers.content-type',
                        operator: OPERATORS.MATCHES,
                        expected: '^application/json'
                    }
                ]
            },
            {
                id: 'test-browser',
                description: 'Smoke test de acciones Playwright.',
                tags: ['browser', 'playwright', 'smoke'],
                steps: browserGroup,
                context,
                expectations: [
                    {
                        id: 'expectation-browser-title-contains',
                        description: 'El título incluye el nombre de la aplicación.',
                        property: 'payload.title',
                        operator: OPERATORS.CONTAINS,
                        expected: 'El Velo'
                    },
                    {
                        id: 'expectation-browser-body-not-contains',
                        description: 'La página no muestra un error.',
                        property: 'payload.body',
                        operator: OPERATORS.NOT_CONTAINS,
                        expected: 'error'
                    },
                    {
                        id: 'expectation-browser-errors-empty',
                        description: 'No se registraron errores de página.',
                        property: 'payload.errors',
                        operator: OPERATORS.IS_EMPTY
                    },
                    {
                        id: 'expectation-browser-exception-not-exists',
                        description: 'No hay una excepción asociada al test.',
                        property: 'payload.exception',
                        operator: OPERATORS.NOT_EXISTS
                    }
                ]
            }
        ],
        plugins: {
            beforeRun: [
                {
                    package: '@el_velo/example-audit-plugin',
                    enabled: true,
                    options: {
                        includeSteps: true,
                        labels: ['e2e', 'parser']
                    }
                }
            ],
            beforeTest: [
                {
                    package: '@el_velo/example-observability-plugin',
                    enabled: false,
                    options: {
                        mode: 'compact',
                        redactHeaders: ['authorization']
                    }
                }
            ],
            afterTest: [
                {
                    package: '@el_velo/example-observability-plugin',
                    enabled: false,
                    options: {
                        mode: 'compact',
                        redactHeaders: ['authorization']
                    }
                }
            ],
            afterRun: [
                {
                    package: '@el_velo/example-audit-plugin',
                    enabled: true,
                    options: {
                        includeSteps: true,
                        labels: ['e2e', 'parser']
                    }
                }
            ]
        }
    }
];

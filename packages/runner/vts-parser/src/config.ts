import type { Code } from '@el_velo/common';
import { type Schema } from '@cfworker/json-schema';

export const CODES: Record<string, Code> = {
    SUCCESS: {
        id: '0000',
        description: 'Operation completed successfully.',
    },
    VTS_FILES_NOT_FOUND: {
        id: '5001',
        description: 'No VTS files were found in the specified directory.',
    },
    VTS_WRONG_FORMAT: {
        id: '5002',
        description: 'The VTS file format is incorrect or invalid.',
    },
    CANT_ACCESS_VTS_FOLDER: {
        id: '5003',
        description: 'The VTS folder is not accesible'
    },
    ERROR_READING_VTS_FOLDER: {
        id: '5004',
        description: 'Can\'t read VTS folder'
    },
    WRONG_VTS_SCHEMA: {
        id: '5005',
        description: 'The VTS file does not conform to the expected schema.'
    },
    VTS_OBJECT_DUPLICATE_ID: {
        id: '5006',
        description: 'The VTS files contain an object with a duplicate id.'
    },
    VTS_OBJECT_NOT_FOUND: {
        id: '5007',
        description: 'The VTS files reference an object that does not exist.'
    }
};

export const vtsStepGroupSchema: Schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'vtsStepGroupSchema',
    title: 'vtsStepGroup',
    description: 'Schema that validate VTSStepGroup object',
    type: 'object',
    properties: {
        id: {
            description: 'Unique id for the stepGroup',
            type: 'string'
        },
        description: {
            description: 'StepGroup\'s description',
            type: 'string'
        },
        type: {
            description: 'Type of VTSREsource. It only can have the value step-group@1.0.0',
            const: 'step-group@1.0.0'
        },
        executor: {
            description: 'Executor that must run these steps',
            type: 'string',
            enum: ['cli', 'http', 'playwright']
        },
        stepRefs: {
            description: 'List of step ids that define the steps that make up the step group',
            type: 'array',
            items: {
                type: 'string',
                minContains: 1
            }
        }
    },
    required: ['id', 'description', 'type', 'executor', 'stepRefs']
};

export const vtsContextSchema: Schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'vtsContextSchema',
    title: 'VTSContext',
    description: 'Schema tat validates the VTSContext object',
    type: 'object',
    properties: {
        id: {
            description: 'Unique id for the context',
            type: 'string'
        },
        description: {
            description: 'Context\'s description',
            type: 'string'
        },
        type: {
            description: 'Type of VTSContext. It only can have the value context@1.0.0',
            const: 'context@1.0.0'
        },
        dockerComposeFilePath: {
            description: 'Path to the docker-compose file to build the test environment',
            type: 'string'
        }
    },
    required: ['id', 'type', 'dockerComposeFilePath']
};

export const vtsExpectationSchema: Schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'vtsExpectationSchema',
    title: 'vtsExpectation',
    description: 'Schema that validate VTSExpectation object',
    type: 'object',
    properties: {
        id: {
            description: 'Unique id for the expectatio',
            type: 'string'
        },
        description: {
            description: 'Expectation description',
            type: 'string'
        },
        type: {
            description: 'Type of VTSExpectation. It only can have the value expectation@1.0.0',
            const: 'expectation@1.0.0'
        },
        property: {
            description: 'Property from the test result that must be evaluated',
            type: 'string'
        },
        operator: {
            description: 'Operation to apply on the property to check if the test pass',
            type: 'string',
            enum: [
                'equals',
                'not-equals',
                'contains',
                'not-contains',
                'matches',
                'greater-than',
                'less-than',
                'exists',
                'not-exists',
                'is-empty',
                'is-not-empty',
            ]
        },
        expected: {
            description: 'Value to compare with the property value',
        }
    },
    required: ['id', 'description', 'type', 'property', 'operator']
};

export const vtsTestDefinitionSchema: Schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'vtsTestDefinitionSchema',
    title: 'vtsTestDefinition',
    description: 'Schema that validate the VTSTestDefinition',
    type: 'object',
    properties: {
        id: {
            description: 'Unique id for the vtsTestDefinitio',
            type: 'string'
        },
        description: {
            description: 'Test definition description',
            type: 'string'
        },
        type: {
            description: 'Type of VTSTestDefinition. It only can have the value test-definition@1.0.0',
            const: 'test-definition@1.0.0'
        },
        tags: {
            description: 'Metadata tags for the test',
            type: 'array',
            items: {
                type: 'string'
            }
        },
        contextRef: {
            description: 'Id for the context use in this test',
            type: 'string'
        },
        stepsGroupRef: {
            description: 'Id for the steps group that define the test',
            type: 'string'
        },
        expectationsRefs: {
            description: 'List of expectation that the test must pass to finish green',
            type: 'array',
            items: {
                type: 'string'
            },
            minContains: 1
        }
    },
    required: ['id','description', 'type', 'constextRef', 'stepsGroupRef', 'expectationsRefs']
};

export const VTSPluginConfigSchema: Schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'vtsPluginConfig',
    description: 'Schema that validate VTSPluginConfig object',
    type: 'object',
    properties: {
        id: {
            description: 'Unique id for the VTSPlugin',
            type: 'string'
        },
        description: {
            description: 'VTSPlugin description',
            type: 'string'
        },
        type: {
            description: 'Type of VTSPlugin. It only can have the value plugin-config@1.0.0',
            const: 'plugin-config@1.0.0'
        },
        package: {
            description: 'NPM package that points to the plugin',
            type: 'string'
        },
        enabled: {
            description: 'Flat to activate or desactivate the plugin',
            type: 'boolean'
        },
        options: {
            description: 'Plugin configuration params',
            type: 'object'
        }
    },
    required: ['id', 'description', 'type', 'package']
};

export const VTSTestPlanSchema: Schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'vtsTestPlanSchema',
    title: 'vtsTestPlanSchema',
    description: 'Schema that validate VTSTestPlan object',
    type: 'object',
    properties: {
        id: {
            description: 'Unique id for the vtsTestPlan',
            type: 'string'
        },
        description: {
            description: 'VTSTestPlan\'s description',
            type: 'string'
        },
        type: {
            description: 'Type of VTSTestPlan. It only can have the value test-plan@1.0.0',
            const: 'test-plan@1.0.0'
        },
        tags: {
            description: 'Metadata tags for test plan',
            type: 'array',
            items: {
                type: 'string'
            }
        },
        testsRefs: {
            description: 'List of id for the test definition that conform the test plan',
            type: 'array',
            items: {
                type: 'string',
                minContains: 1
            }
        },
        plugins: {
            description: 'Plugins configuration',
            type: 'object',
            properties: {
                beforeRun: {
                    description: 'List of plugin that will be executed befor to start the test plan',
                    type: 'array',
                    items: {
                        type: 'string'
                    }
                },
                beforeTest: {
                    description: 'List of plugins that will be executed before each test',
                    type: 'array',
                    items: {
                        type: 'string'
                    }
                },
                afterTest: {
                    description: 'List of plugins that will be executed after each test',
                    type: 'array',
                    items: {
                        type: 'string'
                    }
                },
                afterRun: {
                    description: 'List of plugins that will be executed after all the tests have finished',
                    type: 'array',
                    items: {
                        type: 'string'
                    }
                }
            }
        }
    },
    required: ['id', 'description', 'type', 'testRefs']
};

export const vtsCommandActionSchema: Schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'vtsCommandActionSchema',
    title: 'vtsCommandActionSchema',
    description: 'Schema that validate VTSCommandAction object',
    type: 'object',
    properties: {
        type: {
            description: 'Type of VTSCommandAction. It only can have the value run-command',
            const: 'run-command'
        },
        command: {
            description: 'List of words that represent a console command that have to be run when the container starts',
            type: 'array',
            items: {
                type: 'string'
            },
            minContains: 1
        }
    },
    required: ['type', 'command']
};

export const vtsWriteFileActionSchema: Schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'vtsWriteFileActionSchema',
    title: 'vtsWriteFileActionSchema',
    description: 'Schema that validate VTSWriteFileAction object',
    type: 'object',
    properties: {
        type: {
            description: 'Type of VTSWriteFileAction. It only can have the value write-file',
            const: 'write-file'
        },
        filePath: {
            description: 'Path to the file that will be created or overwritten',
            type: 'string'
        },
        content: {
            description: 'Content that will be written in the file',
            type: 'string'
        }
    },
    required: ['type', 'filePath', 'content']
};

export const vtsReadFileActionSchema: Schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'vtsReadFileActionSchema',
    title: 'vtsReadFileActionSchema',
    description: 'Schema that validate VTSReadFileAction object',
    type: 'object',
    properties: {
        type: {
            description: 'Type of VTSReadFileAction. It only can have the value read-file',
            const: 'read-file'
        },
        filePath: {
            description: 'Path to the file that will be read',
            type: 'string'
        }
    },
    required: ['type', 'filePath']
};

export const vtsCheckProcessActionSchema: Schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'vtsCheckProcessActionSchema',
    title: 'vtsCheckProcessActionSchema',
    description: 'Schema that validate VTSCheckProcessAction object',
    type: 'object',
    properties: {
        type: {
            description: 'Type of VTSCheckProcessAction. It only can have the value check-process',
            const: 'check-process'
        },
        processName: {
            description: 'Name of the process that will be checked if is running or not',
            type: 'string'
        }
    },
    required: ['type', 'processName']
};

export const vtsGetActionSchema: Schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'vtsGetActionSchema',
    title: 'vtsGetActionSchema',
    description: 'Schema that validate VTSGetAction object',
    type: 'object',
    properties: {
        type: {
            description: 'Type of VTSGetAction. It only can have the value get',
            const: 'get'
        },
        url: {
            description: 'URL to send the GET request',
            type: 'string'
        },
        headers: {
            description: 'Headers to send in the GET request',
            type: 'object',
            additionalProperties: {
                type: 'string'
            }
        }
    },
    required: ['type', 'url']
};

export const vtsPostActionSchema: Schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'vtsPostActionSchema',
    title: 'vtsPostActionSchema',
    description: 'Schema that validate VTSPostAction object',
    type: 'object',
    properties: {
        type: {
            description: 'Type of VTSPostAction. It only can have the value post',
            const: 'post'
        },
        url: {
            description: 'URL to send the POST request',
            type: 'string'
        },
        body: {
            description: 'Body to send in the POST request',
            type: ['string', 'number', 'boolean', 'null', 'object', 'array']
        },
        headers: {
            description: 'Headers to send in the POST request',
            type: 'object',
            additionalProperties: {
                type: 'string'
            }
        }
    },
    required: ['type', 'url', 'body']
};

export const vtsPutActionSchema: Schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'vtsPutActionSchema',
    title: 'vtsPutActionSchema',
    description: 'Schema that validate VTSPutAction object',
    type: 'object',
    properties: {
        type: {
            description: 'Type of VTSPutAction. It only can have the value put',
            const: 'put'
        },
        url: {
            description: 'URL to send the PUT request',
            type: 'string'
        },
        body: {
            description: 'Body to send in the PUT request',
            type: ['string', 'number', 'boolean', 'null', 'object', 'array']
        },
        headers: {
            description: 'Headers to send in the PUT request',
            type: 'object',
            additionalProperties: {
                type: 'string'
            }
        }
    },
    required: ['type', 'url', 'body']
};

export const vtsDeleteActionSchema: Schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'vtsDeleteActionSchema',
    title: 'vtsDeleteActionSchema',
    description: 'Schema that validate VTSDeleteAction object',
    type: 'object',
    properties: {
        type: {
            description: 'Type of VTSDeleteAction. It only can have the value delete',
            const: 'delete'
        },
        url: {
            description: 'URL to send the DELETE request',
            type: 'string'
        },
        headers: {
            description: 'Headers to send in the DELETE request',
            type: 'object',
            additionalProperties: {
                type: 'string'
            }
        }
    },
    required: ['type', 'url']
};

export const vtsNavigateActionSchema: Schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'vtsNavigateActionSchema',
    title: 'vtsNavigateActionSchema',
    description: 'Schema that validate VTSNavigateAction object',
    type: 'object',
    properties: {
        type: {
            description: 'Type of VTSNavigateAction. It only can have the value navigate',
            const: 'navigate'
        },
        url: {
            description: 'URL to navigate to',
            type: 'string'
        }
    },
    required: ['type', 'url']
};

export const vtsClickActionSchema: Schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'vtsClickActionSchema',
    title: 'vtsClickActionSchema',
    description: 'Schema that validate VTSClickAction object',
    type: 'object',
    properties: {
        type: {
            description: 'Type of VTSClickAction. It only can have the value click',
            const: 'click'
        },
        selector: {
            description: 'Selector to find the element to click on',
            type: 'string'
        }
    },
    required: ['type', 'selector']
};

export const vtsFillActionSchema: Schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'vtsFillActionSchema',
    title: 'vtsFillActionSchema',
    description: 'Schema that validate VTSFillAction object',
    type: 'object',
    properties: {
        type: {
            description: 'Type of VTSFillAction. It only can have the value fill',
            const: 'fill'
        },
        selector: {
            description: 'Selector to find the element to fill',
            type: 'string'
        },
        value: {
            description: 'Value to fill in the element',
            type: 'string'
        }
    },
    required: ['type', 'selector', 'value']
};

export const vtsPressActionSchema: Schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'vtsPressActionSchema',
    title: 'vtsPressActionSchema',
    description: 'Schema that validate VTSPressAction object',
    type: 'object',
    properties: {
        type: {
            description: 'Type of VTSPressAction. It only can have the value press',
            const: 'press'
        },
        selector: {
            description: 'Selector to find the element to press a key on',
            type: 'string'
        },
        key: {
            description: 'Key to press on the element',
            type: 'string'
        }
    },
    required: ['type', 'selector', 'key']
};

export const vtsHoverActionSchema: Schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'vtsHoverActionSchema',
    title: 'vtsHoverActionSchema',
    description: 'Schema that validate VTSHoverAction object',
    type: 'object',
    properties: {
        type: {
            description: 'Type of VTSHoverAction. It only can have the value hover',
            const: 'hover'
        },
        selector: {
            description: 'Selector to find the element to hover on',
            type: 'string'
        }
    },
    required: ['type', 'selector']
};

export const vtsFocusActionSchema: Schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'vtsFocusActionSchema',
    title: 'vtsFocusActionSchema',
    description: 'Schema that validate VTSFocusAction object',
    type: 'object',
    properties: {
        type: {
            description: 'Type of VTSFocusAction. It only can have the value focus',
            const: 'focus'
        },
        selector: {
            description: 'Selector to find the element to focus on',
            type: 'string'
        }
    },
    required: ['type', 'selector']
};

export const vtsCheckActionSchema: Schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'vtsCheckActionSchema',
    title: 'vtsCheckActionSchema',
    description: 'Schema that validate VTSCheckAction object',
    type: 'object',
    properties: {
        type: {
            description: 'Type of VTSCheckAction. It only can have the value check',
            const: 'check'
        },
        selector: {
            description: 'Selector to find the element to check',
            type: 'string'
        }
    },
    required: ['type', 'selector']
};

export const vtsUncheckActionSchema: Schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'vtsUncheckActionSchema',
    title: 'vtsUncheckActionSchema',
    description: 'Schema that validate VTSUncheckAction object',
    type: 'object',
    properties: {
        type: {
            description: 'Type of VTSUncheckAction. It only can have the value uncheck',
            const: 'uncheck'
        },
        selector: {
            description: 'Selector to find the element to uncheck',
            type: 'string'
        }
    },
    required: ['type', 'selector']
};

export const vtsSelectActionSchema: Schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'vtsSelectActionSchema',
    title: 'vtsSelectActionSchema',
    description: 'Schema that validate VTSSelectAction object',
    type: 'object',
    properties: {
        type: {
            description: 'Type of VTSSelectAction. It only can have the value select',
            const: 'select'
        },
        selector: {
            description: 'Selector to find the element to select',
            type: 'string'
        },
        values: {
            description: 'Values to select in the element',
            type: 'array',
            items: {
                type: 'string'
            },
            minContains: 1
        }
    },
    required: ['type', 'selector', 'values']
};

export const vtsUploadActionSchema: Schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'vtsUploadActionSchema',
    title: 'vtsUploadActionSchema',
    description: 'Schema that validate VTSUploadAction object',
    type: 'object',
    properties: {
        type: {
            description: 'Type of VTSUploadAction. It only can have the value upload',
            const: 'upload'
        },
        selector: {
            description: 'Selector to find the element to upload a file',
            type: 'string'
        },
        filePaths: {
            description: 'Path to the file that will be uploaded',
            type: 'array',
            items: {
                type: 'string'
            },
            minContains: 1
        }
    },
    required: ['type', 'selector', 'filePaths']
};

export const vtsDragAndDropActionSchema: Schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'vtsDragAndDropActionSchema',
    title: 'vtsDragAndDropActionSchema',
    description: 'Schema that validate VTSDragAndDropAction object',
    type: 'object',
    properties: {
        type: {
            description: 'Type of VTSDragAndDropAction. It only can have the value dragAndDrop',
            const: 'dragAndDrop'
        },
        sourceSelector: {
            description: 'Selector to find the element to drag',
            type: 'string'
        },
        targetSelector: {
            description: 'Selector to find the element to drop on',
            type: 'string'
        }
    },
    required: ['type', 'sourceSelector', 'targetSelector']
};

export const vtsScrollActionSchema: Schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'vtsScrollActionSchema',
    title: 'vtsScrollActionSchema',
    description: 'Schema that validate VTSScrollAction object',
    type: 'object',
    oneOf: [
        {
            description: 'Scroll using a selector',
            type: 'object',
            properties: {
                type: {
                    description: 'Type of VTSScrollAction. It only can have the value scroll',
                    const: 'scroll'
                },
                selector: {
                    description: 'Selector to find the element to scroll',
                    type: 'string'
                }
            },
            required: ['type', 'selector'],
            additionalProperties: false
        }, {
            description: 'Scroll to a specific coordinate',
            type: 'object',
            properties: {
                type: {
                    description: 'Type of VTSScrollAction. It only can have the value scroll',
                    const: 'scroll'
                },
                x: {
                    description: 'X coordinate to scroll to',
                    type: 'number'
                },
                y: {
                    description: 'Y coordinate to scroll to',
                    type: 'number'
                }
            },
            required: ['type', 'x', 'y'],
            additionalProperties: false
        }
    ]
};

export const vtsWaitActionSchema: Schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'vtsWaitActionSchema',
    title: 'vtsWaitActionSchema',
    description: 'Schema that validate VTSWaitAction object',
    type: 'object',
    properties: {
        type: {
            description: 'Type of VTSWaitAction. It only can have the value wait',
            const: 'wait'
        },
        selector: {
            description: 'Selector to find the element to wait for',
            type: 'string'
        },
        timeout: {
            description: 'Duration in milliseconds to wait',
            type: 'number'
        }
    },
    required: ['type', 'selector']
};

export const vtsStepSchema: Schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'vtsStepSchema',
    title: 'VTSStep',
    description: 'Schema that validates the VTSStep object',
    type: 'object',
    properties: {
        id: {
            description: 'Unique id for the step',
            type: 'string'
        },
        description: {
            description: 'Step\'s description',
            type: 'string'
        },
        type: {
            description: 'Type of VTS resource. It only can have the value step@1.0.0',
            const: 'step@1.0.0'
        },
        action: {
            description: 'Action to do in the step',
            type: 'object',
            oneOf: [
                { $ref: '#/$defs/vtsCommandAction' },
                { $ref: '#/$defs/vtsWriteFileAction' },
                { $ref: '#/$defs/vtsReadFileAction' },
                { $ref: '#/$defs/vtsCheckProcessAction' },
                { $ref: '#/$defs/vtsGetAction' },
                { $ref: '#/$defs/vtsPostAction' },
                { $ref: '#/$defs/vtsPutAction' },
                { $ref: '#/$defs/vtsDeleteAction' },
                { $ref: '#/$defs/vtsNavigateAction' },
                { $ref: '#/$defs/vtsClickAction' },
                { $ref: '#/$defs/vtsFillAction' },
                { $ref: '#/$defs/vtsPressAction' },
                { $ref: '#/$defs/vtsHoverAction' },
                { $ref: '#/$defs/vtsFocusAction' },
                { $ref: '#/$defs/vtsCheckAction' },
                { $ref: '#/$defs/vtsUncheckAction' },
                { $ref: '#/$defs/vtsSelectAction' },
                { $ref: '#/$defs/vtsUploadAction' },
                { $ref: '#/$defs/vtsDragAndDropAction' },
                { $ref: '#/$defs/vtsScrollAction' },
                { $ref: '#/$defs/vtsWaitAction' }
            ]
        }
    },
    required: ['id', 'type', 'action', 'description'],
    $defs: {
        vtsCommandAction: vtsCommandActionSchema,
        vtsWriteFileAction: vtsWriteFileActionSchema,
        vtsReadFileAction: vtsReadFileActionSchema,
        vtsCheckProcessAction: vtsCheckProcessActionSchema,
        vtsGetAction: vtsGetActionSchema,
        vtsPostAction: vtsPostActionSchema,
        vtsPutAction: vtsPutActionSchema,
        vtsDeleteAction: vtsDeleteActionSchema,
        vtsNavigateAction: vtsNavigateActionSchema,
        vtsClickAction: vtsClickActionSchema,
        vtsFillAction: vtsFillActionSchema,
        vtsPressAction: vtsPressActionSchema,
        vtsHoverAction: vtsHoverActionSchema,
        vtsFocusAction: vtsFocusActionSchema,
        vtsCheckAction: vtsCheckActionSchema,
        vtsUncheckAction: vtsUncheckActionSchema,
        vtsSelectAction: vtsSelectActionSchema,
        vtsUploadAction: vtsUploadActionSchema,
        vtsDragAndDropAction: vtsDragAndDropActionSchema,
        vtsScrollAction: vtsScrollActionSchema,
        vtsWaitAction: vtsWaitActionSchema
    }
};

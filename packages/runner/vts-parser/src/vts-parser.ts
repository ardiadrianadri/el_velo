import type {
    StepCli,
    StepHttp,
    StepPlaywright,
    StepGroupCli,
    StepGroupHttp,
    StepGroupPlaywright,
    VTSCliStep,
    VTSCommandAction,
    VTSWriteFileAction,
    VTSReadFileAction,
    VTSCheckProcessAction,
    VTSHttpStep,
    VTSGetAction,
    VTSPostAction,
    VTSPutAction,
    VTSDeleteAction,
    VTSPlaywrightStep,
    VTSNavigateAction,
    VTSClickAction,
    VTSFillAction,
    VTSPressAction,
    VTSHoverAction,
    VTSFocusAction,
    VTSCheckAction,
    VTSUncheckAction,
    VTSSelectAction,
    VTSUploadAction,
    VTSDragAndDropAction,
    VTSSCrollAction,
    VTSWaitAction,
    StepsGroup,
    CliAction,
    PlaywrightAction,
    Context,
    Expectation,
    TestDefinition,
    VeloPluginConfig,
    TestPlan
} from '@el_velo/common';
import { 
    Logger,
    VeloError,
    CLI_ACTIONS,
    HTTP_ACTIONS,
    PLAYWRIGHT_ACTIONS,
    type VTSTestDefinition,
    type VTSPluginConfig,
    type VTSTestPlan,
    type VTSExpectation,
    type VTSContext,
    type VTSStepGroup,
    type VTSStep,
    type VTSResource,
    VTS_RESOURCE_TYPES,
    EXECUTOR_TYPE,
    OPERATORS
} from '@el_velo/common';
import { stat, readdir, access, constants, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { load } from'js-yaml';
import { Validator } from '@cfworker/json-schema';

import {
    CODES, 
    vtsCheckActionSchema, 
    vtsCheckProcessActionSchema, 
    vtsClickActionSchema, 
    vtsCommandActionSchema, 
    vtsContextSchema, 
    vtsDeleteActionSchema, 
    vtsDragAndDropActionSchema, 
    vtsExpectationSchema, 
    vtsFillActionSchema, 
    vtsFocusActionSchema, 
    vtsGetActionSchema, 
    vtsHoverActionSchema, 
    vtsNavigateActionSchema, 
    VTSPluginConfigSchema, 
    vtsPostActionSchema, 
    vtsPressActionSchema, 
    vtsPutActionSchema, 
    vtsReadFileActionSchema, 
    vtsScrollActionSchema, 
    vtsSelectActionSchema, 
    vtsStepGroupSchema, 
    vtsStepSchema, 
    vtsTestDefinitionSchema, 
    VTSTestPlanSchema, 
    vtsUncheckActionSchema, 
    vtsUploadActionSchema, 
    vtsWaitActionSchema, 
    vtsWriteFileActionSchema
} from './config.js';


type ParsedStep = StepCli | StepHttp | StepPlaywright;
type ResolvedStepReference =
    | { kind: 'step'; step: ParsedStep }
    | { kind: 'group'; group: StepsGroup };

export class VTSParser {
    private fullVTSFolder = '';
    private vtsTestPlans: VTSTestPlan[] = [];
    private vtsPluginConfigs: VTSPluginConfig[] = [];
    private vtsTestDefinitions: VTSTestDefinition[] = [];
    private vtsExpectations: VTSExpectation[] = [];
    private vtsContexts: VTSContext[] = [];
    private vtsStepGroups: VTSStepGroup[] = [];
    private vtsSteps: VTSStep[] = [];
    private vtsClassifier = {
        [VTS_RESOURCE_TYPES.TEST_PLAN]: (resource: VTSResource): void => {
            const methodName = 'classifyVTSTestPlan';
            this.logger.debug(VTSParser.name, methodName, `Classifying resource with id ${resource.id} as VTSTestPlan`);
            const validator = new Validator(VTSTestPlanSchema);
            const validationResult = validator.validate(resource);
            if (!validationResult.valid) {
                const error = new VeloError(CODES.WRONG_VTS_SCHEMA, `The resource with id ${resource.id} is not a valid VTSTestPlan`);
                this.logger.error(VTSParser.name, methodName, error);
                throw error;
            }

            this.vtsTestPlans.push(resource as VTSTestPlan);
        },
        [VTS_RESOURCE_TYPES.PLUGIN_CONFIG]: (resource: VTSResource): void => {
            const methodName = 'classifyVTSPluginConfig';
            this.logger.debug(VTSParser.name, methodName, `Classifying resource with id ${resource.id} as VTSPluginConfig`);
            const validator = new Validator(VTSPluginConfigSchema);
            const validationResult = validator.validate(resource);
            if (!validationResult.valid) {
                const error = new VeloError(CODES.WRONG_VTS_SCHEMA, `The resource with id ${resource.id} is not a valid VTSPluginConfig`);
                this.logger.error(VTSParser.name, methodName, error);
                throw error;
            }
            this.vtsPluginConfigs.push(resource as VTSPluginConfig);
        },
        [VTS_RESOURCE_TYPES.TEST_DEFINITION]: (resource: VTSResource): void => {
            const methodName = 'classifyVTSTestDefinition';
            this.logger.debug(VTSParser.name, methodName, `Classifying resource with id ${resource.id} as VTSTestDefinition`);
            const validator = new Validator(vtsTestDefinitionSchema);
            const validationResult = validator.validate(resource);
            if (!validationResult.valid) {
                const error = new VeloError(CODES.WRONG_VTS_SCHEMA, `The resource with id ${resource.id} is not a valid VTSTestDefinition`);
                this.logger.error(VTSParser.name, methodName, error);
                throw error;
            }
            this.vtsTestDefinitions.push(resource as VTSTestDefinition);
        },
        [VTS_RESOURCE_TYPES.EXPECTATION]: (resource: VTSResource): void => {
            const methodName = 'classifyVTSExpectation';
            this.logger.debug(VTSParser.name, methodName, `Classifying resource with id ${resource.id} as VTSExpectation`);
            const validator = new Validator(vtsExpectationSchema);
            const validationResult = validator.validate(resource);
            if (!validationResult.valid) {
                const error = new VeloError(CODES.WRONG_VTS_SCHEMA, `The resource with id ${resource.id} is not a valid VTSExpectation`);
                this.logger.error(VTSParser.name, methodName, error);
                throw error;
            }
            this.vtsExpectations.push(resource as VTSExpectation);
        },
        [VTS_RESOURCE_TYPES.CONTEXT]: (resource: VTSResource): void => {
            const methodName = 'classifyVTSContext';
            this.logger.debug(VTSParser.name, methodName, `Classifying resource with id ${resource.id} as VTSContext`);
            const validator = new Validator(vtsContextSchema);
            const validationResult = validator.validate(resource);
            if (!validationResult.valid) {
                const error = new VeloError(CODES.WRONG_VTS_SCHEMA, `The resource with id ${resource.id} is not a valid VTSContext`);
                this.logger.error(VTSParser.name, methodName, error);
                throw error;
            }
            this.vtsContexts.push(resource as VTSContext);
        },
        [VTS_RESOURCE_TYPES.STEP_GROUP]: (resource: VTSResource): void => {
            const methodName = 'classifyVTSStepGroup';
            this.logger.debug(VTSParser.name, methodName, `Classifying resource with id ${resource.id} as VTSStepGroup`);
            const validator = new Validator(vtsStepGroupSchema);
            const validationResult = validator.validate(resource);
            if (!validationResult.valid) {
                const error = new VeloError(CODES.WRONG_VTS_SCHEMA, `The resource with id ${resource.id} is not a valid VTSStepGroup`);
                this.logger.error(VTSParser.name, methodName, error);
                throw error;
            }
            this.vtsStepGroups.push(resource as VTSStepGroup);
        },
        [VTS_RESOURCE_TYPES.STEP]: (resource: VTSResource): void => {
            const methodName = 'classifyVTSStep';
            this.logger.debug(VTSParser.name, methodName, `Classifying resource with id ${resource.id} as VTSStep`);
            const validator = new Validator(vtsStepSchema);
            const validationResult = validator.validate(resource);
            if (!validationResult.valid) {
                const error = new VeloError(CODES.WRONG_VTS_SCHEMA, `The resource with id ${resource.id} is not a valid VTSStep`);
                this.logger.error(VTSParser.name, methodName, error);
                throw error;
            }
            this.vtsSteps.push(resource as VTSStep);
        }
    };



    constructor(vtsFolder: string, private logger: Logger = new Logger()) {
        const methodName = 'constructor';
        this.logger.info(VTSParser.name, methodName, 'Starting VTS files parser');

        this.fullVTSFolder = join(process.cwd(), vtsFolder);
    }

    public async parse(): Promise<TestPlan[]> {
        const methodName = 'parse';
        this.logger.info(VTSParser.name, methodName, 'Parsing VTS files');

        const vtsFiles = await this.getVTSFiles(this.fullVTSFolder);
        const vtsResources = await this.getVTSResources(vtsFiles);
        this.classifyVTSResources(vtsResources);
        const steps = this.parseSteps();
        const stepsGroups = this.parseStepGroups(steps);
        const contexts = this.parseContext();
        const expectations = this.parseExpectations();
        const testDefinitions = this.parseTestDefinitions(stepsGroups, contexts, expectations);
        const pluginConfigs = this.parsePluginConfigs();
        return this.parseTestPlans(testDefinitions, pluginConfigs);
    }


    private async validateVTSFolder(directory: string): Promise<boolean> {
        const methodName = 'validateVTSFolder';
        this.logger.debug(VTSParser.name, methodName, 'Validating VTS folder');
        try {
            if (!directory) {
                return false;
            }

            await access(directory, constants.R_OK);
            const stats = await stat(directory);

            return stats.isDirectory();
        }
        catch {
            return false;
        }
    }

    public async getVTSFiles(directory: string): Promise<string[]> {
        const methodName = 'getVTSFiles';
        this.logger.debug(VTSParser.name, methodName, 'Getting the list of VTS files');

        const isValidFolder = await this.validateVTSFolder(directory);
        if (!isValidFolder) {
            const error = new VeloError(CODES.CANT_ACCESS_VTS_FOLDER, `The folder ${directory} is not valid`);
            this.logger.error(VTSParser.name, methodName, error);
            throw error;
        }

        try {
            const folders = await readdir(directory, { withFileTypes: true});

            if (!folders.length) {
                const error = new VeloError(CODES.VTS_FILES_NOT_FOUND, 'No VTS files were found in the folder');
                this.logger.error(VTSParser.name, methodName, error);
                throw error;
            }

            return folders.filter((file) => file.isFile() && ((file.name.endsWith('.yaml') || file.name.endsWith('.yml'))))
                .map((file) => join(directory, file.name));
        }
        catch (e: unknown) {
            let error;

            if (e instanceof Error) {
                error = e;
                this.logger.error(VTSParser.name, methodName, error, CODES.ERROR_READING_VTS_FOLDER);
            } else {
                error = new VeloError(CODES.ERROR_READING_VTS_FOLDER, `Error reading folder ${directory}`);
                this.logger.error(VTSParser.name, methodName, error);
            }

            throw error;
        }
    }

    public async getVTSResources(yamlFiles: string[]): Promise<VTSResource[]> {
        const methodName = 'getVTSResources';
        this.logger.debug(VTSParser.name, methodName, 'Getting the list of VTS resources');
        const vtsResources =  await Promise.all(
            yamlFiles.map(async (file) => {
                const content = await readFile(file, 'utf-8');

                return load(content, { filename: file }) as VTSResource;
            })
        );

        return vtsResources;
    }

    public classifyVTSResources(vtsResources: VTSResource[]): void {
        const methodName = 'classifyVTSResources';
        this.logger.debug(VTSParser.name, methodName, 'Classifying VTS resources');
        for (const resource of vtsResources) {
            this.vtsClassifier[resource.type](resource);
        }
    }

    private isVTSCliAction(vtsStep: VTSStep): VTSCliStep | undefined {
        const methodName = 'isVTSCliAction';
        this.logger.debug(VTSParser.name, methodName, `Checking if the step with id ${vtsStep.id} is a VTSCliAction`);
        const vtsCommandActionValidator = new Validator(vtsCommandActionSchema);
        const vtsWriteFileActionValidator = new Validator(vtsWriteFileActionSchema);
        const vtsReadFileActionValidator = new Validator(vtsReadFileActionSchema);
        const vtsCheckProcessActionValidator = new Validator(vtsCheckProcessActionSchema);

        let result: VTSCliStep | undefined = undefined;

        if (vtsCommandActionValidator.validate(vtsStep.action).valid) {
            result = { ...vtsStep , action: vtsStep.action as unknown as VTSCommandAction };
        } else if (vtsWriteFileActionValidator.validate(vtsStep.action).valid) {
            result = { ...vtsStep , action: vtsStep.action as unknown as VTSWriteFileAction };
        } else if (vtsReadFileActionValidator.validate(vtsStep.action).valid) {
            result = { ...vtsStep , action: vtsStep.action as unknown as VTSReadFileAction };
        } else if (vtsCheckProcessActionValidator.validate(vtsStep.action).valid) {
            result = { ...vtsStep , action: vtsStep.action as unknown as VTSCheckProcessAction };
        }

        return result;
    }

    private isVTSHttpAction(vtsStep: VTSStep): VTSHttpStep | undefined {
        const methodName = 'isVTSHttpAction';
        this.logger.debug(VTSParser.name, methodName, `Checking if the step with id ${vtsStep.id} is a VTSHttpAction`);
        const vtsGetActionValidator = new Validator(vtsGetActionSchema);
        const vtsPostActionValidator = new Validator(vtsPostActionSchema);
        const vtsPutActionValidator = new Validator(vtsPutActionSchema);
        const vtsDeleteActionValidator = new Validator(vtsDeleteActionSchema);

        let result: VTSHttpStep | undefined = undefined;

        if (vtsGetActionValidator.validate(vtsStep.action).valid) {
            result = { ...vtsStep , action: vtsStep.action as unknown as VTSGetAction };
        } else if (vtsPostActionValidator.validate(vtsStep.action).valid) {
            result = { ...vtsStep , action: vtsStep.action as unknown as VTSPostAction };
        } else if (vtsPutActionValidator.validate(vtsStep.action).valid) {
            result = { ...vtsStep , action: vtsStep.action as unknown as VTSPutAction };
        } else if (vtsDeleteActionValidator.validate(vtsStep.action).valid) {
            result = { ...vtsStep , action: vtsStep.action as unknown as VTSDeleteAction };
        }

        return result;
    }

    private isVTSPlaywrightAction(vtsStep: VTSStep): VTSPlaywrightStep | undefined {
        const methodName = 'isVTSPlaywrightAction';
        this.logger.debug(VTSParser.name, methodName, `Checking if the step with id ${vtsStep.id} is a VTSPlaywrightAction`);
        const vtsNavigateActionValidator = new Validator(vtsNavigateActionSchema);
        const vtsClickActionValidator = new Validator(vtsClickActionSchema);
        const vtsFillActionValidator = new Validator(vtsFillActionSchema);
        const vtsPressActionValidator = new Validator(vtsPressActionSchema);
        const vtsHoverActionValidator = new Validator(vtsHoverActionSchema);
        const vtsFocusActionValidator = new Validator(vtsFocusActionSchema);
        const vtsCheckActionValidator = new Validator(vtsCheckActionSchema);
        const vtsUncheckActionValidator = new Validator(vtsUncheckActionSchema);
        const vtsSelectActionValidator = new Validator(vtsSelectActionSchema);
        const vtsUploadActionValidator = new Validator(vtsUploadActionSchema);
        const vtsDragAndDropActionValidator = new Validator(vtsDragAndDropActionSchema);
        const vtsScrollActionValidator = new Validator(vtsScrollActionSchema);
        const vtsWaitActionValidator = new Validator(vtsWaitActionSchema);

        const result: VTSPlaywrightStep | undefined = undefined;

        if (vtsNavigateActionValidator.validate(vtsStep.action).valid) {
            return { ...vtsStep , action: vtsStep.action as unknown as VTSNavigateAction };
        } else if (vtsClickActionValidator.validate(vtsStep.action).valid) {
            return { ...vtsStep , action: vtsStep.action as unknown as VTSClickAction };
        } else if (vtsFillActionValidator.validate(vtsStep.action).valid) {
            return { ...vtsStep , action: vtsStep.action as unknown as VTSFillAction };
        } else if (vtsPressActionValidator.validate(vtsStep.action).valid) {
            return { ...vtsStep , action: vtsStep.action as unknown as VTSPressAction };
        } else if (vtsHoverActionValidator.validate(vtsStep.action).valid) {
            return { ...vtsStep , action: vtsStep.action as unknown as VTSHoverAction };
        } else if (vtsFocusActionValidator.validate(vtsStep.action).valid) {
            return { ...vtsStep , action: vtsStep.action as unknown as VTSFocusAction };
        } else if (vtsCheckActionValidator.validate(vtsStep.action).valid) {
            return { ...vtsStep , action: vtsStep.action as unknown as VTSCheckAction };
        } else if (vtsUncheckActionValidator.validate(vtsStep.action).valid) {
            return { ...vtsStep , action: vtsStep.action as unknown as VTSUncheckAction };
        } else if (vtsSelectActionValidator.validate(vtsStep.action).valid) {
            return { ...vtsStep , action: vtsStep.action as unknown as VTSSelectAction };
        } else if (vtsUploadActionValidator.validate(vtsStep.action).valid) {
            return { ...vtsStep , action: vtsStep.action as unknown as VTSUploadAction };
        } else if (vtsDragAndDropActionValidator.validate(vtsStep.action).valid) {
            return { ...vtsStep , action: vtsStep.action as unknown as VTSDragAndDropAction };
        } else if (vtsScrollActionValidator.validate(vtsStep.action).valid) {
            return { ...vtsStep , action: vtsStep.action as unknown as VTSSCrollAction };
        } else if (vtsWaitActionValidator.validate(vtsStep.action).valid) {
            return { ...vtsStep , action: vtsStep.action as unknown as VTSWaitAction };
        }

        return result;
    }

    private isCliStep(step: ParsedStep): step is StepCli {
        return step.action.type === CLI_ACTIONS.RUN_COMMAND ||
            step.action.type === CLI_ACTIONS.WRITE_FILE ||
            step.action.type === CLI_ACTIONS.READ_FILE ||
            step.action.type === CLI_ACTIONS.CHECK_PROCESS;
    }

    private isHttpStep(step: ParsedStep): step is StepHttp {
        return step.action.type === HTTP_ACTIONS.GET ||
            step.action.type === HTTP_ACTIONS.POST ||
            step.action.type === HTTP_ACTIONS.PUT ||
            step.action.type === HTTP_ACTIONS.DELETE;
    }

    private isPlaywrightStep(step: ParsedStep): step is StepPlaywright {
        return step.action.type === PLAYWRIGHT_ACTIONS.NAVIGATE ||
            step.action.type === PLAYWRIGHT_ACTIONS.CLICK ||
            step.action.type === PLAYWRIGHT_ACTIONS.FILL ||
            step.action.type === PLAYWRIGHT_ACTIONS.PRESS ||
            step.action.type === PLAYWRIGHT_ACTIONS.HOVER ||
            step.action.type === PLAYWRIGHT_ACTIONS.FOCUS ||
            step.action.type === PLAYWRIGHT_ACTIONS.CHECK ||
            step.action.type === PLAYWRIGHT_ACTIONS.UNCHECK ||
            step.action.type === PLAYWRIGHT_ACTIONS.SELECT ||
            step.action.type === PLAYWRIGHT_ACTIONS.UPLOAD ||
            step.action.type === PLAYWRIGHT_ACTIONS.DRAG_AND_DROP ||
            step.action.type === PLAYWRIGHT_ACTIONS.SCROLL ||
            step.action.type === PLAYWRIGHT_ACTIONS.WAIT;
    }

    public parseSteps(): Partial<Record<string, ParsedStep>> {
        const methodName = 'parseSteps';
        this.logger.debug(VTSParser.name, methodName, 'Parsing steps');

        return this.vtsSteps.reduce((acc: Partial<Record<string, ParsedStep>>, vtsStep: VTSStep) => {
            let result: ParsedStep | undefined = undefined;

            if(Object.hasOwn(acc, vtsStep.id)) {
                const error = new VeloError(CODES.VTS_OBJECT_DUPLICATE_ID, `The step with id ${vtsStep.id} is duplicated`);
                this.logger.error(VTSParser.name, methodName, error);
                throw error;
            }

            const stepCli = this.isVTSCliAction(vtsStep);
            const stepHttp = this.isVTSHttpAction(vtsStep);
            const stepPlaywright = this.isVTSPlaywrightAction(vtsStep);

            if (stepCli) {
                result = {
                    id: stepCli.id,
                    description: stepCli.description,
                    action: stepCli.action as CliAction
                };
            } else if (stepHttp) {
                result = {
                    id: stepHttp.id,
                    description: stepHttp.description,
                    action: stepHttp.action
                };
            } else if (stepPlaywright) {
                result = {
                    id: stepPlaywright.id,
                    description: stepPlaywright.description,
                    action: stepPlaywright.action as PlaywrightAction
                };
            } else {
                const error = new VeloError(CODES.UNSUPPORTED_VTS_STEP_ACTION, `The step with id ${vtsStep.id} has an unsupported action`);
                this.logger.error(VTSParser.name, methodName, error);
                throw error;
            }

            acc[result.id] = result;

            return acc;            
        }, {});
    }

    private resolveReference(stepRef: string, steps: Partial<Record<string, ParsedStep>>, stepsGroups: Record<string, StepsGroup>): ResolvedStepReference {
        const methodName = 'resolveReference';
        this.logger.debug(VTSParser.name, methodName, `Resolving reference for stepRef ${stepRef}`);
        const step = steps[stepRef];
        const stepGroup = Object.hasOwn(stepsGroups, stepRef) ? stepsGroups[stepRef] : undefined;

        if (step !== undefined) {
            if (stepGroup !== undefined) {
                const error = new VeloError(CODES.VTS_OBJECT_DUPLICATE_ID, `The step and step group with id ${stepRef} are duplicated`);
                this.logger.error(VTSParser.name, methodName, error);
                throw error;
            }

            return { kind: 'step', step };
        }

        if (stepGroup !== undefined) {
            return { kind: 'group', group: stepGroup };
        }

        const error = new VeloError(CODES.VTS_OBJECT_NOT_FOUND, `The step or step group with id ${stepRef} is not found`);
        this.logger.error(VTSParser.name, methodName, error);
        throw error;
    }

    private throwIncompatibleReference(stepRef: string, executor: EXECUTOR_TYPE): never {
        const methodName = 'throwIncompatibleReference';
        this.logger.debug(VTSParser.name, methodName, `Throwing incompatible reference for stepRef ${stepRef} and executor ${executor}`);
        const error = new VeloError(CODES.WRONG_VTS_SCHEMA, `The referenced object with id ${stepRef} is not compatible with the ${executor} executor`);
        this.logger.error(VTSParser.name, methodName, error);
        throw error;
    }

    public parseStepGroups(steps: Partial<Record<string, ParsedStep>>): Record<string, StepsGroup> {
        const methodName = 'parseStepGroups';
        this.logger.debug(VTSParser.name, methodName, 'Parsing step groups');

        const stepsGroups: Record<string, StepsGroup> = {};

        // Create all groups first so references can point forward to a group that
        // appears later in the input. Each skeleton has the matching typed variant.
        for (const vtsStepGroup of this.vtsStepGroups) {
            if (Object.hasOwn(stepsGroups, vtsStepGroup.id)) {
                const error = new VeloError(CODES.VTS_OBJECT_DUPLICATE_ID, `The step group with id ${vtsStepGroup.id} is duplicated`);
                this.logger.error(VTSParser.name, methodName, error);
                throw error;
            }

            switch (vtsStepGroup.executor) {
                case EXECUTOR_TYPE.CLI:
                    stepsGroups[vtsStepGroup.id] = {
                        id: vtsStepGroup.id,
                        description: vtsStepGroup.description,
                        executor: EXECUTOR_TYPE.CLI,
                        steps: []
                    };
                    break;
                case EXECUTOR_TYPE.HTTP:
                    stepsGroups[vtsStepGroup.id] = {
                        id: vtsStepGroup.id,
                        description: vtsStepGroup.description,
                        executor: EXECUTOR_TYPE.HTTP,
                        steps: []
                    };
                    break;
                case EXECUTOR_TYPE.PLAYWRIGHT:
                    stepsGroups[vtsStepGroup.id] = {
                        id: vtsStepGroup.id,
                        description: vtsStepGroup.description,
                        executor: EXECUTOR_TYPE.PLAYWRIGHT,
                        steps: []
                    };
                    break;
            }
        }

        for (const vtsStepGroup of this.vtsStepGroups) {
            const group = stepsGroups[vtsStepGroup.id];

            switch (group.executor) {
                case EXECUTOR_TYPE.CLI:
                    group.steps.push(...vtsStepGroup.stepRefs.map((stepRef): StepCli | StepGroupCli => {
                        const reference = this.resolveReference(stepRef, steps, stepsGroups);

                        if (reference.kind === 'step') {
                            if (this.isCliStep(reference.step)) {
                                return reference.step;
                            }

                            return this.throwIncompatibleReference(stepRef, EXECUTOR_TYPE.CLI);
                        }

                        if (reference.group.executor === EXECUTOR_TYPE.CLI) {
                            return reference.group;
                        }

                        return this.throwIncompatibleReference(stepRef, EXECUTOR_TYPE.CLI);
                    }));
                    break;
                case EXECUTOR_TYPE.HTTP:
                    group.steps.push(...vtsStepGroup.stepRefs.map((stepRef): StepHttp | StepGroupHttp => {
                        const reference = this.resolveReference(stepRef, steps, stepsGroups);

                        if (reference.kind === 'step') {
                            if (this.isHttpStep(reference.step)) {
                                return reference.step;
                            }

                            return this.throwIncompatibleReference(stepRef, EXECUTOR_TYPE.HTTP);
                        }

                        if (reference.group.executor === EXECUTOR_TYPE.HTTP) {
                            return reference.group;
                        }

                        return this.throwIncompatibleReference(stepRef, EXECUTOR_TYPE.HTTP);
                    }));
                    break;
                case EXECUTOR_TYPE.PLAYWRIGHT:
                    group.steps.push(...vtsStepGroup.stepRefs.map((stepRef): StepPlaywright | StepGroupPlaywright => {
                        const reference = this.resolveReference(stepRef, steps, stepsGroups);

                        if (reference.kind === 'step') {
                            if (this.isPlaywrightStep(reference.step)) {
                                return reference.step;
                            }

                            return this.throwIncompatibleReference(stepRef, EXECUTOR_TYPE.PLAYWRIGHT);
                        }

                        if (reference.group.executor === EXECUTOR_TYPE.PLAYWRIGHT) {
                            return reference.group;
                        }

                        return this.throwIncompatibleReference(stepRef, EXECUTOR_TYPE.PLAYWRIGHT);
                    }));
                    break;
            }
        }

        return stepsGroups;
    }

    public parseContext(): Record<string, Context> {
        const methodName = 'parseContext';
        this.logger.debug(VTSParser.name, methodName, 'Parsing contexts');

        return this.vtsContexts.reduce((acc: Record<string, Context>, vtsContext: VTSContext) => {
            if (Object.hasOwn(acc, vtsContext.id)) {
                const error = new VeloError(CODES.VTS_OBJECT_DUPLICATE_ID, `The context with id ${vtsContext.id} is duplicated`);
                this.logger.error(VTSParser.name, methodName, error);
                throw error;
            }

            acc[vtsContext.id] = {
                id: vtsContext.id,
                description: vtsContext.description,
                dockerComposeFilePath: vtsContext.dockerComposeFilePath
            };

            return acc;
        }, {});
    }

    public parseExpectations(): Record<string, Expectation> {
        const methodName = 'parseExpectations';
        this.logger.debug(VTSParser.name, methodName, 'Parsing expectations');

        return this.vtsExpectations.reduce((acc: Record<string, Expectation>, vtsExpectation: VTSExpectation) => {
            if (Object.hasOwn(acc, vtsExpectation.id)) {
                const error = new VeloError(CODES.VTS_OBJECT_DUPLICATE_ID, `The expectation with id ${vtsExpectation.id} is duplicated`);
                this.logger.error(VTSParser.name, methodName, error);
                throw error;
            }

            switch(vtsExpectation.operator) {
                case OPERATORS.EQUALS:
                case OPERATORS.NOT_EQUALS:
                case OPERATORS.CONTAINS:
                case OPERATORS.NOT_CONTAINS:
                case OPERATORS.MATCHES:
                case OPERATORS.GREATER_THAN:
                case OPERATORS.LESS_THAN:
                    acc[vtsExpectation.id] = {
                        id: vtsExpectation.id,
                        description: vtsExpectation.description,
                        property: vtsExpectation.property,
                        operator: vtsExpectation.operator,
                        expected: vtsExpectation.expected
                    };
                    break;
                case OPERATORS.EXISTS:
                case OPERATORS.NOT_EXISTS:
                case OPERATORS.IS_EMPTY:
                case OPERATORS.IS_NOT_EMPTY:
                    acc[vtsExpectation.id] = {
                        id: vtsExpectation.id,
                        description: vtsExpectation.description,
                        property: vtsExpectation.property,
                        operator: vtsExpectation.operator
                    };
                    break;
            }

            return acc;
        }, {});
    }

    public parseTestDefinitions(stepGroups: Partial<Record<string, StepsGroup>>, contexts: Partial<Record<string, Context>>, expectations: Partial<Record<string, Expectation>>): Record<string, TestDefinition> {
        const methodName = 'parseTestDefinitions';
        this.logger.debug(VTSParser.name, methodName, 'Parsing test definitions');

        return this.vtsTestDefinitions.reduce((acc: Record<string, TestDefinition>, vtsTestDefinition: VTSTestDefinition) => {
            if (Object.hasOwn(acc, vtsTestDefinition.id)) {
                const error = new VeloError(CODES.VTS_OBJECT_DUPLICATE_ID, `The test definition with id ${vtsTestDefinition.id} is duplicated`);
                this.logger.error(VTSParser.name, methodName, error);
                throw error;
            }

            const context = contexts[vtsTestDefinition.contextRef];
            if (!context) {
                const error = new VeloError(CODES.VTS_OBJECT_NOT_FOUND, `The context with id ${vtsTestDefinition.contextRef} is not found`);
                this.logger.error(VTSParser.name, methodName, error);
                throw error;
            }

            const stepsGroup = stepGroups[vtsTestDefinition.stepsGroupRef];
            if (!stepsGroup) {
                const error = new VeloError(CODES.VTS_OBJECT_NOT_FOUND, `The steps group with id ${vtsTestDefinition.stepsGroupRef} is not found`);
                this.logger.error(VTSParser.name, methodName, error);
                throw error;
            }

            const testExpectations: Expectation[] = [];
            for (const expectationRef of vtsTestDefinition.expectationsRefs) {
                const expectation = expectations[expectationRef];
                if (!expectation) {
                    const error = new VeloError(CODES.VTS_OBJECT_NOT_FOUND, `The expectation with id ${expectationRef} is not found`);
                    this.logger.error(VTSParser.name, methodName, error);
                    throw error;
                }
                testExpectations.push(expectation);
            }

            acc[vtsTestDefinition.id] = {
                id: vtsTestDefinition.id,
                description: vtsTestDefinition.description,
                tags: vtsTestDefinition.tags,
                steps: stepsGroup,
                context: context,
                expectations: testExpectations
            };

            return acc;
        }, {});
    }

    public parsePluginConfigs(): Record<string, VeloPluginConfig> {
        const methodName = 'parsePluginConfigs';
        this.logger.debug(VTSParser.name, methodName, 'Parsing plugin configs');

        return this.vtsPluginConfigs.reduce((acc: Record<string, VeloPluginConfig>, vtsPluginConfig: VTSPluginConfig) => {
            if (Object.hasOwn(acc, vtsPluginConfig.id)) {
                const error = new VeloError(CODES.VTS_OBJECT_DUPLICATE_ID, `The plugin config with id ${vtsPluginConfig.id} is duplicated`);
                this.logger.error(VTSParser.name, methodName, error);
                throw error;
            }

            acc[vtsPluginConfig.id] = {
                package: vtsPluginConfig.package,
                enabled: vtsPluginConfig.enabled,
                options: vtsPluginConfig.options
            };

            return acc;
        }, {});
    }

    public parseTestPlans(testDefinitions: Partial<Record<string, TestDefinition>>, pluginConfigs: Partial<Record<string, VeloPluginConfig>>): TestPlan[] {
        const methodName = 'parseTestPlans';
        this.logger.debug(VTSParser.name, methodName, 'Parsing test plans');

        return this.vtsTestPlans.map((vtsTestPlan: VTSTestPlan) => {
            const tests: TestDefinition[] = [];
            for (const testRef of vtsTestPlan.testsRefs) {
                const testDefinition = testDefinitions[testRef];
                if (!testDefinition) {
                    const error = new VeloError(CODES.VTS_OBJECT_NOT_FOUND, `The test definition with id ${testRef} is not found`);
                    this.logger.error(VTSParser.name, methodName, error);
                    throw error;
                }
                tests.push(testDefinition);
            }

            const plugins: TestPlan['plugins'] = {};
            if (vtsTestPlan.plugins) {
                if (vtsTestPlan.plugins.beforeRun) {
                    plugins.beforeRun = vtsTestPlan.plugins.beforeRun.map((pluginRef) => {
                        const pluginConfig = pluginConfigs[pluginRef];
                        if (!pluginConfig) {
                            const error = new VeloError(CODES.VTS_OBJECT_NOT_FOUND, `The plugin config with id ${pluginRef} is not found`);
                            this.logger.error(VTSParser.name, methodName, error);
                            throw error;
                        }
                        return pluginConfig;
                    });
                }
                if (vtsTestPlan.plugins.beforeTest) {
                    plugins.beforeTest = vtsTestPlan.plugins.beforeTest.map((pluginRef) => {
                        const pluginConfig = pluginConfigs[pluginRef];
                        if (!pluginConfig) {
                            const error = new VeloError(CODES.VTS_OBJECT_NOT_FOUND, `The plugin config with id ${pluginRef} is not found`);
                            this.logger.error(VTSParser.name, methodName, error);
                            throw error;
                        }
                        return pluginConfig;
                    });
                }
                if (vtsTestPlan.plugins.afterTest) {
                    plugins.afterTest = vtsTestPlan.plugins.afterTest.map((pluginRef) => {
                        const pluginConfig = pluginConfigs[pluginRef];
                        if (!pluginConfig) {
                            const error = new VeloError(CODES.VTS_OBJECT_NOT_FOUND, `The plugin config with id ${pluginRef} is not found`);
                            this.logger.error(VTSParser.name, methodName, error);
                            throw error;
                        }
                        return pluginConfig;
                    });
                }
                if (vtsTestPlan.plugins.afterRun) {
                    plugins.afterRun = vtsTestPlan.plugins.afterRun.map((pluginRef) => {
                        const pluginConfig = pluginConfigs[pluginRef];
                        if (!pluginConfig) {
                            const error = new VeloError(CODES.VTS_OBJECT_NOT_FOUND, `The plugin config with id ${pluginRef} is not found`);
                            this.logger.error(VTSParser.name, methodName, error);
                            throw error;
                        }
                        return pluginConfig;
                    });
                }
            }

            return {
                id: vtsTestPlan.id,
                description: vtsTestPlan.description,
                tags: vtsTestPlan.tags,
                tests: tests,
                plugins: Object.keys(plugins).length > 0 ? plugins : undefined
            };
        });
    }
}

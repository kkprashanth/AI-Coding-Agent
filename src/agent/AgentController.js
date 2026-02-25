"use strict";
/**
 * AgentController handles the autonomous loop for achieving a user goal.
 */
var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AgentController = void 0;
var uuid_1 = require("uuid");
var ai_1 = require("../api/ai");
var tools_1 = require("../tools");
var systemPrompt_1 = require("../config/systemPrompt");
var AgentController = /** @class */ (function () {
    function AgentController(toolContext, events) {
        if (events === void 0) { events = {}; }
        this.conversation = [];
        this.maxRetries = 3;
        this.currentRetries = 0;
        this.toolContext = toolContext;
        this.events = events;
        this.state = {
            goal: '',
            status: 'idle',
            stepsCompleted: [],
            errorsEncountered: [],
        };
    }
    AgentController.prototype.getState = function () {
        return __assign({}, this.state);
    };
    AgentController.prototype.log = function (message) {
        if (this.events.onLog) {
            this.events.onLog(message);
        }
    };
    AgentController.prototype.addStep = function (type, content, partial) {
        var step = __assign({ id: (0, uuid_1.v4)(), timestamp: Date.now(), type: type, content: content }, partial);
        this.state.stepsCompleted.push(step);
        if (this.events.onStepStart) {
            this.events.onStepStart(step);
        }
        return step;
    };
    AgentController.prototype.updateStep = function (stepId, updates) {
        var step = this.state.stepsCompleted.find(function (s) { return s.id === stepId; });
        if (step) {
            Object.assign(step, updates);
            if (this.events.onStepComplete) {
                this.events.onStepComplete(step);
            }
        }
    };
    AgentController.prototype.formatAgentPrompt = function (goal) {
        var systemMessage = (0, systemPrompt_1.loadSystemPrompt)();
        // In Phase F we will refine the system prompt for structured format.
        // For now, we seed the conversation with the goal.
        return [
            systemMessage,
            {
                role: 'user',
                content: "Your goal is: ".concat(goal, "\nPlease execute tools step-by-step until the goal is fully achieved. When you are done, respond with 'TASK_COMPLETED'."),
            },
        ];
    };
    /**
     * Starts the autonomous task execution loop
     */
    AgentController.prototype.executeTask = function (goal) {
        return __awaiter(this, void 0, void 0, function () {
            var isDone, response, thoughtStep, _i, _a, toolCall, actionStep, result, err_1, error, err_2, error;
            return __generator(this, function (_b) {
                switch (_b.label) {
                    case 0:
                        this.state.goal = goal;
                        this.state.status = 'running';
                        this.currentRetries = 0;
                        this.conversation = this.formatAgentPrompt(goal);
                        this.log("Starting execution for goal: ".concat(goal));
                        _b.label = 1;
                    case 1:
                        _b.trys.push([1, 13, , 14]);
                        isDone = false;
                        _b.label = 2;
                    case 2:
                        if (!(!isDone && this.state.status === 'running')) return [3 /*break*/, 12];
                        return [4 /*yield*/, (0, ai_1.queryAI)(this.conversation)];
                    case 3:
                        response = _b.sent();
                        // Add AI response to conversation
                        this.conversation.push({
                            role: 'assistant',
                            content: response.text,
                        });
                        thoughtStep = this.addStep('thought', response.text);
                        this.updateStep(thoughtStep.id, {});
                        if (response.text.includes('TASK_COMPLETED')) {
                            this.log('Agent reported task completion.');
                            isDone = true;
                            this.state.status = 'success';
                            return [3 /*break*/, 12];
                        }
                        if (!(response.toolCalls && response.toolCalls.length > 0)) return [3 /*break*/, 10];
                        _i = 0, _a = response.toolCalls;
                        _b.label = 4;
                    case 4:
                        if (!(_i < _a.length)) return [3 /*break*/, 9];
                        toolCall = _a[_i];
                        actionStep = this.addStep('action', "Executing tool: ".concat(toolCall.name), { toolCall: toolCall });
                        _b.label = 5;
                    case 5:
                        _b.trys.push([5, 7, , 8]);
                        return [4 /*yield*/, (0, tools_1.executeTool)(toolCall, this.toolContext)];
                    case 6:
                        result = _b.sent();
                        this.state.lastToolOutput = JSON.stringify(result);
                        this.updateStep(actionStep.id, { toolResult: result });
                        this.addStep('observation', "Tool ".concat(toolCall.name, " returned successfully"));
                        // Add user message with tool result so AI knows what happened
                        this.conversation.push({
                            role: 'user',
                            content: [
                                {
                                    type: 'tool_result',
                                    tool_use_id: toolCall.name, // using toolName as ID for Gemini compatibility
                                    content: JSON.stringify(result.result || result.error || {}),
                                    is_error: !result.success
                                }
                            ]
                        });
                        return [3 /*break*/, 8];
                    case 7:
                        err_1 = _b.sent();
                        error = err_1;
                        this.state.errorsEncountered.push(error);
                        this.updateStep(actionStep.id, {
                            toolResult: { toolName: toolCall.name, success: false, error: error.message }
                        });
                        this.addStep('error', "Tool error: ".concat(error.message));
                        this.conversation.push({
                            role: 'user',
                            content: [
                                {
                                    type: 'tool_result',
                                    tool_use_id: toolCall.name,
                                    content: JSON.stringify({ error: error.message }),
                                    is_error: true
                                }
                            ]
                        });
                        this.currentRetries++;
                        if (this.currentRetries > this.maxRetries) {
                            this.log('Max retries exceeded.');
                            this.state.status = 'failed';
                            isDone = true;
                            return [3 /*break*/, 9];
                        }
                        return [3 /*break*/, 8];
                    case 8:
                        _i++;
                        return [3 /*break*/, 4];
                    case 9: return [3 /*break*/, 11];
                    case 10:
                        // No tools called, but task isn't marked completed contextually
                        this.log('No tool called. Asking agent to continue or finish.');
                        this.conversation.push({
                            role: 'user',
                            content: "You didn't call any tools. Please call a tool to make progress, or explicitly respond with 'TASK_COMPLETED' if the goal is achieved."
                        });
                        _b.label = 11;
                    case 11: return [3 /*break*/, 2];
                    case 12: return [3 /*break*/, 14];
                    case 13:
                        err_2 = _b.sent();
                        error = err_2;
                        this.state.errorsEncountered.push(error);
                        this.state.status = 'failed';
                        this.addStep('error', "Fatal loop error: ".concat(error.message));
                        if (this.events.onError) {
                            this.events.onError(error);
                        }
                        return [3 /*break*/, 14];
                    case 14:
                        if (this.events.onTaskComplete) {
                            this.events.onTaskComplete({ success: this.state.status === 'success', state: this.state });
                        }
                        return [2 /*return*/, { success: this.state.status === 'success', state: this.state }];
                }
            });
        });
    };
    return AgentController;
}());
exports.AgentController = AgentController;
